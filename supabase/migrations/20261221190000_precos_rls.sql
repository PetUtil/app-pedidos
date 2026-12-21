-- Parte 2: preço de balcão, preço negociado por cliente e snapshot financeiro do pedido.
-- Estoque continua fora do portal. Preços reais entram depois; o seed usa só valores fictícios.

-- ---------------------------------------------------------------------------
-- Preço de balcão no catálogo
-- ---------------------------------------------------------------------------
alter table public.produtos
  add column if not exists preco_balcao numeric(12,2);

alter table public.produtos
  drop constraint if exists produtos_preco_balcao_nao_negativo;

alter table public.produtos
  add constraint produtos_preco_balcao_nao_negativo
  check (preco_balcao is null or preco_balcao >= 0);

comment on column public.produtos.preco_balcao is
  'Preço padrão de balcão. Valores reais serão preenchidos quando a tabela chegar.';

-- ---------------------------------------------------------------------------
-- Preço negociado por cliente e por produto (definido pelo Karlen)
-- ---------------------------------------------------------------------------
create table public.precos_cliente (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes (id),
  produto_id uuid not null references public.produtos (id),
  preco_negociado numeric(12,2) not null check (preco_negociado >= 0),
  ativo boolean not null default true,
  atualizado_em timestamptz not null default now(),
  unique (cliente_id, produto_id)
);

comment on table public.precos_cliente is
  'Preço negociado de um produto para uma empresa cliente. Prevalece sobre o preço de balcão.';

create index precos_cliente_cliente_id_idx on public.precos_cliente (cliente_id);
create index precos_cliente_produto_id_idx on public.precos_cliente (produto_id);

create trigger precos_cliente_atualizado_em
before update on public.precos_cliente
for each row execute function public.definir_atualizado_em();

-- ---------------------------------------------------------------------------
-- Snapshot financeiro gravado no envio do pedido
-- ---------------------------------------------------------------------------
alter table public.pedido_itens
  add column if not exists preco_unitario_aplicado numeric(12,2),
  add column if not exists origem_preco text,
  add column if not exists subtotal numeric(12,2);

alter table public.pedido_itens
  drop constraint if exists pedido_itens_origem_preco_valida;

alter table public.pedido_itens
  add constraint pedido_itens_origem_preco_valida
  check (origem_preco is null or origem_preco in ('negociado', 'balcao'));

alter table public.pedido_itens
  drop constraint if exists pedido_itens_preco_nao_negativo;

alter table public.pedido_itens
  add constraint pedido_itens_preco_nao_negativo
  check (
    (preco_unitario_aplicado is null or preco_unitario_aplicado >= 0)
    and (subtotal is null or subtotal >= 0)
  );

comment on column public.pedido_itens.preco_unitario_aplicado is
  'Preço unitário congelado no envio: negociado do cliente ou preço de balcão.';
comment on column public.pedido_itens.origem_preco is
  'Origem do preço aplicado: negociado ou balcao.';
comment on column public.pedido_itens.subtotal is
  'Quantidade × preço unitário aplicado, gravado no envio.';

alter table public.pedidos
  add column if not exists valor_total numeric(12,2);

alter table public.pedidos
  drop constraint if exists pedidos_valor_total_nao_negativo;

alter table public.pedidos
  add constraint pedidos_valor_total_nao_negativo
  check (valor_total is null or valor_total >= 0);

comment on column public.pedidos.valor_total is
  'Soma dos subtotais das linhas, gravada no envio do pedido.';

-- ---------------------------------------------------------------------------
-- View do portal: inclui preço de balcão, continua sem estoque e sem custo
-- ---------------------------------------------------------------------------
drop view if exists public.catalogo_portal;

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
  p.foto_path,
  p.preco_balcao
from public.produtos p
left join public.categorias c on c.id = p.categoria_id
where p.publicado = true
  and p.vendavel = true
  and p.ativo = true;

comment on view public.catalogo_portal is
  'Catálogo visível ao cliente autenticado. Inclui preço de balcão. Sem estoque e sem custo.';

-- ---------------------------------------------------------------------------
-- Resolução de preço: negociado ativo do cliente, senão balcão
-- ---------------------------------------------------------------------------
create or replace function public.resolver_preco_cliente(
  p_cliente_id uuid,
  p_produto_id uuid
)
returns table (preco numeric(12,2), origem text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_negociado numeric(12,2);
  v_balcao numeric(12,2);
begin
  if p_cliente_id is distinct from public.cliente_do_usuario()
     and not public.tem_papel(array['dono', 'financeiro', 'equipe']) then
    raise exception 'Sem permissão para consultar este preço.';
  end if;

  select pc.preco_negociado
    into v_negociado
  from public.precos_cliente pc
  where pc.cliente_id = p_cliente_id
    and pc.produto_id = p_produto_id
    and pc.ativo = true
  limit 1;

  if v_negociado is not null then
    preco := v_negociado;
    origem := 'negociado';
    return next;
    return;
  end if;

  select p.preco_balcao
    into v_balcao
  from public.produtos p
  where p.id = p_produto_id;

  preco := v_balcao;
  origem := 'balcao';
  return next;
end;
$$;

comment on function public.resolver_preco_cliente(uuid, uuid) is
  'Devolve o preço aplicável: negociado ativo do cliente, senão o de balcão.';

-- Catálogo com o preço do cliente logado. Nunca devolve preço de outra empresa.
create or replace function public.catalogo_do_cliente()
returns table (
  id uuid,
  referencia text,
  nome_comercial text,
  descricao_cliente text,
  categoria text,
  cor text,
  unidade text,
  multiplo_minimo integer,
  foto_path text,
  preco_aplicado numeric(12,2),
  origem_preco text,
  preco_balcao numeric(12,2)
)
language sql
stable
security definer
set search_path = public
as $$
  select
    cat.id,
    cat.referencia,
    cat.nome_comercial,
    cat.descricao_cliente,
    cat.categoria,
    cat.cor,
    cat.unidade,
    cat.multiplo_minimo,
    cat.foto_path,
    coalesce(pc.preco_negociado, cat.preco_balcao) as preco_aplicado,
    case
      when pc.preco_negociado is not null then 'negociado'
      else 'balcao'
    end as origem_preco,
    cat.preco_balcao
  from public.catalogo_portal cat
  left join public.precos_cliente pc
    on pc.produto_id = cat.id
   and pc.cliente_id = public.cliente_do_usuario()
   and pc.ativo = true
  where public.cliente_do_usuario() is not null;
$$;

comment on function public.catalogo_do_cliente() is
  'Catálogo do portal com o preço do cliente autenticado. Isolado por empresa.';

-- Envio idempotente: calcula preços no banco e grava o snapshot financeiro.
create or replace function public.enviar_pedido_portal(
  p_chave_idempotencia text,
  p_observacao_geral text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cliente_id uuid;
  v_perfil_id uuid;
  v_pedido_id uuid;
  v_existente uuid;
  v_carrinho_id uuid;
  v_total numeric(12,2) := 0;
  v_ordem integer := 0;
  r record;
  v_preco numeric(12,2);
  v_origem text;
  v_subtotal numeric(12,2);
begin
  v_perfil_id := auth.uid();
  v_cliente_id := public.cliente_do_usuario();

  if v_perfil_id is null or v_cliente_id is null then
    raise exception 'É preciso entrar no portal para enviar o pedido.';
  end if;

  if p_chave_idempotencia is null or length(trim(p_chave_idempotencia)) < 8 then
    raise exception 'A chave de envio é obrigatória.';
  end if;

  select p.id into v_existente
  from public.pedidos p
  where p.chave_idempotencia = p_chave_idempotencia
  limit 1;

  if v_existente is not null then
    if not exists (
      select 1 from public.pedidos p
      where p.id = v_existente and p.cliente_id = v_cliente_id
    ) then
      raise exception 'Pedido não encontrado.';
    end if;
    return v_existente;
  end if;

  select c.id into v_carrinho_id
  from public.carrinhos c
  where c.perfil_id = v_perfil_id
    and c.cliente_id = v_cliente_id
  limit 1;

  if v_carrinho_id is null then
    raise exception 'O carrinho está vazio.';
  end if;

  if not exists (
    select 1 from public.carrinho_itens i where i.carrinho_id = v_carrinho_id
  ) then
    raise exception 'O carrinho está vazio.';
  end if;

  insert into public.pedidos (
    cliente_id, criado_por, canal, chave_idempotencia,
    enviado_em, observacao_geral, status, teste
  ) values (
    v_cliente_id, v_perfil_id, 'portal', p_chave_idempotencia,
    now(), nullif(trim(p_observacao_geral), ''), 'enviado', false
  )
  returning id into v_pedido_id;

  for r in
    select
      i.produto_id,
      i.quantidade,
      i.observacao,
      p.referencia,
      p.descricao_erp,
      p.nome_comercial,
      p.unidade,
      p.multiplo_minimo,
      p.publicado,
      p.vendavel,
      p.ativo
    from public.carrinho_itens i
    join public.produtos p on p.id = i.produto_id
    where i.carrinho_id = v_carrinho_id
    order by p.nome_comercial
  loop
    if r.publicado is not true or r.vendavel is not true or r.ativo is not true then
      raise exception 'Há produto indisponível no carrinho.';
    end if;

    if r.quantidade is null or r.quantidade <= 0 then
      raise exception 'A quantidade deve ser maior que zero.';
    end if;

    if r.multiplo_minimo > 1 and (r.quantidade % r.multiplo_minimo) <> 0 then
      raise exception 'A quantidade precisa ser múltiplo do mínimo deste produto.';
    end if;

    select rp.preco, rp.origem
      into v_preco, v_origem
    from public.resolver_preco_cliente(v_cliente_id, r.produto_id) rp;

    if v_preco is null then
      raise exception 'Produto sem preço de balcão cadastrado.';
    end if;

    v_ordem := v_ordem + 1;
    v_subtotal := round(v_preco * r.quantidade, 2);
    v_total := v_total + v_subtotal;

    insert into public.pedido_itens (
      pedido_id, ordem, produto_id,
      referencia_copia, descricao_erp_copia, nome_comercial_copia, unidade_copia,
      quantidade, observacao,
      preco_unitario_aplicado, origem_preco, subtotal
    ) values (
      v_pedido_id, v_ordem, r.produto_id,
      r.referencia, r.descricao_erp, r.nome_comercial, r.unidade,
      r.quantidade, r.observacao,
      v_preco, v_origem, v_subtotal
    );
  end loop;

  update public.pedidos
     set valor_total = v_total
   where id = v_pedido_id;

  delete from public.carrinho_itens where carrinho_id = v_carrinho_id;

  return v_pedido_id;
end;
$$;

comment on function public.enviar_pedido_portal(text, text) is
  'Envia o carrinho do cliente logado, grava preços e totais e respeita a chave de idempotência.';

revoke all on function public.resolver_preco_cliente(uuid, uuid) from public;
revoke all on function public.catalogo_do_cliente() from public;
revoke all on function public.enviar_pedido_portal(text, text) from public;

grant execute on function public.resolver_preco_cliente(uuid, uuid) to authenticated;
grant execute on function public.catalogo_do_cliente() to authenticated;
grant execute on function public.enviar_pedido_portal(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS de preços negociados
-- ---------------------------------------------------------------------------
alter table public.precos_cliente enable row level security;

revoke all on public.precos_cliente from anon, authenticated;
grant select, insert, update, delete on public.precos_cliente to authenticated;
grant select on public.catalogo_portal to authenticated;

-- Cliente autenticado só lê registros da própria empresa.
create policy precos_cliente_ler_proprio
on public.precos_cliente for select to authenticated
using (
  cliente_id = public.cliente_do_usuario()
  and ativo = true
);

-- Papéis internos (dono, financeiro, equipe) gerenciam.
create policy precos_cliente_gestao
on public.precos_cliente for all to authenticated
using (public.tem_papel(array['dono', 'financeiro', 'equipe']))
with check (public.tem_papel(array['dono', 'financeiro', 'equipe']));
