-- Funções auxiliares de checagem de papel.
-- SECURITY DEFINER + search_path fixo: leem `perfis` sem passar de novo pelo RLS,
-- o que evita recursão infinita nas políticas.

create or replace function public.papel_atual()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select p.papel
  from public.perfis p
  where p.id = auth.uid()
    and p.ativo = true
  limit 1;
$$;

comment on function public.papel_atual() is
  'Devolve o papel do usuário logado, se o perfil estiver ativo.';

create or replace function public.eh_interno()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.papel_atual() in ('dono', 'financeiro', 'producao', 'equipe'), false);
$$;

comment on function public.eh_interno() is
  'Verdadeiro quando o usuário logado é da equipe interna.';

create or replace function public.eh_cliente()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.papel_atual() = 'cliente', false);
$$;

create or replace function public.tem_papel(papeis text[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(public.papel_atual() = any (papeis), false);
$$;

comment on function public.tem_papel(text[]) is
  'Verdadeiro se o papel atual estiver na lista informada.';

create or replace function public.cliente_do_usuario()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select p.cliente_id
  from public.perfis p
  join public.clientes c on c.id = p.cliente_id
  where p.id = auth.uid()
    and p.ativo = true
    and p.papel = 'cliente'
    and c.ativo = true
    and c.status_acesso = 'ativo'
  limit 1;
$$;

comment on function public.cliente_do_usuario() is
  'Devolve o cliente_id da empresa do usuário do portal, se o acesso estiver ativo.';

create or replace function public.pedido_da_empresa(p_pedido_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.pedidos ped
    where ped.id = p_pedido_id
      and ped.cliente_id = public.cliente_do_usuario()
  );
$$;

comment on function public.pedido_da_empresa(uuid) is
  'Verdadeiro se o pedido pertence à empresa do cliente logado.';

revoke all on function public.papel_atual() from public;
revoke all on function public.eh_interno() from public;
revoke all on function public.eh_cliente() from public;
revoke all on function public.tem_papel(text[]) from public;
revoke all on function public.cliente_do_usuario() from public;
revoke all on function public.pedido_da_empresa(uuid) from public;

grant execute on function public.papel_atual() to authenticated;
grant execute on function public.eh_interno() to authenticated;
grant execute on function public.eh_cliente() to authenticated;
grant execute on function public.tem_papel(text[]) to authenticated;
grant execute on function public.cliente_do_usuario() to authenticated;
grant execute on function public.pedido_da_empresa(uuid) to authenticated;
