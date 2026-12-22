import { arredondarMoeda } from "@/lib/moeda";
import type { StatusPedido } from "@/lib/pedidos/status";
import type {
  ClienteFinanceiro,
  FiltroStatusTitulo,
  FiltrosFinanceiro,
  KpisFinanceiros,
  PedidoFinanceiroResumo,
  PeriodoFinanceiro,
  PlanoParcela,
  RankingClienteFinanceiro,
  ResumoClienteFinanceiro,
  StatusTitulo,
  TituloReceber,
} from "@/lib/financeiro/tipos";

export const STATUS_FATURAMENTO_APROVADO: readonly StatusPedido[] = [
  "aprovado",
  "aguardando_liberacao_financeira",
  "expedido_producao",
  "em_producao_separacao",
  "expedido_transporte",
];

export const PRAZOS_PLANO: Record<PlanoParcela, readonly number[]> = {
  a_vista: [0],
  "30": [30],
  "30_60": [30, 60],
  "30_60_90": [30, 60, 90],
};

export const ROTULO_PLANO: Record<PlanoParcela, string> = {
  a_vista: "À vista",
  "30": "30 dias",
  "30_60": "30/60 dias",
  "30_60_90": "30/60/90 dias",
};

export function hojeIso(agora = new Date()): string {
  return agora.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
}

export function somarDiasIso(dataIso: string, dias: number): string {
  const [ano, mes, dia] = dataIso.split("-").map(Number);
  const data = new Date(Date.UTC(ano ?? 1970, (mes ?? 1) - 1, (dia ?? 1) + dias));
  return data.toISOString().slice(0, 10);
}

export function tituloEstaVencido(
  titulo: { status: StatusTitulo | string; dataVencimento: string },
  hoje: string,
): boolean {
  return titulo.status === "em_aberto" && titulo.dataVencimento < hoje;
}

export function tituloAVencerEm7Dias(
  titulo: { status: StatusTitulo | string; dataVencimento: string },
  hoje: string,
): boolean {
  if (titulo.status !== "em_aberto") return false;
  if (titulo.dataVencimento < hoje) return false;
  return titulo.dataVencimento <= somarDiasIso(hoje, 7);
}

/** Divide o total em centavos e joga a diferença na última parcela. */
export function gerarParcelas(
  valorTotal: number,
  plano: PlanoParcela,
  dataBase: string,
): Array<{ numeroParcela: number; totalParcelas: number; valor: number; dataVencimento: string }> {
  const prazos = PRAZOS_PLANO[plano];
  if (!prazos) {
    throw new Error("Plano de parcelas inválido.");
  }
  const total = arredondarMoeda(valorTotal);
  if (total <= 0) {
    throw new Error("O valor total precisa ser maior que zero.");
  }

  const totalCentavos = Math.round(total * 100);
  const quantidade = prazos.length;
  const base = Math.floor(totalCentavos / quantidade);
  const resto = totalCentavos - base * quantidade;

  return prazos.map((prazo, indice) => {
    const centavos = base + (indice === quantidade - 1 ? resto : 0);
    return {
      numeroParcela: indice + 1,
      totalParcelas: quantidade,
      valor: arredondarMoeda(centavos / 100),
      dataVencimento: somarDiasIso(dataBase, prazo),
    };
  });
}

export function planoDaCondicao(condicao: string | null | undefined): PlanoParcela {
  const texto = (condicao ?? "").toLowerCase();
  if (texto.includes("30/60/90")) return "30_60_90";
  if (texto.includes("30/60")) return "30_60";
  if (texto.includes("vista") || texto.includes("à vista")) return "a_vista";
  return "30";
}

function dataNoPeriodo(iso: string | null | undefined, periodo: PeriodoFinanceiro, hoje: string): boolean {
  if (periodo === "todos") return true;
  if (!iso) return false;
  const dia = iso.slice(0, 10);
  const inicio = somarDiasIso(hoje, -Number(periodo) + 1);
  return dia >= inicio && dia <= hoje;
}

export function pedidoFoiAprovado(status: string): boolean {
  return (STATUS_FATURAMENTO_APROVADO as readonly string[]).includes(status);
}

export function filtrarTitulos(
  titulos: TituloReceber[],
  filtros: Pick<FiltrosFinanceiro, "clienteId" | "statusTitulo">,
  hoje: string,
): TituloReceber[] {
  return titulos
    .map((titulo) => ({
      ...titulo,
      vencido: tituloEstaVencido(titulo, hoje),
    }))
    .filter((titulo) => (filtros.clienteId ? titulo.clienteId === filtros.clienteId : true))
    .filter((titulo) => {
      if (filtros.statusTitulo === "todos") return true;
      if (filtros.statusTitulo === "vencido") return titulo.vencido;
      if (filtros.statusTitulo === "em_aberto") {
        return titulo.status === "em_aberto" && !titulo.vencido;
      }
      return titulo.status === filtros.statusTitulo;
    });
}

export function calcularSaldoAberto(titulos: TituloReceber[], clienteId?: string): number {
  return arredondarMoeda(
    titulos
      .filter((titulo) => titulo.status === "em_aberto")
      .filter((titulo) => (clienteId ? titulo.clienteId === clienteId : true))
      .reduce((soma, titulo) => soma + titulo.valor, 0),
  );
}

export function montarResumoCliente(params: {
  cliente: ClienteFinanceiro;
  titulos: TituloReceber[];
  valorPedido?: number;
  hoje: string;
}): ResumoClienteFinanceiro {
  const titulosCliente = params.titulos.filter(
    (titulo) => titulo.clienteId === params.cliente.id,
  );
  const saldoAberto = calcularSaldoAberto(titulosCliente);
  const vencidos = titulosCliente.filter((titulo) =>
    tituloEstaVencido(titulo, params.hoje),
  );
  const valorVencido = arredondarMoeda(
    vencidos.reduce((soma, titulo) => soma + titulo.valor, 0),
  );
  const limite = params.cliente.limiteCredito;
  const exposicao = arredondarMoeda(saldoAberto + (params.valorPedido ?? 0));
  const ultrapassaLimite = limite != null && exposicao > limite;
  const alertas: string[] = [];
  if (vencidos.length > 0) {
    alertas.push("há título vencido");
  }
  if (ultrapassaLimite) {
    alertas.push("o pedido ultrapassa o limite de crédito");
  }
  if (params.cliente.situacaoFinanceira === "bloqueado") {
    alertas.push("cliente bloqueado");
  } else if (params.cliente.situacaoFinanceira === "atencao") {
    alertas.push("cliente em atenção");
  }

  return {
    ...params.cliente,
    saldoAberto,
    titulosVencidos: vencidos.length,
    valorVencido,
    ultrapassaLimite,
    alerta: alertas.length > 0 ? alertas.join("; ") : null,
  };
}

export function calcularKpis(params: {
  pedidos: PedidoFinanceiroResumo[];
  titulos: TituloReceber[];
  clientes: ClienteFinanceiro[];
  filtros: FiltrosFinanceiro;
  hoje: string;
}): KpisFinanceiros {
  const pedidosFiltrados = params.pedidos.filter((pedido) =>
    params.filtros.clienteId ? pedido.clienteId === params.filtros.clienteId : true,
  );
  const aprovados = pedidosFiltrados.filter(
    (pedido) =>
      pedidoFoiAprovado(pedido.status) &&
      dataNoPeriodo(pedido.aprovadoEm ?? pedido.enviadoEm, params.filtros.periodo, params.hoje),
  );
  const faturamentoAprovado = arredondarMoeda(
    aprovados.reduce((soma, pedido) => soma + pedido.valorTotal, 0),
  );
  const quantidadePedidosAprovados = aprovados.length;
  const ticketMedio =
    quantidadePedidosAprovados === 0
      ? 0
      : arredondarMoeda(faturamentoAprovado / quantidadePedidosAprovados);

  const aguardando = pedidosFiltrados.filter(
    (pedido) => pedido.status === "aguardando_liberacao_financeira",
  );

  const titulosCliente = params.titulos.filter((titulo) =>
    params.filtros.clienteId ? titulo.clienteId === params.filtros.clienteId : true,
  );
  const abertos = titulosCliente.filter((titulo) => titulo.status === "em_aberto");
  const vencidos = abertos.filter((titulo) => tituloEstaVencido(titulo, params.hoje));
  const aVencer = abertos.filter((titulo) => tituloAVencerEm7Dias(titulo, params.hoje));
  const recebidos = titulosCliente.filter(
    (titulo) =>
      titulo.status === "pago" &&
      dataNoPeriodo(titulo.dataPagamento, params.filtros.periodo, params.hoje),
  );

  const rankingMap = new Map<string, RankingClienteFinanceiro>();
  for (const cliente of params.clientes) {
    if (params.filtros.clienteId && cliente.id !== params.filtros.clienteId) continue;
    rankingMap.set(cliente.id, {
      clienteId: cliente.id,
      clienteNome: cliente.nome,
      faturamentoAprovado: 0,
      saldoAberto: 0,
    });
  }
  for (const pedido of aprovados) {
    const atual = rankingMap.get(pedido.clienteId) ?? {
      clienteId: pedido.clienteId,
      clienteNome: pedido.clienteNome,
      faturamentoAprovado: 0,
      saldoAberto: 0,
    };
    atual.faturamentoAprovado = arredondarMoeda(
      atual.faturamentoAprovado + pedido.valorTotal,
    );
    rankingMap.set(pedido.clienteId, atual);
  }
  for (const titulo of titulosCliente.filter((item) => item.status === "em_aberto")) {
    const atual = rankingMap.get(titulo.clienteId) ?? {
      clienteId: titulo.clienteId,
      clienteNome: titulo.clienteNome,
      faturamentoAprovado: 0,
      saldoAberto: 0,
    };
    atual.saldoAberto = arredondarMoeda(atual.saldoAberto + titulo.valor);
    rankingMap.set(titulo.clienteId, atual);
  }

  const ranking = [...rankingMap.values()]
    .filter((item) => item.faturamentoAprovado > 0 || item.saldoAberto > 0)
    .sort((a, b) => {
      if (b.faturamentoAprovado !== a.faturamentoAprovado) {
        return b.faturamentoAprovado - a.faturamentoAprovado;
      }
      return b.saldoAberto - a.saldoAberto;
    });

  return {
    faturamentoAprovado,
    quantidadePedidosAprovados,
    ticketMedio,
    aguardandoQuantidade: aguardando.length,
    aguardandoValor: arredondarMoeda(
      aguardando.reduce((soma, pedido) => soma + pedido.valorTotal, 0),
    ),
    totalAberto: arredondarMoeda(abertos.reduce((soma, titulo) => soma + titulo.valor, 0)),
    totalAVencer7Dias: arredondarMoeda(
      aVencer.reduce((soma, titulo) => soma + titulo.valor, 0),
    ),
    totalVencido: arredondarMoeda(
      vencidos.reduce((soma, titulo) => soma + titulo.valor, 0),
    ),
    quantidadeVencidos: vencidos.length,
    totalRecebido: arredondarMoeda(
      recebidos.reduce((soma, titulo) => soma + titulo.valor, 0),
    ),
    ranking,
  };
}

export function filtrarStatusTituloValido(valor: string | null): FiltroStatusTitulo {
  if (valor === "em_aberto" || valor === "vencido" || valor === "pago") return valor;
  return "todos";
}

export function filtrarPeriodoValido(valor: string | null): PeriodoFinanceiro {
  if (valor === "7" || valor === "30" || valor === "90" || valor === "todos") {
    return valor;
  }
  return "30";
}
