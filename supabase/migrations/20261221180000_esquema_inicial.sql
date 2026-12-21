-- Parte 1: esquema inicial do app de pedidos da Pet Util.
-- Todo pedido nasce no portal do cliente.
-- Catálogo sem valores comerciais visíveis. Sem integração com o ERP Ferrari e sem NF-e.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Clientes B2B (empresas). Sem CPF/CNPJ e sem endereço no MVP.
-- ---------------------------------------------------------------------------
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  codigo_erp text,
  cidade text,
  uf text,
  nome_contato text,
  email_contato text,
  telefone_contato text,
  status_acesso text not null default 'sem_acesso'
    check (status_acesso in ('sem_acesso', 'convidado', 'ativo', 'bloqueado')),
  ativo boolean not null default true,
  observacao_interna text,
  teste boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.clientes is
  'Empresas clientes B2B. O isolamento de segurança é por empresa, não por usuário.';

-- ---------------------------------------------------------------------------
-- Perfis ligados ao auth.users do Supabase.
-- ---------------------------------------------------------------------------
create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  papel text not null
    check (papel in ('dono', 'financeiro', 'producao', 'equipe', 'cliente')),
  nome text not null,
  email text,
  cliente_id uuid references public.clientes (id),
  ativo boolean not null default true,
  termos_aceitos_em timestamptz,
  termos_versao text,
  teste boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint perfis_cliente_obrigatorio check (
    (papel = 'cliente' and cliente_id is not null)
    or (papel <> 'cliente' and cliente_id is null)
  )
);

comment on table public.perfis is
  'Papel de cada usuário autenticado. Cliente sempre aponta para uma empresa.';

create index perfis_cliente_id_idx on public.perfis (cliente_id);
create index perfis_papel_idx on public.perfis (papel);

-- ---------------------------------------------------------------------------
-- Convites de uso único, com validade. Acesso do cliente só por convite (D5).
-- O token em claro aparece uma vez no link; no banco fica só o hash.
-- ---------------------------------------------------------------------------
create table public.convites (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id),
  email text not null,
  token_hash text not null unique,
  expira_em timestamptz not null,
  usado_em timestamptz,
  criado_por uuid references public.perfis (id),
  criado_em timestamptz not null default now()
);

comment on table public.convites is
  'Convite de acesso ao portal. Uso único e com data de expiração.';

create index convites_cliente_id_idx on public.convites (cliente_id);

-- ---------------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------------
create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  ordem integer not null default 0,
  ativa boolean not null default true,
  criado_em timestamptz not null default now()
);

create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  referencia text not null unique,
  descricao_erp text not null,
  descricao_normalizada text,
  nome_comercial text,
  descricao_cliente text,
  palavras_chave text,
  categoria_id uuid references public.categorias (id),
  cor text,
  unidade text not null,
  multiplo_minimo integer not null default 1 check (multiplo_minimo >= 1),
  foto_path text,
  ativo boolean not null default true,
  vendavel boolean not null default false,
  publicado boolean not null default false,
  status_saneamento text not null default 'pendente'
    check (status_saneamento in ('pendente', 'em_revisao', 'saneado', 'nao_vendavel')),
  atributos jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint produtos_publicado_exige_saneamento check (
    publicado = false
    or (
      vendavel = true
      and ativo = true
      and nome_comercial is not null
      and length(trim(nome_comercial)) > 0
      and status_saneamento = 'saneado'
    )
  )
);

comment on table public.produtos is
  'Catálogo interno. Produto só aparece no portal depois de saneado e publicado.';
comment on column public.produtos.referencia is
  'Código do produto no ERP Ferrari, tratado como texto.';

create unique index produtos_nome_comercial_publicado_uidx
  on public.produtos (lower(nome_comercial))
  where publicado = true;

create index produtos_categoria_id_idx on public.produtos (categoria_id);
create index produtos_publicado_idx on public.produtos (publicado, vendavel, ativo);

-- View do portal: só colunas que o cliente pode ver.
create view public.catalogo_portal
with (security_barrier = true) as
select
  p.id,
  p.referencia,
  p.nome_comercial,
  p.descricao_cliente,
  c.nome as categoria,
  p.cor,
  p.unidade,
  p.multiplo_minimo,
  p.foto_path
from public.produtos p
left join public.categorias c on c.id = p.categoria_id
where p.publicado = true
  and p.vendavel = true
  and p.ativo = true;

comment on view public.catalogo_portal is
  'Catálogo visível ao cliente autenticado. Só colunas liberadas para o portal.';

-- ---------------------------------------------------------------------------
-- Carrinho do portal (um por usuário do cliente)
-- ---------------------------------------------------------------------------
create table public.carrinhos (
  id uuid primary key default gen_random_uuid(),
  perfil_id uuid not null unique references public.perfis (id) on delete cascade,
  cliente_id uuid not null references public.clientes (id),
  atualizado_em timestamptz not null default now()
);

create table public.carrinho_itens (
  id uuid primary key default gen_random_uuid(),
  carrinho_id uuid not null references public.carrinhos (id) on delete cascade,
  produto_id uuid not null references public.produtos (id),
  quantidade integer not null check (quantidade > 0),
  observacao text,
  unique (carrinho_id, produto_id)
);

-- ---------------------------------------------------------------------------
-- Pedidos
-- ---------------------------------------------------------------------------
create sequence public.pedido_numero_seq start with 1;

create table public.pedidos (
  id uuid primary key default gen_random_uuid(),
  numero text unique,
  cliente_id uuid not null references public.clientes (id),
  criado_por uuid not null references public.perfis (id),
  canal text not null default 'portal' check (canal = 'portal'),
  chave_idempotencia text unique,
  enviado_em timestamptz,
  prazo_desejado text,
  observacao_geral text,
  status text not null default 'rascunho'
    check (status in (
      'rascunho',
      'enviado',
      'em_validacao',
      'ajuste_solicitado',
      'aprovado',
      'recusado',
      'aguardando_liberacao_financeira',
      'expedido_producao',
      'em_producao_separacao',
      'expedido_transporte',
      'cancelado'
    )),
  prioridade_entrega text,
  motivo_ajuste text,
  motivo_recusa text,
  motivo_cancelamento text,
  aprovado_por uuid references public.perfis (id),
  aprovado_em timestamptz,
  -- Espaço reservado para liberação financeira opcional. Ainda não bloqueia o fluxo.
  liberacao_financeira text not null default 'nao_aplicavel'
    check (liberacao_financeira in ('nao_aplicavel', 'pendente', 'liberado', 'retido')),
  liberacao_financeira_por uuid references public.perfis (id),
  liberacao_financeira_em timestamptz,
  -- Lançamento manual no ERP Ferrari, feito fora do app.
  erp_lancado boolean not null default false,
  erp_referencia text,
  erp_lancado_por uuid references public.perfis (id),
  erp_lancado_em timestamptz,
  teve_correcao boolean not null default false,
  teste boolean not null default false,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint pedidos_aprovado_completo check (
    status <> 'aprovado'
    or (aprovado_por is not null and aprovado_em is not null)
  ),
  constraint pedidos_recusa_com_motivo check (
    status <> 'recusado'
    or (motivo_recusa is not null and length(trim(motivo_recusa)) > 0)
  ),
  constraint pedidos_ajuste_com_motivo check (
    status <> 'ajuste_solicitado'
    or (motivo_ajuste is not null and length(trim(motivo_ajuste)) > 0)
  ),
  constraint pedidos_envio_com_chave check (
    status = 'rascunho'
    or chave_idempotencia is not null
  )
);

comment on table public.pedidos is
  'Pedido do portal. Prioridade de entrega e dados de ERP são internos.';
comment on column public.pedidos.liberacao_financeira is
  'Campo preparado para liberação financeira opcional. Sem regra bloqueante nesta etapa.';
comment on column public.pedidos.erp_referencia is
  'Número ou referência anotada depois do lançamento manual no ERP. Opcional.';

create index pedidos_cliente_id_idx on public.pedidos (cliente_id);
create index pedidos_status_idx on public.pedidos (status);
create index pedidos_enviado_em_idx on public.pedidos (enviado_em);

create table public.pedido_itens (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  ordem integer not null,
  produto_id uuid not null references public.produtos (id),
  referencia_copia text not null,
  descricao_erp_copia text not null,
  nome_comercial_copia text not null,
  unidade_copia text not null,
  quantidade integer not null check (quantidade > 0),
  observacao text,
  unique (pedido_id, ordem)
);

comment on table public.pedido_itens is
  'Linhas do pedido com cópia do produto no momento do envio.';

create table public.pedido_eventos (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos (id) on delete cascade,
  tipo text not null,
  de_status text,
  para_status text,
  autor_id uuid references public.perfis (id),
  autor_papel text,
  motivo text,
  detalhes jsonb not null default '{}'::jsonb,
  visivel_cliente boolean not null default false,
  criado_em timestamptz not null default now()
);

comment on table public.pedido_eventos is
  'Histórico auditável de transições e validações. Sem alteração nem exclusão.';

create index pedido_eventos_pedido_id_idx on public.pedido_eventos (pedido_id, criado_em);

-- ---------------------------------------------------------------------------
-- Cargas e romaneios
-- ---------------------------------------------------------------------------
create table public.cargas (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique,
  descricao_transporte text,
  data_prevista date,
  status text not null default 'aberta'
    check (status in ('aberta', 'fechada', 'expedida')),
  criado_por uuid references public.perfis (id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.cargas is
  'Agrupamento por carga/transporte para emissão do romaneio.';

create table public.romaneios (
  id uuid primary key default gen_random_uuid(),
  carga_id uuid not null references public.cargas (id),
  numero text not null unique,
  emitido_por uuid references public.perfis (id),
  emitido_em timestamptz not null default now(),
  observacao text,
  criado_em timestamptz not null default now()
);

create table public.romaneio_itens (
  id uuid primary key default gen_random_uuid(),
  romaneio_id uuid not null references public.romaneios (id) on delete cascade,
  pedido_id uuid not null references public.pedidos (id),
  pedido_item_id uuid not null references public.pedido_itens (id),
  cliente_id uuid not null references public.clientes (id),
  quantidade integer not null check (quantidade > 0),
  volumes integer not null check (volumes > 0),
  observacao text
);

comment on table public.romaneio_itens is
  'Itens do romaneio: cliente, pedido, quantidade e volumes.';

-- ---------------------------------------------------------------------------
-- Configurações e auditoria
-- ---------------------------------------------------------------------------
create table public.configuracoes (
  chave text primary key,
  valor jsonb not null,
  atualizado_em timestamptz not null default now()
);

insert into public.configuracoes (chave, valor) values
  ('liberacao_financeira_obrigatoria', 'false'::jsonb),
  ('ficha_erp_habilitada', 'false'::jsonb),
  ('mostrar_referencia_portal', 'true'::jsonb),
  ('prazo_desejado_habilitado', 'false'::jsonb),
  ('convite_validade_dias', '7'::jsonb);

create table public.auditoria (
  id bigint generated always as identity primary key,
  autor_id uuid,
  autor_papel text,
  acao text not null,
  entidade text not null,
  entidade_id text,
  antes jsonb,
  depois jsonb,
  criado_em timestamptz not null default now()
);

comment on table public.auditoria is
  'Trilha interna só de inserção. Sem dados pessoais de cliente.';

-- ---------------------------------------------------------------------------
-- Funções de apoio (atualizado_em, número do pedido, imutabilidade)
-- ---------------------------------------------------------------------------
create or replace function public.definir_atualizado_em()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em = now();
  return new;
end;
$$;

create trigger clientes_atualizado_em
before update on public.clientes
for each row execute function public.definir_atualizado_em();

create trigger perfis_atualizado_em
before update on public.perfis
for each row execute function public.definir_atualizado_em();

create trigger produtos_atualizado_em
before update on public.produtos
for each row execute function public.definir_atualizado_em();

create trigger pedidos_atualizado_em
before update on public.pedidos
for each row execute function public.definir_atualizado_em();

create trigger cargas_atualizado_em
before update on public.cargas
for each row execute function public.definir_atualizado_em();

create or replace function public.definir_numero_pedido()
returns trigger
language plpgsql
as $$
begin
  if new.numero is null then
    new.numero := 'PED-' || lpad(nextval('public.pedido_numero_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

create trigger pedidos_definir_numero
before insert on public.pedidos
for each row execute function public.definir_numero_pedido();

create or replace function public.bloquear_alteracao_historico()
returns trigger
language plpgsql
as $$
begin
  raise exception 'Este histórico não pode ser alterado nem apagado.';
end;
$$;

create trigger pedido_eventos_imutavel
before update or delete on public.pedido_eventos
for each row execute function public.bloquear_alteracao_historico();

create trigger auditoria_imutavel
before update or delete on public.auditoria
for each row execute function public.bloquear_alteracao_historico();

create or replace function public.registrar_evento_status_pedido()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.pedido_eventos (
      pedido_id, tipo, de_status, para_status, autor_id, visivel_cliente
    ) values (
      new.id, 'criacao', null, new.status, new.criado_por, true
    );
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.pedido_eventos (
      pedido_id, tipo, de_status, para_status, autor_id, motivo, visivel_cliente
    ) values (
      new.id,
      'transicao_status',
      old.status,
      new.status,
      auth.uid(),
      coalesce(new.motivo_ajuste, new.motivo_recusa, new.motivo_cancelamento),
      true
    );
  end if;

  return new;
end;
$$;

create trigger pedidos_evento_status
after insert or update of status on public.pedidos
for each row execute function public.registrar_evento_status_pedido();
