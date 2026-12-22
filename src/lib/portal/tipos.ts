import type { OrigemPreco } from "@/lib/precos/resolver";
import type { StatusPedido } from "@/lib/pedidos/status";

export type SessaoPortal = {
  modo: "demo" | "supabase";
  clienteId: string;
  clienteNome: string;
  perfilId: string;
  email: string;
};

export type ProdutoPortal = {
  id: string;
  referencia: string;
  nomeComercial: string;
  descricaoCliente: string | null;
  categoria: string | null;
  cor: string | null;
  unidade: string;
  multiploMinimo: number;
  fotoPath: string | null;
  precoAplicado: number;
  origemPreco: OrigemPreco;
  precoBalcao: number | null;
};

export type ItemCarrinhoPortal = {
  produtoId: string;
  referencia: string;
  nomeComercial: string;
  unidade: string;
  quantidade: number;
  observacao: string;
  multiploMinimo: number;
  precoUnitario: number;
  origemPreco: OrigemPreco;
  subtotal: number;
  fotoPath: string | null;
};

export type CarrinhoPortal = {
  itens: ItemCarrinhoPortal[];
  observacaoGeral: string;
  total: number;
  quantidadeLinhas: number;
};

export type ItemPedidoPortal = {
  produtoId: string;
  referencia: string;
  nomeComercial: string;
  unidade: string;
  quantidade: number;
  observacao: string | null;
  precoUnitarioAplicado: number;
  origemPreco: OrigemPreco;
  subtotal: number;
};

export type EventoPedidoPortal = {
  id: string;
  tipo: string;
  deStatus: string | null;
  paraStatus: string | null;
  motivo: string | null;
  criadoEm: string;
};

export type EtapaClienteId =
  | "enviado"
  | "validacao"
  | "aprovado"
  | "producao"
  | "transporte";

export type EtapaCliente = {
  id: EtapaClienteId;
  rotulo: string;
  estado: "concluida" | "atual" | "futura";
  em: string | null;
};

export type PedidoPortal = {
  id: string;
  numero: string;
  status: StatusPedido;
  enviadoEm: string;
  observacaoGeral: string | null;
  valorTotal: number;
  itens: ItemPedidoPortal[];
  motivoAjuste?: string | null;
  motivoRecusa?: string | null;
  eventos?: EventoPedidoPortal[];
  linhaDoTempo: EtapaCliente[];
};

export type ConvitePortal = {
  token: string;
  clienteNome: string;
  email: string;
  expirado: boolean;
  usado: boolean;
};
