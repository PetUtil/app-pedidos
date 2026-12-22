export const STATUS_ROMANEIO = ["montando", "expedido"] as const;

export type StatusRomaneio = (typeof STATUS_ROMANEIO)[number];

export type ItemRomaneio = {
  produtoId: string;
  referencia: string;
  nomeComercial: string;
  unidade: string;
  quantidade: number;
  quantidadeSeparada: number | null;
};

export type PedidoRomaneio = {
  id: string;
  numero: string;
  clienteId: string;
  clienteNome: string;
  status: string;
  volumesPreparados: number | null;
  itens: ItemRomaneio[];
};

export type ResumoProdutoRomaneio = {
  produtoId: string;
  referencia: string;
  nomeComercial: string;
  unidade: string;
  quantidadeSeparada: number;
};

export type Romaneio = {
  id: string;
  numero: string;
  nomeCarga: string;
  motorista: string | null;
  placa: string | null;
  dataPrevista: string | null;
  dataExpedicao: string | null;
  observacao: string | null;
  status: StatusRomaneio;
  criadoEm: string;
  totalVolumes: number;
  quantidadePedidos: number;
  pedidos: PedidoRomaneio[];
  resumoProdutos: ResumoProdutoRomaneio[];
};

export type DadosCarga = {
  nomeCarga: string;
  motorista?: string;
  placa?: string;
  dataPrevista?: string;
  observacao?: string;
};

export type CriacaoRomaneio = DadosCarga & {
  pedidoIds: string[];
};
