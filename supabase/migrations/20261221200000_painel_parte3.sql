-- Parte 3: observação interna da aprovação e funções do painel.
-- Lançamento no ERP continua manual. Sem integração e sem NF-e.

alter table public.pedidos
  add column if not exists observacao_interna text;

comment on column public.pedidos.observacao_interna is
  'Observação interna da aprovação. Não aparece no portal do cliente.';

create or replace function public.aprovar_pedido_painel(
  p_pedido_id uuid,
  p_prioridade text,
  p_observacao_interna text default null,
  p_aguardar_liberacao boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_destino text;
begin
  if not public.tem_papel(array['dono']) then
    raise exception 'Somente o dono pode aprovar o pedido.';
  end if;

  if p_prioridade is null or p_prioridade not in ('normal', 'alta', 'urgente') then
    raise exception 'Escolha a prioridade de entrega: normal, alta ou urgente.';
  end if;

  select status into v_status from public.pedidos where id = p_pedido_id;
  if v_status is null then
    raise exception 'Pedido não encontrado.';
  end if;

  if v_status = 'enviado' then
    update public.pedidos set status = 'em_validacao' where id = p_pedido_id;
    v_status := 'em_validacao';
  end if;

  if v_status <> 'em_validacao' then
    raise exception 'Só é possível aprovar um pedido em validação.';
  end if;

  v_destino := case
    when p_aguardar_liberacao then 'aguardando_liberacao_financeira'
    else 'aprovado'
  end;

  update public.pedidos
     set status = v_destino,
         prioridade_entrega = p_prioridade,
         observacao_interna = nullif(trim(p_observacao_interna), ''),
         aprovado_por = auth.uid(),
         aprovado_em = now(),
         liberacao_financeira = case
           when p_aguardar_liberacao then 'pendente'
           else 'nao_aplicavel'
         end
   where id = p_pedido_id;

  return p_pedido_id;
end;
$$;

create or replace function public.pedir_ajuste_pedido_painel(
  p_pedido_id uuid,
  p_motivo text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  if not public.tem_papel(array['dono']) then
    raise exception 'Somente o dono pode pedir ajuste.';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 3 then
    raise exception 'Informe o que o cliente precisa ajustar.';
  end if;

  select status into v_status from public.pedidos where id = p_pedido_id;
  if v_status = 'enviado' then
    update public.pedidos set status = 'em_validacao' where id = p_pedido_id;
    v_status := 'em_validacao';
  end if;
  if v_status <> 'em_validacao' then
    raise exception 'Só é possível pedir ajuste em um pedido em validação.';
  end if;

  update public.pedidos
     set status = 'ajuste_solicitado',
         motivo_ajuste = trim(p_motivo)
   where id = p_pedido_id;

  return p_pedido_id;
end;
$$;

create or replace function public.recusar_pedido_painel(
  p_pedido_id uuid,
  p_motivo text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  if not public.tem_papel(array['dono']) then
    raise exception 'Somente o dono pode recusar o pedido.';
  end if;
  if p_motivo is null or length(trim(p_motivo)) < 3 then
    raise exception 'Informe o motivo da recusa.';
  end if;

  select status into v_status from public.pedidos where id = p_pedido_id;
  if v_status = 'enviado' then
    update public.pedidos set status = 'em_validacao' where id = p_pedido_id;
    v_status := 'em_validacao';
  end if;
  if v_status <> 'em_validacao' then
    raise exception 'Só é possível recusar um pedido em validação.';
  end if;

  update public.pedidos
     set status = 'recusado',
         motivo_recusa = trim(p_motivo)
   where id = p_pedido_id;

  return p_pedido_id;
end;
$$;

create or replace function public.marcar_lancado_erp_painel(
  p_pedido_id uuid,
  p_referencia text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_lancado boolean;
begin
  if not public.tem_papel(array['dono', 'financeiro']) then
    raise exception 'Somente o financeiro ou o dono pode marcar o lançamento no ERP.';
  end if;

  select status, erp_lancado into v_status, v_lancado
  from public.pedidos
  where id = p_pedido_id;

  if v_status is null then
    raise exception 'Pedido não encontrado.';
  end if;
  if v_status not in (
    'aprovado',
    'aguardando_liberacao_financeira',
    'expedido_producao',
    'em_producao_separacao',
    'expedido_transporte'
  ) then
    raise exception 'Só é possível marcar lançamento depois da aprovação.';
  end if;
  if v_lancado then
    raise exception 'Este pedido já foi marcado como lançado no ERP.';
  end if;

  update public.pedidos
     set erp_lancado = true,
         erp_referencia = nullif(trim(p_referencia), ''),
         erp_lancado_por = auth.uid(),
         erp_lancado_em = now()
   where id = p_pedido_id;

  insert into public.pedido_eventos (
    pedido_id, tipo, de_status, para_status, autor_id, autor_papel, motivo, visivel_cliente
  ) values (
    p_pedido_id,
    'lancamento_erp',
    v_status,
    v_status,
    auth.uid(),
    public.papel_atual(),
    'Lançamento manual no ERP registrado.',
    false
  );

  return p_pedido_id;
end;
$$;

revoke all on function public.aprovar_pedido_painel(uuid, text, text, boolean) from public;
revoke all on function public.pedir_ajuste_pedido_painel(uuid, text) from public;
revoke all on function public.recusar_pedido_painel(uuid, text) from public;
revoke all on function public.marcar_lancado_erp_painel(uuid, text) from public;

grant execute on function public.aprovar_pedido_painel(uuid, text, text, boolean) to authenticated;
grant execute on function public.pedir_ajuste_pedido_painel(uuid, text) to authenticated;
grant execute on function public.recusar_pedido_painel(uuid, text) to authenticated;
grant execute on function public.marcar_lancado_erp_painel(uuid, text) to authenticated;
