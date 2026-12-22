import { describe, expect, it } from "vitest";
import {
  conviteAtivacaoSchema,
  pedidoEnvioSchema,
  pedidoRecusaSchema,
  produtoPortalSchema,
  produtoPublicacaoSchema,
  quantidadeSchema,
  romaneioCriacaoSchema,
} from "@/lib/validacoes";
import { quantidadeEhMultiplo } from "@/lib/validacoes/quantidade";

describe("validação de quantidade", () => {
  it("aceita inteiro maior que zero", () => {
    expect(quantidadeSchema.parse(10)).toBe(10);
  });

  it("recusa zero, negativo e fração", () => {
    expect(quantidadeSchema.safeParse(0).success).toBe(false);
    expect(quantidadeSchema.safeParse(-2).success).toBe(false);
    expect(quantidadeSchema.safeParse(1.5).success).toBe(false);
  });

  it("respeita múltiplo mínimo", () => {
    expect(quantidadeEhMultiplo(10, 5)).toBe(true);
    expect(quantidadeEhMultiplo(7, 5)).toBe(false);
  });
});

describe("validação de envio de pedido", () => {
  const item = {
    produtoId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb001",
    quantidade: 10,
  };

  it("aceita envio com chave de idempotência e itens", () => {
    const resultado = pedidoEnvioSchema.parse({
      chaveIdempotencia: "envio-teste-001",
      itens: [item],
    });
    expect(resultado.itens).toHaveLength(1);
  });

  it("recusa pedido sem itens ou sem chave", () => {
    expect(
      pedidoEnvioSchema.safeParse({
        chaveIdempotencia: "envio-teste-001",
        itens: [],
      }).success,
    ).toBe(false);

    expect(
      pedidoEnvioSchema.safeParse({
        chaveIdempotencia: "abc",
        itens: [item],
      }).success,
    ).toBe(false);
  });
});

describe("validação de recusa, convite, produto e romaneio", () => {
  it("exige motivo na recusa", () => {
    expect(
      pedidoRecusaSchema.safeParse({
        pedidoId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb001",
        motivo: "",
      }).success,
    ).toBe(false);
  });

  it("exige aceite de termos e senha mínima no convite", () => {
    expect(
      conviteAtivacaoSchema.safeParse({
        token: "token-de-teste-longo",
        senha: "12345678",
        aceitouTermos: true,
        termosVersao: "1",
      }).success,
    ).toBe(true);

    expect(
      conviteAtivacaoSchema.safeParse({
        token: "token-de-teste-longo",
        senha: "123",
        aceitouTermos: true,
        termosVersao: "1",
      }).success,
    ).toBe(false);
  });

  it("impede publicar produto sem nome comercial", () => {
    expect(
      produtoPublicacaoSchema.safeParse({
        referencia: "TESTE-1",
        descricaoErp: "PRODUTO TESTE",
        unidade: "UNIDADE",
        vendavel: true,
        publicado: true,
        statusSaneamento: "saneado",
      }).success,
    ).toBe(false);
  });

  it("schema do portal inclui preço do cliente e não inclui estoque", () => {
    const produto = produtoPortalSchema.parse({
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb001",
      referencia: "TESTE-324",
      nomeComercial: "Portão expansivo médio branco",
      descricaoCliente: null,
      categoria: "Portões",
      cor: "branco",
      unidade: "UNIDADE",
      multiploMinimo: 1,
      fotoPath: null,
      precoAplicado: 169.9,
      origemPreco: "negociado",
      precoBalcao: 189.9,
    });

    expect(produto.precoAplicado).toBe(169.9);
    expect(produto).not.toHaveProperty("estoque");
    expect(produto).not.toHaveProperty("precoCusto");
  });

  it("romaneio exige nome da carga e pelo menos um pedido", () => {
    expect(
      romaneioCriacaoSchema.safeParse({
        nomeCarga: "",
        pedidoIds: [],
      }).success,
    ).toBe(false);

    expect(
      romaneioCriacaoSchema.safeParse({
        nomeCarga: "Carga fictícia Sul",
        motorista: "Motorista Teste",
        placa: "TST1A23",
        pedidoIds: ["bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb001"],
      }).success,
    ).toBe(true);
  });
});
