import type { StatusPedido } from "@/lib/pedidos/status";

export type ItemProducao = {
  produtoId: string;
  referencia: string;
  nomeComercial: string;
  unidade: string;
  quantidade: number;
  observacao: string | null;
  separado: boolean;
  quantidadeSeparada: number | null;
};

/** Visão do chão de fábrica: sem preço e sem edição financeira. */
export type PedidoProducao = {
  id: string;
  numero: string;
  clienteNome: string;
  status: StatusPedido;
  prioridadeEntrega: string | null;
  aprovadoEm: string | null;
  enviadoEm: string;
  observacaoGeral: string | null;
  observacaoInterna: string | null;
  volumesPreparados: number | null;
  quantidadeLinhas: number;
  itens: ItemProducao[];
};

export type SeparacaoItem = {
  produtoId: string;
  separado: boolean;
  quantidadeSeparada: number;
};

export type SeparacaoPedido = {
  volumes: number;
  itens: SeparacaoItem[];
};
