import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const raiz = path.resolve(__dirname, "..");
const pastaMigracoes = path.join(raiz, "supabase/migrations");

function lerMigracoes(): string {
  return readdirSync(pastaMigracoes)
    .filter((arquivo) => arquivo.endsWith(".sql"))
    .sort()
    .map((arquivo) => readFileSync(path.join(pastaMigracoes, arquivo), "utf8"))
    .join("\n");
}

const sql = lerMigracoes();
const seed = readFileSync(path.join(raiz, "supabase/seed.sql"), "utf8");

const tabelas = [
  "perfis",
  "clientes",
  "convites",
  "produtos",
  "pedidos",
  "pedido_itens",
  "pedido_eventos",
  "romaneios",
  "romaneio_pedidos",
  "precos_cliente",
  "titulos_receber",
];

describe("migrações: estrutura do banco", () => {
  it("cria as tabelas do fluxo aprovado", () => {
    for (const tabela of tabelas) {
      expect(sql).toContain(`create table public.${tabela}`);
    }
  });

  it("cobre todos os status do pedido", () => {
    const status = [
      "rascunho",
      "enviado",
      "em_validacao",
      "ajuste_solicitado",
      "aprovado",
      "recusado",
      "aguardando_liberacao_financeira",
      "expedido_producao",
      "em_producao_separacao",
      "expedido_transporte",
      "cancelado",
    ];

    for (const item of status) {
      expect(sql).toContain(`'${item}'`);
    }
  });

  it("não inclui estoque, WhatsApp nem canal secundário", () => {
    const texto = `${sql}\n${seed}`.toLowerCase();
    expect(texto).not.toContain("whatsapp");
    expect(sql.toLowerCase()).not.toContain("create table public.pedido_entrada");
    expect(sql.toLowerCase()).not.toContain("create table public.apelido");
    expect(texto).not.toContain("sinonimo");
    expect(sql.toLowerCase()).not.toMatch(/preco_(venda|custo|tabela)/);
    expect(sql.toLowerCase()).not.toMatch(/^\s*estoque\s+/m);
  });

  it("adiciona preço de balcão, preço negociado e snapshot financeiro", () => {
    expect(sql).toContain("preco_balcao numeric(12,2)");
    expect(sql).toContain("create table public.precos_cliente");
    expect(sql).toContain("preco_negociado numeric(12,2)");
    expect(sql).toContain("unique (cliente_id, produto_id)");
    expect(sql).toContain("preco_unitario_aplicado numeric(12,2)");
    expect(sql).toContain("origem_preco text");
    expect(sql).toContain("valor_total numeric(12,2)");
    expect(sql).toContain("catalogo_do_cliente");
    expect(sql).toContain("enviar_pedido_portal");
    expect(sql).toContain("aprovar_pedido_painel");
    expect(sql).toContain("marcar_lancado_erp_painel");
    expect(sql).toContain("observacao_interna");
    expect(sql).toContain("volumes_preparados");
    expect(sql).toContain("quantidade_separada");
    expect(sql).toContain("create or replace view public.pedido_portal");
    expect(sql).toContain("create or replace view public.pedido_item_portal");
    expect(sql).toContain("expedir_pedido_producao");
    expect(sql).toContain("salvar_separacao_producao");
    expect(sql).toContain("revoke select (volumes_preparados)");
    expect(sql).toContain("revoke select (separado, quantidade_separada)");
    expect(sql).toContain("create table public.romaneio_pedidos");
    expect(sql).toContain("criar_romaneio");
    expect(sql).toContain("expedir_romaneio");
    expect(sql).toContain("romaneios_ler_interno");
    expect(sql).toContain("limite_credito numeric(12,2)");
    expect(sql).toContain("condicao_pagamento_padrao text");
    expect(sql).toContain("situacao_financeira text not null default 'regular'");
    expect(sql).toContain("create table public.titulos_receber");
    expect(sql).toContain("revoke select (limite_credito, condicao_pagamento_padrao, situacao_financeira)");
    expect(sql).toContain("create or replace view public.clientes_financeiro");
    expect(sql).toContain("create or replace view public.clientes_portal");
    expect(sql).toContain("create or replace view public.clientes_operacional");
  });

  it("prepara lançamento manual no ERP e liberação financeira opcional", () => {
    expect(sql).toContain("erp_lancado");
    expect(sql).toContain("erp_referencia");
    expect(sql).toContain("liberacao_financeira");
    expect(sql).toContain("liberacao_financeira_obrigatoria");
  });
});

describe("migrações: RLS e isolamento", () => {
  it("liga RLS em todas as tabelas de negócio", () => {
    for (const tabela of tabelas) {
      expect(sql).toContain(
        `alter table public.${tabela} enable row level security`,
      );
    }
  });

  it("define funções auxiliares sem depender de recursão de política", () => {
    expect(sql).toContain("create or replace function public.papel_atual()");
    expect(sql).toContain("create or replace function public.cliente_do_usuario()");
    expect(sql).toContain("security definer");
    expect(sql).toContain("set search_path = public");
  });

  it("isola pedido e cliente pela empresa do usuário", () => {
    expect(sql).toContain("cliente_id = public.cliente_do_usuario()");
    expect(sql).toContain("public.pedido_da_empresa(pedido_id)");
    expect(sql).toContain("create view public.catalogo_portal");
  });

  it("restringe aprovação ao dono e produção ao papel correspondente", () => {
    expect(sql).toContain("pedidos_dono_atualizar");
    expect(sql).toContain("pedidos_producao_atualizar");
    expect(sql).toContain("produtos_ler_interno");
    expect(sql).toContain("convites_gestao");
  });

  it("isola preço negociado pela empresa do cliente", () => {
    expect(sql).toContain("alter table public.precos_cliente enable row level security");
    expect(sql).toContain("precos_cliente_ler_proprio");
    expect(sql).toContain("cliente_id = public.cliente_do_usuario()");
    expect(sql).toContain("precos_cliente_gestao");
    expect(sql).toContain("tem_papel(array['dono', 'financeiro', 'equipe'])");
  });

  it("restringe títulos e campos financeiros a dono e financeiro", () => {
    expect(sql).toContain("alter table public.titulos_receber enable row level security");
    expect(sql).toContain("titulos_receber_ler_financeiro");
    expect(sql).toContain("titulos_receber_inserir_financeiro");
    expect(sql).toContain("titulos_receber_atualizar_financeiro");
    expect(sql).toContain("tem_papel(array['dono', 'financeiro'])");
    expect(sql).toContain("atualizar_financeiro_cliente");
    expect(sql).toContain("liberar_pedido_financeiro");
    expect(sql).toContain("gerar_parcelas_pedido");
    expect(sql).toContain("baixar_titulo_receber");
  });
});

describe("seed fictício", () => {
  it("traz dois clientes de teste e produtos de exemplo", () => {
    expect(seed).toContain("Cliente Fictício Alfa Ltda");
    expect(seed).toContain("Cliente Fictício Beta ME");
    expect(seed).toContain("TESTE-324");
    expect(seed).toContain("preco_balcao");
    expect(seed).toContain("169.90");
    expect(seed).toContain("179.90");
    expect(seed.toLowerCase()).not.toMatch(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/);
  });
});
