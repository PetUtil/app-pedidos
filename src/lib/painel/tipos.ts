import type { PapelInterno } from "@/lib/papeis";
import type { StatusPedido } from "@/lib/pedidos/status";
import type { OrigemPreco } from "@/lib/precos/resolver";
import type { StatusSaneamento } from "@/lib/demo/catalogo";

export type SessaoPainel = {
  modo: "demo" | "supabase";
  perfilId: string;
  nome: string;
  email: string;
  papel: PapelInterno;
};

export type EventoPedidoPainel = {
  id: string;
  tipo: string;
  deStatus: string | null;
  paraStatus: string | null;
  motivo: string | null;
  criadoEm: string;
  autorNome: string;
  autorPapel: string;
  visivelCliente: boolean;
};

export type ItemPedidoPainel = {
  produtoId: string;
  referencia: string;
  descricaoErp: string;
  nomeComercial: string;
  unidade: string;
  quantidade: number;
  observacao: string | null;
  precoUnitarioAplicado: number;
  origemPreco: OrigemPreco;
  subtotal: number;
};

export type PedidoFilaPainel = {
  id: string;
  numero: string;
  clienteId: string;
  clienteNome: string;
  clienteCodigoErp: string | null;
  status: StatusPedido;
  enviadoEm: string;
  quantidadeLinhas: number;
  quantidadeItens: number;
  valorTotal: number;
  prioridadeEntrega: string | null;
  erpLancado: boolean;
};

export type PedidoPainel = PedidoFilaPainel & {
  observacaoGeral: string | null;
  motivoAjuste: string | null;
  motivoRecusa: string | null;
  observacaoInterna: string | null;
  aprovadoPor: string | null;
  aprovadoEm: string | null;
  liberacaoFinanceira: string;
  erpReferencia: string | null;
  erpLancadoPor: string | null;
  erpLancadoEm: string | null;
  itens: ItemPedidoPainel[];
  eventos: EventoPedidoPainel[];
};

export type ProdutoPainel = {
  id: string;
  referencia: string;
  descricaoErp: string;
  nomeComercial: string;
  categoria: string;
  unidade: string;
  multiploMinimo: number;
  precoBalcao: number;
  publicado: boolean;
  vendavel: boolean;
  statusSaneamento: StatusSaneamento;
};

export type ClientePainel = {
  id: string;
  nome: string;
  codigoErp: string | null;
  email: string | null;
  statusAcesso: string;
  limiteCredito?: number | null;
  condicaoPagamentoPadrao?: string | null;
  situacaoFinanceira?: "regular" | "atencao" | "bloqueado";
};

export type PrecoClientePainel = {
  produtoId: string;
  referencia: string;
  nomeComercial: string;
  precoBalcao: number;
  precoNegociado: number | null;
  ativo: boolean;
};

export type ConvitePainel = {
  token: string;
  link: string;
  email: string;
  expiraEm: string;
  usadoEm: string | null;
};

export type FichaErp = {
  numero: string;
  data: string;
  clienteNome: string;
  clienteCodigoErp: string | null;
  prioridadeEntrega: string | null;
  observacaoInterna: string | null;
  status: StatusPedido;
  erpLancado: boolean;
  erpReferencia: string | null;
  erpLancadoEm: string | null;
  erpLancadoPor: string | null;
  valorTotal: number;
  itens: ItemPedidoPainel[];
};
