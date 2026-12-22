import type { PedidoRomaneio, ResumoProdutoRomaneio } from "@/lib/romaneio/tipos";

export function somarVolumes(pedidos: Array<{ volumesPreparados: number | null }>): number {
  return pedidos.reduce((total, pedido) => total + (pedido.volumesPreparados ?? 0), 0);
}

export function montarResumoProdutos(pedidos: PedidoRomaneio[]): ResumoProdutoRomaneio[] {
  const mapa = new Map<string, ResumoProdutoRomaneio>();

  for (const pedido of pedidos) {
    for (const item of pedido.itens) {
      const atual = mapa.get(item.produtoId);
      const quantidade = item.quantidadeSeparada ?? 0;
      if (atual) {
        atual.quantidadeSeparada += quantidade;
      } else {
        mapa.set(item.produtoId, {
          produtoId: item.produtoId,
          referencia: item.referencia,
          nomeComercial: item.nomeComercial,
          unidade: item.unidade,
          quantidadeSeparada: quantidade,
        });
      }
    }
  }

  return [...mapa.values()].sort((a, b) => a.referencia.localeCompare(b.referencia));
}

export function pedidoProntoParaEmbarque(pedido: {
  status: string;
  volumesPreparados: number | null;
}): boolean {
  return pedido.status === "em_producao_separacao" && pedido.volumesPreparados != null;
}
