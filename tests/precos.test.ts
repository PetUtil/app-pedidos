import { describe, expect, it } from "vitest";
import {
  calcularSubtotal,
  calcularTotal,
  filtrarPrecosDoCliente,
  resolverPreco,
  resolverPrecoDoCliente,
} from "@/lib/precos/resolver";

const alfa = "11111111-1111-4111-8111-111111111111";
const beta = "22222222-2222-4222-8222-222222222222";
const produto = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbb001";

describe("preço negociado versus preço de balcão", () => {
  it("usa o preço de balcão quando não há negociado", () => {
    const preco = resolverPreco({ precoBalcao: 189.9 });
    expect(preco.origemPreco).toBe("balcao");
    expect(preco.precoAplicado).toBe(189.9);
  });

  it("preço negociado ativo prevalece sobre o de balcão", () => {
    const preco = resolverPreco({
      precoBalcao: 189.9,
      precoNegociado: 169.9,
      negociadoAtivo: true,
    });
    expect(preco.origemPreco).toBe("negociado");
    expect(preco.precoAplicado).toBe(169.9);
  });

  it("preço negociado inativo volta ao balcão", () => {
    const preco = resolverPreco({
      precoBalcao: 189.9,
      precoNegociado: 169.9,
      negociadoAtivo: false,
    });
    expect(preco.origemPreco).toBe("balcao");
    expect(preco.precoAplicado).toBe(189.9);
  });

  it("cada cliente recebe só o próprio negociado", () => {
    const tabela = [
      {
        clienteId: alfa,
        produtoId: produto,
        precoNegociado: 169.9,
        ativo: true,
      },
      {
        clienteId: beta,
        produtoId: produto,
        precoNegociado: 179.9,
        ativo: true,
      },
    ];

    const precoAlfa = resolverPrecoDoCliente({
      clienteId: alfa,
      produtoId: produto,
      precoBalcao: 189.9,
      precosNegociados: tabela,
    });
    const precoBeta = resolverPrecoDoCliente({
      clienteId: beta,
      produtoId: produto,
      precoBalcao: 189.9,
      precosNegociados: tabela,
    });

    expect(precoAlfa.precoAplicado).toBe(169.9);
    expect(precoBeta.precoAplicado).toBe(179.9);
    expect(filtrarPrecosDoCliente(tabela, alfa)).toHaveLength(1);
    expect(filtrarPrecosDoCliente(tabela, alfa)[0]?.precoNegociado).toBe(169.9);
  });

  it("calcula subtotal e total do pedido", () => {
    expect(calcularSubtotal(169.9, 2)).toBe(339.8);
    expect(calcularTotal([{ subtotal: 339.8 }, { subtotal: 42.5 }])).toBe(382.3);
  });
});
