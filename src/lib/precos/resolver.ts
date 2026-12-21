import { arredondarMoeda } from "@/lib/moeda";

export type OrigemPreco = "negociado" | "balcao";

export type PrecoResolvido = {
  precoAplicado: number;
  origemPreco: OrigemPreco;
  precoBalcao: number | null;
};

export type PrecoNegociado = {
  clienteId: string;
  produtoId: string;
  precoNegociado: number;
  ativo: boolean;
};

/**
 * Preço negociado ativo do cliente prevalece sobre o preço de balcão.
 * Nunca consulta preço de outro cliente: a lista já deve vir filtrada.
 */
export function resolverPreco(params: {
  precoBalcao: number | null | undefined;
  precoNegociado?: number | null;
  negociadoAtivo?: boolean;
}): PrecoResolvido {
  const balcao =
    params.precoBalcao == null ? null : arredondarMoeda(params.precoBalcao);

  if (
    params.negociadoAtivo !== false &&
    params.precoNegociado != null &&
    Number.isFinite(params.precoNegociado)
  ) {
    return {
      precoAplicado: arredondarMoeda(params.precoNegociado),
      origemPreco: "negociado",
      precoBalcao: balcao,
    };
  }

  if (balcao == null) {
    throw new Error("Produto sem preço de balcão cadastrado.");
  }

  return {
    precoAplicado: balcao,
    origemPreco: "balcao",
    precoBalcao: balcao,
  };
}

export function resolverPrecoDoCliente(params: {
  clienteId: string;
  produtoId: string;
  precoBalcao: number | null | undefined;
  precosNegociados: readonly PrecoNegociado[];
}): PrecoResolvido {
  const negociado = params.precosNegociados.find(
    (item) =>
      item.clienteId === params.clienteId &&
      item.produtoId === params.produtoId &&
      item.ativo,
  );

  return resolverPreco({
    precoBalcao: params.precoBalcao,
    precoNegociado: negociado?.precoNegociado,
    negociadoAtivo: negociado?.ativo,
  });
}

export function calcularSubtotal(precoUnitario: number, quantidade: number): number {
  return arredondarMoeda(precoUnitario * quantidade);
}

export function calcularTotal(
  itens: ReadonlyArray<{ subtotal: number }>,
): number {
  return arredondarMoeda(itens.reduce((soma, item) => soma + item.subtotal, 0));
}

/** Garante que a lista de preços negociados pertence só ao cliente informado. */
export function filtrarPrecosDoCliente(
  precos: readonly PrecoNegociado[],
  clienteId: string,
): PrecoNegociado[] {
  return precos.filter((item) => item.clienteId === clienteId);
}
