import { beforeEach, describe, expect, it } from "vitest";
import { carregarCatalogoDemo } from "@/lib/demo/catalogo";
import { CLIENTE_ALFA_ID, CLIENTE_BETA_ID } from "@/lib/demo/ids";
import {
  atualizarItemCarrinhoDemo,
  enviarPedidoDemo,
  listarCatalogoDemo,
  listarPedidosDemo,
  obterCarrinhoDemo,
  obterPedidoDemo,
  reiniciarLojaDemo,
  repetirPedidoDemo,
} from "@/lib/demo/loja";
import { quantidadeEhMultiplo } from "@/lib/validacoes/quantidade";

describe("portal demo: preço, isolamento, múltiplo e idempotência", () => {
  beforeEach(() => {
    reiniciarLojaDemo();
  });

  it("Alfa e Beta veem preços negociados diferentes no mesmo produto", () => {
    const catalogoAlfa = listarCatalogoDemo({
      clienteId: CLIENTE_ALFA_ID,
      busca: "324",
    });
    const catalogoBeta = listarCatalogoDemo({
      clienteId: CLIENTE_BETA_ID,
      busca: "324",
    });
    const alfa = catalogoAlfa.find((item) => item.referencia === "324");
    const beta = catalogoBeta.find((item) => item.referencia === "324");

    expect(alfa?.origemPreco).toBe("negociado");
    expect(beta?.origemPreco).toBe("negociado");
    expect(alfa?.precoAplicado).toBe(169.9);
    expect(beta?.precoAplicado).toBe(179.9);
    expect(alfa).not.toHaveProperty("estoque");
  });

  it("não vaza preço negociado de um cliente no catálogo do outro", () => {
    const varalAlfa = listarCatalogoDemo({
      clienteId: CLIENTE_ALFA_ID,
      busca: "342",
    }).find((item) => item.referencia === "342");
    const varalBeta = listarCatalogoDemo({
      clienteId: CLIENTE_BETA_ID,
      busca: "342",
    }).find((item) => item.referencia === "342");

    expect(varalAlfa?.precoAplicado).toBe(42.5);
    expect(varalAlfa?.origemPreco).toBe("negociado");
    expect(varalBeta?.origemPreco).toBe("balcao");
    expect(varalBeta?.precoAplicado).toBe(49.9);
  });

  it("respeita múltiplo mínimo", () => {
    const produto = carregarCatalogoDemo().find((item) => item.referencia === "343");
    expect(produto?.multiploMinimo).toBe(5);
    expect(quantidadeEhMultiplo(7, 5)).toBe(false);
    expect(() =>
      atualizarItemCarrinhoDemo({
        clienteId: CLIENTE_ALFA_ID,
        produtoId: produto!.id,
        quantidade: 7,
      }),
    ).toThrow(/múltiplo/);
    const carrinho = atualizarItemCarrinhoDemo({
      clienteId: CLIENTE_ALFA_ID,
      produtoId: produto!.id,
      quantidade: 10,
    });
    expect(carrinho.itens[0]?.quantidade).toBe(10);
  });

  it("grava snapshot de preço e total no envio", () => {
    const produto = listarCatalogoDemo({
      clienteId: CLIENTE_ALFA_ID,
      busca: "324",
    }).find((item) => item.referencia === "324")!;

    atualizarItemCarrinhoDemo({
      clienteId: CLIENTE_ALFA_ID,
      produtoId: produto.id,
      quantidade: 2,
    });
    const pedido = enviarPedidoDemo({
      clienteId: CLIENTE_ALFA_ID,
      chaveIdempotencia: "chave-alfa-001",
    });

    expect(pedido.itens[0]?.precoUnitarioAplicado).toBe(169.9);
    expect(pedido.itens[0]?.origemPreco).toBe("negociado");
    expect(pedido.itens[0]?.subtotal).toBe(339.8);
    expect(pedido.valorTotal).toBe(339.8);
    expect(obterCarrinhoDemo(CLIENTE_ALFA_ID).itens).toHaveLength(0);
  });

  it("envio com a mesma chave não duplica o pedido", () => {
    const produto = listarCatalogoDemo({
      clienteId: CLIENTE_ALFA_ID,
      busca: "324",
    }).find((item) => item.referencia === "324")!;
    atualizarItemCarrinhoDemo({
      clienteId: CLIENTE_ALFA_ID,
      produtoId: produto.id,
      quantidade: 1,
    });

    const primeiro = enviarPedidoDemo({
      clienteId: CLIENTE_ALFA_ID,
      chaveIdempotencia: "chave-idempotente-99",
    });
    const segundo = enviarPedidoDemo({
      clienteId: CLIENTE_ALFA_ID,
      chaveIdempotencia: "chave-idempotente-99",
    });

    expect(segundo.id).toBe(primeiro.id);
    expect(listarPedidosDemo(CLIENTE_ALFA_ID)).toHaveLength(1);
  });

  it("Cliente Beta não vê pedido nem detalhe do Cliente Alfa", () => {
    const produto = listarCatalogoDemo({
      clienteId: CLIENTE_ALFA_ID,
      busca: "324",
    }).find((item) => item.referencia === "324")!;
    atualizarItemCarrinhoDemo({
      clienteId: CLIENTE_ALFA_ID,
      produtoId: produto.id,
      quantidade: 1,
    });
    const pedido = enviarPedidoDemo({
      clienteId: CLIENTE_ALFA_ID,
      chaveIdempotencia: "chave-isolamento-1",
    });

    expect(listarPedidosDemo(CLIENTE_BETA_ID)).toHaveLength(0);
    expect(obterPedidoDemo(CLIENTE_BETA_ID, pedido.id)).toBeNull();
    expect(listarPedidosDemo(CLIENTE_ALFA_ID)).toHaveLength(1);
  });

  it("repetir pedido recria o carrinho com preço vigente", () => {
    const produto = listarCatalogoDemo({
      clienteId: CLIENTE_BETA_ID,
      busca: "324",
    }).find((item) => item.referencia === "324")!;
    atualizarItemCarrinhoDemo({
      clienteId: CLIENTE_BETA_ID,
      produtoId: produto.id,
      quantidade: 3,
    });
    const pedido = enviarPedidoDemo({
      clienteId: CLIENTE_BETA_ID,
      chaveIdempotencia: "chave-repetir-1",
    });

    const repetido = repetirPedidoDemo({
      clienteId: CLIENTE_BETA_ID,
      pedidoId: pedido.id,
      modo: "substituir",
    });

    expect(repetido.carrinho.itens[0]?.quantidade).toBe(3);
    expect(repetido.carrinho.itens[0]?.precoUnitario).toBe(179.9);
    expect(listarPedidosDemo(CLIENTE_BETA_ID)).toHaveLength(1);
  });
});
