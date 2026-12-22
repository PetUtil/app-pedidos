-- Parte 6: módulo financeiro v1.
-- Limite, condição e situação do cliente são internos.
-- Títulos a receber: só dono e financeiro. Sem NF-e e sem integração com o ERP.

-- ---------------------------------------------------------------------------
-- Campos financeiros internos em clientes
-- ---------------------------------------------------------------------------
alter table public.clientes
  add column if not exists limite_credito numeric(12,2);

alter table public.clientes
  add column if not exists condicao_pagamento_padrao text;

alter table public.clientes
  add column if not exists situacao_financeira text not null default 'regular';

alter table public.clientes
  drop constraint if exists clientes_situacao_financeira_valida;

alter table public.clientes
  add constraint clientes_situacao_financeira_valida
  check (situacao_financeira in ('regular', 'atencao', 'bloqueado'));

alter table public.clientes
  drop constraint if exists clientes_limite_credito_valido;

alter table public.clientes
  add constraint clientes_limite_credito_valido
  check (limite_credito is null or limite_credito >= 0);

comment on column public.clientes.limite_credito is
  'Limite de crédito interno. Cliente e produção nunca leem este campo.';
comment on column public.clientes.condicao_pagamento_padrao is
  'Condição padrão, por exemplo 30 dias ou 30/60 dias. Campo interno.';
comment on column public.clientes.situacao_financeira is
  'regular, atencao ou bloqueado. Campo interno do financeiro.';

-- Cliente e produção continuam lendo o cadastro, sem as colunas financeiras.
revoke select (limite_credito, condicao_pagamento_padrao, situacao_financeira)
  on table public.clientes from authenticated;
revoke update (limite_credito, condicao_pagamento_padrao, situacao_financeira)
  on table public.clientes from authenticated;
revoke insert (limite_credito, condicao_pagamento_padrao, situacao_financeira)
  on table public.clientes from authenticated;

-- Visão financeira: o dono da view lê as colunas revogadas.
-- O filtro de papel impede cliente, produção e equipe.
create or replace view public.clientes_financeiro
with (security_barrier = true) as
select
  c.id,
  c.nome,
  c.codigo_erp,
  c.limite_credito,
  c.condicao_pagamento_padrao,
  c.situacao_financeira
from public.clientes c
where public.tem_papel(array['dono', 'financeiro']);

comment on view public.clientes_financeiro is
  'Cadastro financeiro interno. Só dono e financeiro enxergam limite, condição e situação.';

-- Visão operacional sem campos financeiros, para produção e demais papéis internos.
create or replace view public.clientes_operacional
with (security_barrier = true) as
select
  c.id,
  c.nome,
  c.codigo_erp,
  c.cidade,
  c.uf,
  c.status_acesso,
  c.ativo
from public.clientes c
where public.eh_interno();

comment on view public.clientes_operacional is
  'Cadastro operacional do cliente. Sem limite, condição nem situação financeira.';

-- Visão do portal: o próprio cliente, sem campos financeiros internos.
create or replace view public.clientes_portal
with (security_barrier = true) as
select
  c.id,
  c.nome,
  c.status_acesso,
  c.ativo
from public.clientes c
where c.id = public.cliente_do_usuario();

comment on view public.clientes_portal is
  'Cliente no portal. Sem limite de crédito, condição nem situação financeira.';

grant select on public.clientes_financeiro to authenticated;
grant select on public.clientes_operacional to authenticated;
grant select on public.clientes_portal to authenticated;

-- ---------------------------------------------------------------------------
-- Títulos a receber
-- ---------------------------------------------------------------------------
create table public.titulos_receber (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.pedidos (id),
  cliente_id uuid not null references public.clientes (id),
  numero_parcela integer not null check (numero_parcela >= 1),
  total_parcelas integer not null check (total_parcelas >= 1),
  valor numeric(12,2) not null check (valor > 0),
  data_vencimento date not null,
  data_pagamento date,
  forma_pagamento text
    check (
      forma_pagamento is null
      or forma_pagamento in ('boleto', 'pix', 'transferencia', 'dinheiro', 'cheque')
    ),
  status text not null default 'em_aberto'
    check (status in ('em_aberto', 'pago', 'cancelado')),
  observacao text,
  criado_por uuid references public.perfis (id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint titulos_parcela_dentro_do_total check (numero_parcela <= total_parcelas),
  constraint titulos_pago_com_data check (
    status <> 'pago'
    or (data_pagamento is not null and forma_pagamento is not null)
  ),
  unique (pedido_id, numero_parcela)
);

comment on table public.titulos_receber is
  'Parcelas a receber geradas a partir do pedido. Sem boleto bancário e sem NF-e.';

create index titulos_receber_pedido_id_idx on public.titulos_receber (pedido_id);
create index titulos_receber_cliente_id_idx on public.titulos_receber (cliente_id);
create index titulos_receber_status_idx on public.titulos_receber (status);
create index titulos_receber_vencimento_idx on public.titulos_receber (data_vencimento);

create trigger titulos_receber_atualizado_em
before update on public.titulos_receber
for each row execute function public.definir_atualizado_em();

alter table public.titulos_receber enable row level security;

revoke all on table public.titulos_receber from anon, authenticated;
grant select, insert, update on public.titulos_receber to authenticated;

create policy titulos_receber_ler_financeiro
on public.titulos_receber for select to authenticated
using (public.tem_papel(array['dono', 'financeiro']));

create policy titulos_receber_inserir_financeiro
on public.titulos_receber for insert to authenticated
with check (public.tem_papel(array['dono', 'financeiro']));

create policy titulos_receber_atualizar_financeiro
on public.titulos_receber for update to authenticated
using (public.tem_papel(array['dono', 'financeiro']))
with check (public.tem_papel(array['dono', 'financeiro']));

-- Produção deixa de ler pedido ainda retido no financeiro.
drop policy if exists pedidos_interno_ler on public.pedidos;
create policy pedidos_interno_ler
on public.pedidos for select to authenticated
using (
  public.tem_papel(array['dono', 'financeiro', 'equipe'])
  or (
    public.tem_papel(array['producao'])
    and status in (
      'aprovado',
      'expedido_producao',
      'em_producao_separacao',
      'expedido_transporte'
    )
  )
);

drop policy if exists pedido_itens_interno_ler on public.pedido_itens;
create policy pedido_itens_interno_ler
on public.pedido_itens for select to authenticated
using (
  public.tem_papel(array['dono', 'financeiro', 'equipe'])
  or (
    public.tem_papel(array['producao'])
    and exists (
      select 1 from public.pedidos p
      where p.id = pedido_id
        and p.status in (
          'aprovado',
          'expedido_producao',
          'em_producao_separacao',
          'expedido_transporte'
        )
    )
  )
);

-- ---------------------------------------------------------------------------
-- Funções do financeiro
-- ---------------------------------------------------------------------------
create or replace function public.atualizar_financeiro_cliente(
  p_cliente_id uuid,
  p_limite_credito numeric,
  p_condicao_pagamento text,
  p_situacao_financeira text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.tem_papel(array['dono', 'financeiro']) then
    raise exception 'Somente o dono ou o financeiro pode editar a condição financeira.';
  end if;

  if p_situacao_financeira is null
     or p_situacao_financeira not in ('regular', 'atencao', 'bloqueado') then
    raise exception 'Situação financeira inválida.';
  end if;

  if p_limite_credito is not null and p_limite_credito < 0 then
    raise exception 'O limite de crédito não pode ser negativo.';
  end if;

  update public.clientes
     set limite_credito = p_limite_credito,
         condicao_pagamento_padrao = nullif(trim(p_condicao_pagamento), ''),
         situacao_financeira = p_situacao_financeira
   where id = p_cliente_id;

  if not found then
    raise exception 'Cliente não encontrado.';
  end if;

  return p_cliente_id;
end;
$$;

create or replace function public.liberar_pedido_financeiro(
  p_pedido_id uuid,
  p_observacao text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  if not public.tem_papel(array['dono', 'financeiro']) then
    raise exception 'Somente o dono ou o financeiro pode liberar o pedido.';
  end if;

  select status into v_status from public.pedidos where id = p_pedido_id;
  if v_status is null then
    raise exception 'Pedido não encontrado.';
  end if;
  if v_status <> 'aguardando_liberacao_financeira' then
    raise exception 'Só é possível liberar um pedido aguardando o financeiro.';
  end if;

  update public.pedidos
     set status = 'aprovado',
         liberacao_financeira = 'liberado',
         liberacao_financeira_por = auth.uid(),
         liberacao_financeira_em = now()
   where id = p_pedido_id;

  insert into public.pedido_eventos (
    pedido_id, tipo, de_status, para_status, autor_id, autor_papel, motivo, visivel_cliente
  ) values (
    p_pedido_id,
    'liberacao_financeira',
    'aguardando_liberacao_financeira',
    'aprovado',
    auth.uid(),
    public.papel_atual(),
    'Pedido confirmado.',
    true
  );

  if p_observacao is not null and length(trim(p_observacao)) > 0 then
    insert into public.pedido_eventos (
      pedido_id, tipo, de_status, para_status, autor_id, autor_papel, motivo, visivel_cliente
    ) values (
      p_pedido_id,
      'observacao_financeira',
      'aprovado',
      'aprovado',
      auth.uid(),
      public.papel_atual(),
      trim(p_observacao),
      false
    );
  end if;

  return p_pedido_id;
end;
$$;

create or replace function public.reter_pedido_financeiro(
  p_pedido_id uuid,
  p_observacao text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  if not public.tem_papel(array['dono', 'financeiro']) then
    raise exception 'Somente o dono ou o financeiro pode reter o pedido.';
  end if;
  if p_observacao is null or length(trim(p_observacao)) < 3 then
    raise exception 'Informe a observação interna da retenção.';
  end if;

  select status into v_status from public.pedidos where id = p_pedido_id;
  if v_status is null then
    raise exception 'Pedido não encontrado.';
  end if;
  if v_status <> 'aguardando_liberacao_financeira' then
    raise exception 'Só é possível reter um pedido aguardando o financeiro.';
  end if;

  update public.pedidos
     set liberacao_financeira = 'retido',
         liberacao_financeira_por = auth.uid(),
         liberacao_financeira_em = now()
   where id = p_pedido_id;

  insert into public.pedido_eventos (
    pedido_id, tipo, de_status, para_status, autor_id, autor_papel, motivo, visivel_cliente
  ) values (
    p_pedido_id,
    'retencao_financeira',
    v_status,
    v_status,
    auth.uid(),
    public.papel_atual(),
    trim(p_observacao),
    false
  );

  return p_pedido_id;
end;
$$;

create or replace function public.gerar_parcelas_pedido(
  p_pedido_id uuid,
  p_plano text
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_cliente uuid;
  v_total numeric(12,2);
  v_n integer;
  v_prazos integer[];
  v_total_centavos integer;
  v_base integer;
  v_resto integer;
  v_i integer;
  v_valor numeric(12,2);
begin
  if not public.tem_papel(array['dono', 'financeiro']) then
    raise exception 'Somente o dono ou o financeiro pode gerar parcelas.';
  end if;

  if p_plano = 'a_vista' then
    v_n := 1;
    v_prazos := array[0];
  elsif p_plano = '30' then
    v_n := 1;
    v_prazos := array[30];
  elsif p_plano = '30_60' then
    v_n := 2;
    v_prazos := array[30, 60];
  elsif p_plano = '30_60_90' then
    v_n := 3;
    v_prazos := array[30, 60, 90];
  else
    raise exception 'Plano de parcelas inválido.';
  end if;

  select status, cliente_id, valor_total
    into v_status, v_cliente, v_total
  from public.pedidos
  where id = p_pedido_id;

  if v_status is null then
    raise exception 'Pedido não encontrado.';
  end if;
  if v_status not in (
    'aprovado',
    'expedido_producao',
    'em_producao_separacao',
    'expedido_transporte'
  ) then
    raise exception 'Só é possível gerar parcelas de pedido aprovado.';
  end if;
  if v_total is null or v_total <= 0 then
    raise exception 'O pedido não tem valor total para parcelar.';
  end if;
  if exists (
    select 1 from public.titulos_receber
    where pedido_id = p_pedido_id and status <> 'cancelado'
  ) then
    raise exception 'Este pedido já tem parcelas geradas.';
  end if;

  v_total_centavos := round(v_total * 100);
  v_base := v_total_centavos / v_n;
  v_resto := v_total_centavos - (v_base * v_n);

  for v_i in 1..v_n loop
    v_valor := (v_base + case when v_i = v_n then v_resto else 0 end)::numeric / 100;
    insert into public.titulos_receber (
      pedido_id, cliente_id, numero_parcela, total_parcelas, valor,
      data_vencimento, status, criado_por
    ) values (
      p_pedido_id,
      v_cliente,
      v_i,
      v_n,
      v_valor,
      current_date + v_prazos[v_i],
      'em_aberto',
      auth.uid()
    );
  end loop;

  return v_n;
end;
$$;

create or replace function public.baixar_titulo_receber(
  p_titulo_id uuid,
  p_data_pagamento date,
  p_forma_pagamento text,
  p_observacao text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  if not public.tem_papel(array['dono', 'financeiro']) then
    raise exception 'Somente o dono ou o financeiro pode baixar o título.';
  end if;
  if p_data_pagamento is null then
    raise exception 'Informe a data de pagamento.';
  end if;
  if p_forma_pagamento is null
     or p_forma_pagamento not in ('boleto', 'pix', 'transferencia', 'dinheiro', 'cheque') then
    raise exception 'Informe a forma de pagamento.';
  end if;

  select status into v_status from public.titulos_receber where id = p_titulo_id;
  if v_status is null then
    raise exception 'Título não encontrado.';
  end if;
  if v_status <> 'em_aberto' then
    raise exception 'Só é possível baixar um título em aberto.';
  end if;

  update public.titulos_receber
     set status = 'pago',
         data_pagamento = p_data_pagamento,
         forma_pagamento = p_forma_pagamento,
         observacao = coalesce(nullif(trim(p_observacao), ''), observacao)
   where id = p_titulo_id;

  return p_titulo_id;
end;
$$;

revoke all on function public.atualizar_financeiro_cliente(uuid, numeric, text, text) from public;
revoke all on function public.liberar_pedido_financeiro(uuid, text) from public;
revoke all on function public.reter_pedido_financeiro(uuid, text) from public;
revoke all on function public.gerar_parcelas_pedido(uuid, text) from public;
revoke all on function public.baixar_titulo_receber(uuid, date, text, text) from public;

grant execute on function public.atualizar_financeiro_cliente(uuid, numeric, text, text) to authenticated;
grant execute on function public.liberar_pedido_financeiro(uuid, text) to authenticated;
grant execute on function public.reter_pedido_financeiro(uuid, text) to authenticated;
grant execute on function public.gerar_parcelas_pedido(uuid, text) to authenticated;
grant execute on function public.baixar_titulo_receber(uuid, date, text, text) to authenticated;
