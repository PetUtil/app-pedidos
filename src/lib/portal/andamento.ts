import { TEXTO_STATUS_CLIENTE, type StatusPedido } from "@/lib/pedidos/status";
import type {
  EtapaCliente,
  EtapaClienteId,
  EventoPedidoPortal,
  ItemPedidoPortal,
  PedidoPortal,
} from "@/lib/portal/tipos";

const ETAPAS: readonly { id: EtapaClienteId; rotulo: string }[] = [
  { id: "enviado", rotulo: "Enviado" },
  { id: "validacao", rotulo: "Em validação" },
  { id: "aprovado", rotulo: "Aprovado" },
  { id: "producao", rotulo: "Em produção e separação" },
  { id: "transporte", rotulo: "Expedido para transporte" },
];

const INDICE_STATUS: Partial<Record<StatusPedido, number>> = {
  enviado: 0,
  em_validacao: 1,
  ajuste_solicitado: 1,
  recusado: 1,
  aprovado: 2,
  aguardando_liberacao_financeira: 2,
  expedido_producao: 3,
  em_producao_separacao: 3,
  expedido_transporte: 4,
};

const CHAVES_INTERNAS = new Set([
  "prioridadeEntrega",
  "observacaoInterna",
  "descricaoErp",
  "erpLancado",
  "erpReferencia",
  "erpLancadoPor",
  "erpLancadoEm",
  "clienteCodigoErp",
  "volumesPreparados",
  "separado",
  "quantidadeSeparada",
  "autorPapel",
  "detalhes",
  "liberacaoFinanceira",
  "visivelCliente",
  "nomeCarga",
  "motorista",
  "placa",
  "romaneioId",
  "romaneioNumero",
  "totalVolumes",
  "limiteCredito",
  "condicaoPagamentoPadrao",
  "situacaoFinanceira",
  "saldoAberto",
  "titulosVencidos",
  "valorVencido",
]);

type EventoEntrada = EventoPedidoPortal & { visivelCliente?: boolean };

export function montarLinhaDoTempo(params: {
  status: StatusPedido;
  enviadoEm: string;
  eventos?: EventoEntrada[];
}): EtapaCliente[] {
  const eventos = (params.eventos ?? []).filter((evento) => evento.visivelCliente !== false);
  const indiceAtual = INDICE_STATUS[params.status] ?? -1;
  const rotuloValidacao =
    params.status === "ajuste_solicitado" || params.status === "recusado"
      ? TEXTO_STATUS_CLIENTE[params.status]
      : "Em validação";

  return ETAPAS.map((etapa, indice) => {
    let rotulo = etapa.rotulo;
    if (params.status === "cancelado" && indice === 0) {
      rotulo = "Cancelado";
    } else if (etapa.id === "validacao") {
      rotulo = rotuloValidacao;
    }

    const estado: EtapaCliente["estado"] =
      params.status === "cancelado"
        ? indice === 0
          ? "atual"
          : "futura"
        : params.status === "expedido_transporte"
          ? "concluida"
          : indice < indiceAtual
            ? "concluida"
            : indice === indiceAtual
              ? "atual"
              : "futura";

    return {
      id: etapa.id,
      rotulo,
      estado,
      em: estado === "futura" ? null : momentoDaEtapa(indice, eventos, params.enviadoEm),
    };
  });
}

function momentoDaEtapa(
  indice: number,
  eventos: EventoEntrada[],
  enviadoEm: string,
): string | null {
  const momentos = eventos
    .filter((evento) => indiceDoStatus(evento.paraStatus) === indice)
    .map((evento) => evento.criadoEm)
    .filter(Boolean);
  if (momentos.length > 0) {
    return momentos[momentos.length - 1] ?? null;
  }
  if (indice === 0 && enviadoEm) {
    return enviadoEm;
  }
  return null;
}

function indiceDoStatus(status: string | null): number | null {
  if (!status) return null;
  const indice = INDICE_STATUS[status as StatusPedido];
  return indice == null ? null : indice;
}

function motivoParaCliente(evento: EventoEntrada): string | null {
  if (
    evento.paraStatus === "ajuste_solicitado" ||
    evento.paraStatus === "recusado" ||
    evento.tipo === "ajuste" ||
    evento.tipo === "recusa"
  ) {
    return evento.motivo;
  }
  return null;
}

/** Monta a visão do portal. Campos de fábrica, ERP e preço interno não entram. */
export function visaoClientePedido(pedido: {
  id: string;
  numero: string;
  status: StatusPedido;
  enviadoEm: string;
  observacaoGeral: string | null;
  valorTotal: number;
  motivoAjuste?: string | null;
  motivoRecusa?: string | null;
  itens: ItemPedidoPortal[];
  eventos?: EventoEntrada[];
}): PedidoPortal {
  const eventosVisiveis = (pedido.eventos ?? [])
    .filter((evento) => evento.visivelCliente !== false)
    .map((evento) => ({
      id: evento.id,
      tipo: evento.tipo,
      deStatus: evento.deStatus,
      paraStatus: evento.paraStatus,
      motivo: motivoParaCliente(evento),
      criadoEm: evento.criadoEm,
    }));

  return {
    id: pedido.id,
    numero: pedido.numero,
    status: pedido.status,
    enviadoEm: pedido.enviadoEm,
    observacaoGeral: pedido.observacaoGeral,
    valorTotal: pedido.valorTotal,
    motivoAjuste: pedido.motivoAjuste ?? null,
    motivoRecusa: pedido.motivoRecusa ?? null,
    eventos: eventosVisiveis,
    itens: pedido.itens.map((item) => ({
      produtoId: item.produtoId,
      referencia: item.referencia,
      nomeComercial: item.nomeComercial,
      unidade: item.unidade,
      quantidade: item.quantidade,
      observacao: item.observacao,
      precoUnitarioAplicado: item.precoUnitarioAplicado,
      origemPreco: item.origemPreco,
      subtotal: item.subtotal,
    })),
    linhaDoTempo: montarLinhaDoTempo({
      status: pedido.status,
      enviadoEm: pedido.enviadoEm,
      eventos: pedido.eventos,
    }),
  };
}

export function chavesInternasPresentes(valor: unknown): string[] {
  const achadas: string[] = [];
  visitar(valor, achadas);
  return achadas;
}

function visitar(atual: unknown, achadas: string[]) {
  if (!atual || typeof atual !== "object") return;
  if (Array.isArray(atual)) {
    for (const item of atual) visitar(item, achadas);
    return;
  }
  for (const [chave, filho] of Object.entries(atual)) {
    if (CHAVES_INTERNAS.has(chave)) achadas.push(chave);
    visitar(filho, achadas);
  }
}
