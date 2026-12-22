-- Parte 4: checklist de separação, volumes para o romaneio e visão do cliente.
-- Sem integração com o ERP e sem NF-e. O cliente não lê campos internos de produção.

alter table public.pedidos
  add column if not exists volumes_preparados integer;

alter table public.pedidos
  drop constraint if exists pedidos_volumes_preparados_validos;

alter table public.pedidos
  add constraint pedidos_volumes_preparados_validos
  check (volumes_preparados is null or volumes_preparados > 0);

comment on column public.pedidos.volumes_preparados is
  'Volumes preparados na separação, para o romaneio. Campo interno. O cliente não vê.';

alter table public.pedido_itens
  add column if not exists separado boolean not null default false,
  add column if not exists quantidade_separada integer;

alter table public.pedido_itens
  drop constraint if exists pedido_itens_quantidade_separada_valida;

alter table public.pedido_itens
  add constraint pedido_itens_quantidade_separada_valida
  check (
    quantidade_separada is null
    or (quantidade_separada >= 0 and quantidade_separada <= quantidade)
  );

comment on column public.pedido_itens.separado is
  'Item marcado como separado. Campo interno da produção.';
comment on column public.pedido_itens.quantidade_separada is
  'Quantidade já separada. Campo interno. O cliente não vê.';

-- Leitura direta dessas colunas fica só nas funções da produção (security definer).
revoke select (volumes_preparados) on table public.pedidos from authenticated;
revoke update (volumes_preparados) on table public.pedidos from authenticated;
revoke select (separado, quantidade_separada) on table public.pedido_itens from authenticated;
revoke update (separado, quantidade_separada) on table public.pedido_itens from authenticated;

-- Produção pode tirar o pedido de aprovado e levar até a separação.
drop policy if exists pedidos_producao_atualizar on public.pedidos;

create policy pedidos_producao_atualizar
on public.pedidos for update to authenticated
using (
  public.tem_papel(array['producao'])
  and status in ('aprovado', 'expedido_producao', 'em_producao_separacao')
)
with check (
  public.tem_papel(array['producao'])
  and status in ('expedido_producao', 'em_producao_separacao', 'expedido_transporte')
);

-- Visão do portal: sem prioridade, observação interna, ERP, volumes ou checklist.
create or replace view public.pedido_portal
with (security_barrier = true) as
select
  p.id,
  p.numero,
  p.cliente_id,
  p.status,
  p.enviado_em,
  p.observacao_geral,
  p.valor_total,
  p.motivo_ajuste,
  p.motivo_recusa,
  p.criado_em
from public.pedidos p
where p.cliente_id = public.cliente_do_usuario();

comment on view public.pedido_portal is
  'Pedido do cliente. Sem prioridade interna, observação interna, dados de ERP, volumes ou checklist.';

create or replace view public.pedido_item_portal
with (security_barrier = true) as
select
  i.id,
  i.pedido_id,
  i.ordem,
  i.produto_id,
  i.referencia_copia,
  i.nome_comercial_copia,
  i.unidade_copia,
  i.quantidade,
  i.observacao,
  i.preco_unitario_aplicado,
  i.origem_preco,
  i.subtotal
from public.pedido_itens i
where public.pedido_da_empresa(i.pedido_id);

comment on view public.pedido_item_portal is
  'Itens do pedido na visão do cliente. Sem descrição interna do ERP e sem checklist de separação.';

grant select on public.pedido_portal to authenticated;
grant select on public.pedido_item_portal to authenticated;

-- O histórico de status passa a gravar o papel de quem mudou a etapa.
create or replace function public.registrar_evento_status_pedido()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.pedido_eventos (
      pedido_id, tipo, de_status, para_status, autor_id, autor_papel, visivel_cliente
    ) values (
      new.id, 'criacao', null, new.status, new.criado_por, public.papel_atual(), true
    );
    return new;
  end if;

  if new.status is distinct from old.status then
    insert into public.pedido_eventos (
      pedido_id, tipo, de_status, para_status, autor_id, autor_papel, motivo, visivel_cliente
    ) values (
      new.id,
      'transicao_status',
      old.status,
      new.status,
      auth.uid(),
      public.papel_atual(),
      coalesce(new.motivo_ajuste, new.motivo_recusa, new.motivo_cancelamento),
      true
    );
  end if;

  return new;
end;
$$;

create or replace function public.pedido_producao_json(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', p.id,
    'numero', p.numero,
    'clienteNome', c.nome,
    'status', p.status,
    'prioridadeEntrega', p.prioridade_entrega,
    'aprovadoEm', p.aprovado_em,
    'enviadoEm', p.enviado_em,
    'observacaoGeral', p.observacao_geral,
    'observacaoInterna', p.observacao_interna,
    'volumesPreparados', p.volumes_preparados,
    'quantidadeLinhas', (select count(*) from public.pedido_itens i where i.pedido_id = p.id),
    'itens', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'produtoId', i.produto_id,
          'referencia', i.referencia_copia,
          'nomeComercial', i.nome_comercial_copia,
          'unidade', i.unidade_copia,
          'quantidade', i.quantidade,
          'observacao', i.observacao,
          'separado', i.separado,
          'quantidadeSeparada', i.quantidade_separada
        )
        order by i.ordem
      )
      from public.pedido_itens i
      where i.pedido_id = p.id
    ), '[]'::jsonb)
  )
  from public.pedidos p
  join public.clientes c on c.id = p.cliente_id
  where p.id = p_id;
$$;

create or replace function public.listar_fila_producao()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.tem_papel(array['dono', 'producao']) then
    raise exception 'Sem permissão para operar a produção.';
  end if;

  return coalesce((
    select jsonb_agg(
      public.pedido_producao_json(p.id)
      order by
        case p.prioridade_entrega
          when 'urgente' then 0
          when 'alta' then 1
          when 'normal' then 2
          else 3
        end,
        p.aprovado_em asc nulls last,
        p.numero asc
    )
    from public.pedidos p
    where p.status in ('aprovado', 'expedido_producao', 'em_producao_separacao')
  ), '[]'::jsonb);
end;
$$;

create or replace function public.obter_pedido_producao(p_pedido_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_status text;
  v_pedido jsonb;
begin
  if not public.tem_papel(array['dono', 'producao']) then
    raise exception 'Sem permissão para operar a produção.';
  end if;

  select status into v_status from public.pedidos where id = p_pedido_id;
  if v_status is null then
    raise exception 'Pedido não encontrado.';
  end if;
  if v_status not in ('aprovado', 'expedido_producao', 'em_producao_separacao') then
    raise exception 'Este pedido não está na fila de produção.';
  end if;

  v_pedido := public.pedido_producao_json(p_pedido_id);
  if v_pedido is null then
    raise exception 'Pedido não encontrado.';
  end if;
  return v_pedido;
end;
$$;

create or replace function public.expedir_pedido_producao(p_pedido_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  if not public.tem_papel(array['dono', 'producao']) then
    raise exception 'Sem permissão para operar a produção.';
  end if;

  select status into v_status from public.pedidos where id = p_pedido_id;
  if v_status is null then
    raise exception 'Pedido não encontrado.';
  end if;
  if v_status <> 'aprovado' then
    raise exception 'Só é possível expedir para produção um pedido aprovado.';
  end if;

  update public.pedidos
     set status = 'expedido_producao'
   where id = p_pedido_id;

  return public.pedido_producao_json(p_pedido_id);
end;
$$;

create or replace function public.iniciar_producao_separacao(p_pedido_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  if not public.tem_papel(array['dono', 'producao']) then
    raise exception 'Sem permissão para operar a produção.';
  end if;

  select status into v_status from public.pedidos where id = p_pedido_id;
  if v_status is null then
    raise exception 'Pedido não encontrado.';
  end if;
  if v_status <> 'expedido_producao' then
    raise exception 'Só é possível iniciar a produção de um pedido já expedido.';
  end if;

  update public.pedidos
     set status = 'em_producao_separacao'
   where id = p_pedido_id;

  return public.pedido_producao_json(p_pedido_id);
end;
$$;

create or replace function public.salvar_separacao_producao(
  p_pedido_id uuid,
  p_volumes integer,
  p_itens jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_item jsonb;
  v_produto uuid;
  v_separado boolean;
  v_qtd integer;
  v_pedida integer;
begin
  if not public.tem_papel(array['dono', 'producao']) then
    raise exception 'Sem permissão para operar a produção.';
  end if;
  if p_volumes is null or p_volumes < 1 then
    raise exception 'Informe quantos volumes foram preparados.';
  end if;

  select status into v_status from public.pedidos where id = p_pedido_id;
  if v_status is null then
    raise exception 'Pedido não encontrado.';
  end if;
  if v_status <> 'em_producao_separacao' then
    raise exception 'O checklist abre depois de iniciar a produção e a separação.';
  end if;

  update public.pedidos
     set volumes_preparados = p_volumes
   where id = p_pedido_id;

  for v_item in select value from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb))
  loop
    v_produto := (v_item->>'produto_id')::uuid;
    v_separado := coalesce((v_item->>'separado')::boolean, false);
    v_qtd := (v_item->>'quantidade_separada')::integer;

    select quantidade into v_pedida
    from public.pedido_itens
    where pedido_id = p_pedido_id
      and produto_id = v_produto;

    if v_pedida is null then
      raise exception 'Item não encontrado neste pedido.';
    end if;
    if v_qtd is null or v_qtd < 0 or v_qtd > v_pedida then
      raise exception 'A quantidade separada precisa ficar entre zero e a quantidade do pedido.';
    end if;
    if v_separado and v_qtd < 1 then
      raise exception 'Informe a quantidade separada do item marcado.';
    end if;

    update public.pedido_itens
       set separado = v_separado,
           quantidade_separada = v_qtd
     where pedido_id = p_pedido_id
       and produto_id = v_produto;
  end loop;

  insert into public.pedido_eventos (
    pedido_id, tipo, de_status, para_status, autor_id, autor_papel, visivel_cliente, detalhes
  ) values (
    p_pedido_id,
    'separacao',
    v_status,
    v_status,
    auth.uid(),
    public.papel_atual(),
    false,
    jsonb_build_object('volumes', p_volumes)
  );

  return public.pedido_producao_json(p_pedido_id);
end;
$$;

revoke all on function public.pedido_producao_json(uuid) from public, anon, authenticated;
revoke all on function public.listar_fila_producao() from public;
revoke all on function public.obter_pedido_producao(uuid) from public;
revoke all on function public.expedir_pedido_producao(uuid) from public;
revoke all on function public.iniciar_producao_separacao(uuid) from public;
revoke all on function public.salvar_separacao_producao(uuid, integer, jsonb) from public;

grant execute on function public.listar_fila_producao() to authenticated;
grant execute on function public.obter_pedido_producao(uuid) to authenticated;
grant execute on function public.expedir_pedido_producao(uuid) to authenticated;
grant execute on function public.iniciar_producao_separacao(uuid) to authenticated;
grant execute on function public.salvar_separacao_producao(uuid, integer, jsonb) to authenticated;
