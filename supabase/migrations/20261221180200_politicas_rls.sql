-- RLS ligada em todas as tabelas do schema público.
-- Sem política, ninguém lê. Isolamento: um cliente nunca vê dado de outro.

alter table public.clientes enable row level security;
alter table public.perfis enable row level security;
alter table public.convites enable row level security;
alter table public.categorias enable row level security;
alter table public.produtos enable row level security;
alter table public.carrinhos enable row level security;
alter table public.carrinho_itens enable row level security;
alter table public.pedidos enable row level security;
alter table public.pedido_itens enable row level security;
alter table public.pedido_eventos enable row level security;
alter table public.cargas enable row level security;
alter table public.romaneios enable row level security;
alter table public.romaneio_itens enable row level security;
alter table public.configuracoes enable row level security;
alter table public.auditoria enable row level security;

-- Privilégios: o papel authenticated passa pelo RLS. anon não lê tabela de negócio.
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to authenticated;

grant select, insert, update on public.clientes to authenticated;
grant select, insert, update on public.perfis to authenticated;
grant select, insert, update on public.convites to authenticated;
grant select, insert, update on public.categorias to authenticated;
grant select, insert, update on public.produtos to authenticated;
grant select, insert, update, delete on public.carrinhos to authenticated;
grant select, insert, update, delete on public.carrinho_itens to authenticated;
grant select, insert, update on public.pedidos to authenticated;
grant select, insert, update, delete on public.pedido_itens to authenticated;
grant select, insert on public.pedido_eventos to authenticated;
grant select, insert, update on public.cargas to authenticated;
grant select, insert, update on public.romaneios to authenticated;
grant select, insert, update, delete on public.romaneio_itens to authenticated;
grant select, update on public.configuracoes to authenticated;
grant select, insert on public.auditoria to authenticated;
grant select on public.catalogo_portal to authenticated;
grant usage, select on sequence public.pedido_numero_seq to authenticated;

-- View do portal: o dono da view lê produtos publicados.
-- Cliente autenticado só enxerga esta view, não a tabela interna de produtos.

-- ========== perfis ==========
-- Leitura do próprio perfil sem chamar função que relê perfis via RLS.
create policy perfis_ler_proprio
on public.perfis for select to authenticated
using (id = auth.uid());

create policy perfis_ler_interno
on public.perfis for select to authenticated
using (public.eh_interno());

create policy perfis_atualizar_proprio
on public.perfis for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy perfis_gerir_dono
on public.perfis for all to authenticated
using (public.tem_papel(array['dono']))
with check (public.tem_papel(array['dono']));

-- ========== clientes ==========
create policy clientes_ler_proprio
on public.clientes for select to authenticated
using (id = public.cliente_do_usuario());

create policy clientes_ler_interno
on public.clientes for select to authenticated
using (public.eh_interno());

create policy clientes_escrever_gestao
on public.clientes for insert to authenticated
with check (public.tem_papel(array['dono', 'equipe']));

create policy clientes_atualizar_gestao
on public.clientes for update to authenticated
using (public.tem_papel(array['dono', 'equipe']))
with check (public.tem_papel(array['dono', 'equipe']));

-- ========== convites ==========
create policy convites_gestao
on public.convites for all to authenticated
using (public.tem_papel(array['dono', 'equipe']))
with check (public.tem_papel(array['dono', 'equipe']));

-- ========== categorias ==========
create policy categorias_ler_interno
on public.categorias for select to authenticated
using (public.eh_interno());

create policy categorias_escrever_gestao
on public.categorias for all to authenticated
using (public.tem_papel(array['dono', 'equipe']))
with check (public.tem_papel(array['dono', 'equipe']));

-- ========== produtos ==========
-- Cliente não lê a tabela interna. O portal usa a view catalogo_portal.
create policy produtos_ler_interno
on public.produtos for select to authenticated
using (public.eh_interno());

create policy produtos_escrever_catalogo
on public.produtos for insert to authenticated
with check (public.tem_papel(array['dono', 'equipe']));

create policy produtos_atualizar_catalogo
on public.produtos for update to authenticated
using (public.tem_papel(array['dono', 'equipe']))
with check (public.tem_papel(array['dono', 'equipe']));

-- ========== carrinhos ==========
create policy carrinhos_proprio
on public.carrinhos for all to authenticated
using (
  public.eh_cliente()
  and perfil_id = auth.uid()
  and cliente_id = public.cliente_do_usuario()
)
with check (
  public.eh_cliente()
  and perfil_id = auth.uid()
  and cliente_id = public.cliente_do_usuario()
);

create policy carrinho_itens_proprio
on public.carrinho_itens for all to authenticated
using (
  exists (
    select 1
    from public.carrinhos c
    where c.id = carrinho_id
      and c.perfil_id = auth.uid()
      and c.cliente_id = public.cliente_do_usuario()
  )
)
with check (
  exists (
    select 1
    from public.carrinhos c
    where c.id = carrinho_id
      and c.perfil_id = auth.uid()
      and c.cliente_id = public.cliente_do_usuario()
  )
  and exists (
    select 1
    from public.catalogo_portal cat
    where cat.id = produto_id
  )
);

-- ========== pedidos ==========
create policy pedidos_cliente_ler
on public.pedidos for select to authenticated
using (cliente_id = public.cliente_do_usuario());

create policy pedidos_interno_ler
on public.pedidos for select to authenticated
using (
  public.tem_papel(array['dono', 'financeiro', 'equipe'])
  or (
    public.tem_papel(array['producao'])
    and status in (
      'aprovado',
      'aguardando_liberacao_financeira',
      'expedido_producao',
      'em_producao_separacao',
      'expedido_transporte'
    )
  )
);

create policy pedidos_cliente_inserir
on public.pedidos for insert to authenticated
with check (
  public.eh_cliente()
  and cliente_id = public.cliente_do_usuario()
  and criado_por = auth.uid()
  and canal = 'portal'
  and status in ('rascunho', 'enviado')
);

create policy pedidos_cliente_atualizar
on public.pedidos for update to authenticated
using (
  public.eh_cliente()
  and cliente_id = public.cliente_do_usuario()
  and status in ('rascunho', 'enviado', 'ajuste_solicitado')
)
with check (
  public.eh_cliente()
  and cliente_id = public.cliente_do_usuario()
  and status in ('rascunho', 'enviado', 'ajuste_solicitado', 'cancelado')
);

create policy pedidos_dono_atualizar
on public.pedidos for update to authenticated
using (public.tem_papel(array['dono']))
with check (public.tem_papel(array['dono']));

create policy pedidos_financeiro_atualizar
on public.pedidos for update to authenticated
using (public.tem_papel(array['financeiro']))
with check (public.tem_papel(array['financeiro']));

create policy pedidos_producao_atualizar
on public.pedidos for update to authenticated
using (
  public.tem_papel(array['producao'])
  and status in ('expedido_producao', 'em_producao_separacao')
)
with check (
  public.tem_papel(array['producao'])
  and status in ('em_producao_separacao', 'expedido_transporte')
);

create policy pedidos_equipe_atualizar_validacao
on public.pedidos for update to authenticated
using (
  public.tem_papel(array['equipe'])
  and status = 'enviado'
)
with check (
  public.tem_papel(array['equipe'])
  and status = 'em_validacao'
);

-- ========== pedido_itens ==========
create policy pedido_itens_cliente_ler
on public.pedido_itens for select to authenticated
using (public.pedido_da_empresa(pedido_id));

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
          'aguardando_liberacao_financeira',
          'expedido_producao',
          'em_producao_separacao',
          'expedido_transporte'
        )
    )
  )
);

create policy pedido_itens_cliente_escrever
on public.pedido_itens for all to authenticated
using (
  exists (
    select 1 from public.pedidos p
    where p.id = pedido_id
      and p.cliente_id = public.cliente_do_usuario()
      and p.status in ('rascunho', 'ajuste_solicitado')
  )
)
with check (
  exists (
    select 1 from public.pedidos p
    where p.id = pedido_id
      and p.cliente_id = public.cliente_do_usuario()
      and p.status in ('rascunho', 'ajuste_solicitado')
  )
);

create policy pedido_itens_dono_escrever
on public.pedido_itens for all to authenticated
using (public.tem_papel(array['dono']))
with check (public.tem_papel(array['dono']));

-- ========== pedido_eventos ==========
create policy pedido_eventos_cliente_ler
on public.pedido_eventos for select to authenticated
using (
  visivel_cliente = true
  and public.pedido_da_empresa(pedido_id)
);

create policy pedido_eventos_interno_ler
on public.pedido_eventos for select to authenticated
using (public.eh_interno());

create policy pedido_eventos_inserir
on public.pedido_eventos for insert to authenticated
with check (
  public.eh_interno()
  or public.pedido_da_empresa(pedido_id)
);

-- ========== cargas e romaneios (área interna) ==========
create policy cargas_interno
on public.cargas for all to authenticated
using (public.tem_papel(array['dono', 'financeiro', 'producao', 'equipe']))
with check (public.tem_papel(array['dono', 'producao', 'equipe']));

create policy romaneios_interno
on public.romaneios for all to authenticated
using (public.tem_papel(array['dono', 'financeiro', 'producao', 'equipe']))
with check (public.tem_papel(array['dono', 'producao']));

create policy romaneio_itens_interno
on public.romaneio_itens for all to authenticated
using (public.tem_papel(array['dono', 'financeiro', 'producao', 'equipe']))
with check (public.tem_papel(array['dono', 'producao']));

-- ========== configuracoes e auditoria ==========
create policy configuracoes_ler_interno
on public.configuracoes for select to authenticated
using (public.eh_interno());

create policy configuracoes_atualizar_dono
on public.configuracoes for update to authenticated
using (public.tem_papel(array['dono']))
with check (public.tem_papel(array['dono']));

create policy auditoria_ler_interno
on public.auditoria for select to authenticated
using (public.tem_papel(array['dono', 'equipe']));

create policy auditoria_inserir_interno
on public.auditoria for insert to authenticated
with check (public.eh_interno());
