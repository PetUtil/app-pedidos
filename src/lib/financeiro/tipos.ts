export const SITUACOES_FINANCEIRAS = ["regular", "atencao", "bloqueado"] as const;
export type SituacaoFinanceira = (typeof SITUACOES_FINANCEIRAS)[number];

export const FORMAS_PAGAMENTO = [
  "boleto",
  "pix",
  "transferencia",
  "dinheiro",
  "cheque",
] as const;
export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number];

export const STATUS_TITULO = ["em_aberto", "pago", "cancelado"] as const;
export type StatusTitulo = (typeof STATUS_TITULO)[number];

export const PLANOS_PARCELA = ["a_vista", "30", "30_60", "30_60_90"] as const;
export type PlanoParcela = (typeof PLANOS_PARCELA)[number];

export const PERIODOS_FINANCEIRO = ["7", "30", "90", "todos"] as const;
export type PeriodoFinanceiro = (typeof PERIODOS_FINANCEIRO)[number];

export const FILTROS_STATUS_TITULO = [
  "todos",
  "em_aberto",
  "vencido",
  "pago",
] as const;
export type FiltroStatusTitulo = (typeof FILTROS_STATUS_TITULO)[number];

export type TituloReceber = {
  id: string;
  pedidoId: string;
  pedidoNumero: string;
  clienteId: string;
  clienteNome: string;
  clienteCodigoErp: string | null;
  numeroParcela: number;
  totalParcelas: number;
  valor: number;
  dataVencimento: string;
  dataPagamento: string | null;
  formaPagamento: FormaPagamento | null;
  status: StatusTitulo;
  observacao: string | null;
  criadoPor: string | null;
  criadoEm: string;
  atualizadoEm: string;
  vencido: boolean;
};

export type PedidoFinanceiroResumo = {
  id: string;
  numero: string;
  clienteId: string;
  clienteNome: string;
  status: string;
  valorTotal: number;
  aprovadoEm: string | null;
  enviadoEm: string;
  liberacaoFinanceira: string;
};

export type ClienteFinanceiro = {
  id: string;
  nome: string;
  codigoErp: string | null;
  limiteCredito: number | null;
  condicaoPagamentoPadrao: string | null;
  situacaoFinanceira: SituacaoFinanceira;
};

export type ResumoClienteFinanceiro = ClienteFinanceiro & {
  saldoAberto: number;
  titulosVencidos: number;
  valorVencido: number;
  ultrapassaLimite: boolean;
  alerta: string | null;
};

export type PedidoLiberacaoFinanceira = {
  id: string;
  numero: string;
  clienteId: string;
  clienteNome: string;
  valorTotal: number;
  aprovadoEm: string | null;
  prioridadeEntrega: string | null;
  liberacaoFinanceira: string;
  observacaoRetencao: string | null;
  resumoCliente: ResumoClienteFinanceiro;
};

export type PedidoParaParcelar = {
  id: string;
  numero: string;
  clienteId: string;
  clienteNome: string;
  valorTotal: number;
  status: string;
  condicaoPagamentoPadrao: string | null;
};

export type RankingClienteFinanceiro = {
  clienteId: string;
  clienteNome: string;
  faturamentoAprovado: number;
  saldoAberto: number;
};

export type KpisFinanceiros = {
  faturamentoAprovado: number;
  quantidadePedidosAprovados: number;
  ticketMedio: number;
  aguardandoQuantidade: number;
  aguardandoValor: number;
  totalAberto: number;
  totalAVencer7Dias: number;
  totalVencido: number;
  quantidadeVencidos: number;
  totalRecebido: number;
  ranking: RankingClienteFinanceiro[];
};

export type PainelFinanceiro = {
  kpis: KpisFinanceiros;
  titulos: TituloReceber[];
  filaLiberacao: PedidoLiberacaoFinanceira[];
  pedidosParaParcelar: PedidoParaParcelar[];
  clientes: ClienteFinanceiro[];
};

export type FiltrosFinanceiro = {
  periodo: PeriodoFinanceiro;
  clienteId?: string;
  statusTitulo: FiltroStatusTitulo;
};
