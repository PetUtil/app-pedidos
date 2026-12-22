-- Parte 5: romaneio por carga/transporte e expedição.
-- Sem integração com o ERP e sem NF-e. O cliente nunca lê romaneio nem dados de outra empresa.

-- A Parte 1 deixou um rascunho de cargas/romaneio_itens. Esta etapa troca pelo fluxo real.
drop policy if exists romaneio_itens_interno on public.romaneio_itens;
drop policy if exists romaneios_interno on public.romaneios;
drop policy if exists cargas_interno on public.cargas;

drop table if exists public.romaneio_itens;
drop table if exists public.romaneios;
drop table if exists public.cargas;

drop trigger if exists cargas_atualizado_em on public.cargas;

create sequence if not exists public.romaneio_numero_seq start with 1;

create table public.romaneios (
  id uuid primary key default gen_random_uuid(),
  numero text not null unique,
  nome_carga text not null,
  motorista text,
  placa text,
  data_prevista date,
  data_expedicao timestamptz,
  observacao text,
  status text not null default 'montando'
    check (status in ('montando', 'expedido')),
  criado_por uuid references public.perfis (id),
  expedido_por uuid references public.perfis (id),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint romaneios_nome_carga_preenchido check (length(trim(nome_carga)) > 0),
  constraint romaneios_expedido_com_data check (
    status <> 'expedido'
    or data_expedicao is not null
  )
);

comment on table public.romaneios is
  'Carga/romaneio interno. Número sequencial ROM-0001. O cliente não vê esta tabela.';
comment on column public.romaneios.nome_carga is
  'Nome da carga ou da transportadora, informado na montagem.';
comment on column public.romaneios.motorista is
  'Motorista da carga. Dado interno. O cliente não vê.';
comment on column public.romaneios.placa is
  'Placa do veículo. Dado interno. O cliente não vê.';

create trigger romaneios_atualizado_em
before update on public.romaneios
for each row execute function public.definir_atualizado_em();

create or replace function public.definir_numero_romaneio()
returns trigger
language plpgsql
as $$
begin
  if new.numero is null or length(trim(new.numero)) = 0 then
    new.numero := 'ROM-' || lpad(nextval('public.romaneio_numero_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

create trigger romaneios_definir_numero
before insert on public.romaneios
for each row execute function public.definir_numero_romaneio();

create table public.romaneio_pedidos (
  romaneio_id uuid not null references public.romaneios (id) on delete cascade,
  pedido_id uuid not null references public.pedidos (id),
  incluido_em timestamptz not null default now(),
  primary key (romaneio_id, pedido_id),
  unique (pedido_id)
);

comment on table public.romaneio_pedidos is
  'Vínculo de um pedido em produção/separação com uma carga. Um pedido entra em no máximo um romaneio.';

create index romaneio_pedidos_romaneio_id_idx on public.romaneio_pedidos (romaneio_id);
create index romaneios_status_idx on public.romaneios (status);

alter table public.romaneios enable row level security;
alter table public.romaneio_pedidos enable row level security;

revoke all on table public.romaneios from public, anon, authenticated;
revoke all on table public.romaneio_pedidos from public, anon, authenticated;

grant select on table public.romaneios to authenticated;
grant select on table public.romaneio_pedidos to authenticated;
grant insert, update on table public.romaneios to authenticated;
grant insert, delete on table public.romaneio_pedidos to authenticated;

-- Dono, produção e financeiro consultam. Cliente não tem política de leitura.
create policy romaneios_ler_interno
on public.romaneios for select to authenticated
using (public.tem_papel(array['dono', 'producao', 'financeiro']));

create policy romaneios_inserir_operacao
on public.romaneios for insert to authenticated
with check (public.tem_papel(array['dono', 'producao']));

create policy romaneios_atualizar_operacao
on public.romaneios for update to authenticated
using (public.tem_papel(array['dono', 'producao']))
with check (public.tem_papel(array['dono', 'producao']));

create policy romaneio_pedidos_ler_interno
on public.romaneio_pedidos for select to authenticated
using (public.tem_papel(array['dono', 'producao', 'financeiro']));

create policy romaneio_pedidos_inserir_operacao
on public.romaneio_pedidos for insert to authenticated
with check (public.tem_papel(array['dono', 'producao']));

create policy romaneio_pedidos_apagar_operacao
on public.romaneio_pedidos for delete to authenticated
using (public.tem_papel(array['dono', 'producao']));

create or replace function public.pedido_pronto_embarque_json(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', p.id,
    'numero', p.numero,
    'clienteId', p.cliente_id,
    'clienteNome', c.nome,
    'status', p.status,
    'volumesPreparados', p.volumes_preparados,
    'itens', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'produtoId', i.produto_id,
          'referencia', i.referencia_copia,
          'nomeComercial', i.nome_comercial_copia,
          'unidade', i.unidade_copia,
          'quantidade', i.quantidade,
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

create or replace function public.romaneio_json(p_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', r.id,
    'numero', r.numero,
    'nomeCarga', r.nome_carga,
    'motorista', r.motorista,
    'placa', r.placa,
    'dataPrevista', r.data_prevista,
    'dataExpedicao', r.data_expedicao,
    'observacao', r.observacao,
    'status', r.status,
    'criadoEm', r.criado_em,
    'totalVolumes', coalesce((
      select sum(p.volumes_preparados)
      from public.romaneio_pedidos rp
      join public.pedidos p on p.id = rp.pedido_id
      where rp.romaneio_id = r.id
    ), 0),
    'quantidadePedidos', (
      select count(*) from public.romaneio_pedidos rp where rp.romaneio_id = r.id
    ),
    'pedidos', coalesce((
      select jsonb_agg(
        public.pedido_pronto_embarque_json(rp.pedido_id)
        order by p.numero
      )
      from public.romaneio_pedidos rp
      join public.pedidos p on p.id = rp.pedido_id
      where rp.romaneio_id = r.id
    ), '[]'::jsonb),
    'resumoProdutos', coalesce((
      select jsonb_agg(linha order by linha->>'referencia')
      from (
        select jsonb_build_object(
          'produtoId', i.produto_id,
          'referencia', i.referencia_copia,
          'nomeComercial', i.nome_comercial_copia,
          'unidade', i.unidade_copia,
          'quantidadeSeparada', sum(coalesce(i.quantidade_separada, 0))
        ) as linha
        from public.romaneio_pedidos rp
        join public.pedido_itens i on i.pedido_id = rp.pedido_id
        where rp.romaneio_id = r.id
        group by i.produto_id, i.referencia_copia, i.nome_comercial_copia, i.unidade_copia
      ) resumo
    ), '[]'::jsonb)
  )
  from public.romaneios r
  where r.id = p_id;
$$;

create or replace function public.listar_pedidos_prontos_embarque()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.tem_papel(array['dono', 'producao', 'financeiro']) then
    raise exception 'Sem permissão para consultar os romaneios.';
  end if;

  return coalesce((
    select jsonb_agg(
      public.pedido_pronto_embarque_json(p.id)
      order by p.numero
    )
    from public.pedidos p
    where p.status = 'em_producao_separacao'
      and p.volumes_preparados is not null
      and not exists (
        select 1 from public.romaneio_pedidos rp where rp.pedido_id = p.id
      )
  ), '[]'::jsonb);
end;
$$;

create or replace function public.listar_romaneios()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.tem_papel(array['dono', 'producao', 'financeiro']) then
    raise exception 'Sem permissão para consultar os romaneios.';
  end if;

  return coalesce((
    select jsonb_agg(public.romaneio_json(r.id) order by r.criado_em desc)
    from public.romaneios r
  ), '[]'::jsonb);
end;
$$;

create or replace function public.obter_romaneio(p_romaneio_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_romaneio jsonb;
begin
  if not public.tem_papel(array['dono', 'producao', 'financeiro']) then
    raise exception 'Sem permissão para consultar os romaneios.';
  end if;

  v_romaneio := public.romaneio_json(p_romaneio_id);
  if v_romaneio is null then
    raise exception 'Romaneio não encontrado.';
  end if;
  return v_romaneio;
end;
$$;

create or replace function public.criar_romaneio(
  p_nome_carga text,
  p_motorista text,
  p_placa text,
  p_data_prevista date,
  p_observacao text,
  p_pedido_ids uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_pedido uuid;
  v_status text;
  v_volumes integer;
begin
  if not public.tem_papel(array['dono', 'producao']) then
    raise exception 'Sem permissão para montar romaneio.';
  end if;
  if p_nome_carga is null or length(trim(p_nome_carga)) = 0 then
    raise exception 'Informe o nome da carga ou da transportadora.';
  end if;
  if p_pedido_ids is null or coalesce(array_length(p_pedido_ids, 1), 0) < 1 then
    raise exception 'Selecione pelo menos um pedido para a carga.';
  end if;

  insert into public.romaneios (
    nome_carga, motorista, placa, data_prevista, observacao, status, criado_por
  ) values (
    trim(p_nome_carga),
    nullif(trim(coalesce(p_motorista, '')), ''),
    nullif(trim(coalesce(p_placa, '')), ''),
    p_data_prevista,
    nullif(trim(coalesce(p_observacao, '')), ''),
    'montando',
    auth.uid()
  )
  returning id into v_id;

  foreach v_pedido in array p_pedido_ids
  loop
    select status, volumes_preparados
      into v_status, v_volumes
    from public.pedidos
    where id = v_pedido;

    if v_status is null then
      raise exception 'Pedido não encontrado.';
    end if;
    if v_status <> 'em_producao_separacao' then
      raise exception 'Só entra no romaneio o pedido em produção e separação.';
    end if;
    if v_volumes is null then
      raise exception 'O pedido precisa ter volumes preparados antes de entrar na carga.';
    end if;
    if exists (select 1 from public.romaneio_pedidos where pedido_id = v_pedido) then
      raise exception 'Este pedido já está em outra carga.';
    end if;

    insert into public.romaneio_pedidos (romaneio_id, pedido_id)
    values (v_id, v_pedido);
  end loop;

  return public.romaneio_json(v_id);
end;
$$;

create or replace function public.atualizar_romaneio(
  p_romaneio_id uuid,
  p_nome_carga text,
  p_motorista text,
  p_placa text,
  p_data_prevista date,
  p_observacao text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
begin
  if not public.tem_papel(array['dono', 'producao']) then
    raise exception 'Sem permissão para editar romaneio.';
  end if;
  if p_nome_carga is null or length(trim(p_nome_carga)) = 0 then
    raise exception 'Informe o nome da carga ou da transportadora.';
  end if;

  select status into v_status from public.romaneios where id = p_romaneio_id;
  if v_status is null then
    raise exception 'Romaneio não encontrado.';
  end if;
  if v_status <> 'montando' then
    raise exception 'Só é possível editar um romaneio ainda em montagem.';
  end if;

  update public.romaneios
     set nome_carga = trim(p_nome_carga),
         motorista = nullif(trim(coalesce(p_motorista, '')), ''),
         placa = nullif(trim(coalesce(p_placa, '')), ''),
         data_prevista = p_data_prevista,
         observacao = nullif(trim(coalesce(p_observacao, '')), '')
   where id = p_romaneio_id;

  return public.romaneio_json(p_romaneio_id);
end;
$$;

create or replace function public.expedir_romaneio(p_romaneio_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_status text;
  v_pedido uuid;
  v_status_pedido text;
begin
  if not public.tem_papel(array['dono', 'producao']) then
    raise exception 'Sem permissão para expedir a carga.';
  end if;

  select status into v_status from public.romaneios where id = p_romaneio_id;
  if v_status is null then
    raise exception 'Romaneio não encontrado.';
  end if;
  if v_status <> 'montando' then
    raise exception 'Esta carga já foi expedida.';
  end if;
  if not exists (
    select 1 from public.romaneio_pedidos where romaneio_id = p_romaneio_id
  ) then
    raise exception 'A carga precisa ter pelo menos um pedido.';
  end if;

  for v_pedido in
    select pedido_id from public.romaneio_pedidos where romaneio_id = p_romaneio_id
  loop
    select status into v_status_pedido from public.pedidos where id = v_pedido;
    if v_status_pedido <> 'em_producao_separacao' then
      raise exception 'Todos os pedidos da carga precisam estar em produção e separação.';
    end if;
  end loop;

  update public.romaneios
     set status = 'expedido',
         data_expedicao = now(),
         expedido_por = auth.uid()
   where id = p_romaneio_id;

  update public.pedidos
     set status = 'expedido_transporte'
   where id in (
     select pedido_id from public.romaneio_pedidos where romaneio_id = p_romaneio_id
   );

  return public.romaneio_json(p_romaneio_id);
end;
$$;

revoke all on function public.pedido_pronto_embarque_json(uuid) from public, anon, authenticated;
revoke all on function public.romaneio_json(uuid) from public, anon, authenticated;
revoke all on function public.listar_pedidos_prontos_embarque() from public;
revoke all on function public.listar_romaneios() from public;
revoke all on function public.obter_romaneio(uuid) from public;
revoke all on function public.criar_romaneio(text, text, text, date, text, uuid[]) from public;
revoke all on function public.atualizar_romaneio(uuid, text, text, text, date, text) from public;
revoke all on function public.expedir_romaneio(uuid) from public;
revoke all on function public.definir_numero_romaneio() from public;

grant execute on function public.listar_pedidos_prontos_embarque() to authenticated;
grant execute on function public.listar_romaneios() to authenticated;
grant execute on function public.obter_romaneio(uuid) to authenticated;
grant execute on function public.criar_romaneio(text, text, text, date, text, uuid[]) to authenticated;
grant execute on function public.atualizar_romaneio(uuid, text, text, text, date, text) to authenticated;
grant execute on function public.expedir_romaneio(uuid) to authenticated;
