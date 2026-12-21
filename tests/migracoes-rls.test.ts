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
  "cargas",
  "romaneios",
  "romaneio_itens",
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

  it("não inclui preço, estoque, WhatsApp nem canal secundário", () => {
    const texto = `${sql}\n${seed}`.toLowerCase();
    expect(texto).not.toContain("whatsapp");
    expect(sql.toLowerCase()).not.toContain("create table public.pedido_entrada");
    expect(sql.toLowerCase()).not.toContain("create table public.apelido");
    expect(texto).not.toContain("sinonimo");
    expect(sql.toLowerCase()).not.toMatch(/preco_(venda|custo|tabela)/);
    expect(sql.toLowerCase()).not.toMatch(/^\s*estoque\s+/m);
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
});

describe("seed fictício", () => {
  it("traz dois clientes de teste e produtos de exemplo", () => {
    expect(seed).toContain("Cliente Fictício Alfa Ltda");
    expect(seed).toContain("Cliente Fictício Beta ME");
    expect(seed).toContain("TESTE-324");
    expect(seed.toLowerCase()).not.toMatch(/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/);
  });
});
