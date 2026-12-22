import type { Papel } from "@/lib/papeis";
import type { StatusPedido } from "@/lib/pedidos/status";

type Transicao = {
  de: StatusPedido;
  para: StatusPedido;
  papeis: readonly Papel[];
};

/**
 * Transições permitidas.
 * A liberação financeira é opcional: o dono pode aprovar direto
 * ou enviar o pedido para aguardando_liberacao_financeira.
 */
export const TRANSICOES_PEDIDO: readonly Transicao[] = [
  { de: "rascunho", para: "enviado", papeis: ["cliente"] },
  { de: "rascunho", para: "cancelado", papeis: ["cliente", "dono"] },
  { de: "enviado", para: "em_validacao", papeis: ["dono", "equipe"] },
  { de: "enviado", para: "cancelado", papeis: ["cliente", "dono"] },
  { de: "em_validacao", para: "ajuste_solicitado", papeis: ["dono"] },
  { de: "em_validacao", para: "aprovado", papeis: ["dono"] },
  {
    de: "em_validacao",
    para: "aguardando_liberacao_financeira",
    papeis: ["dono"],
  },
  { de: "em_validacao", para: "recusado", papeis: ["dono"] },
  { de: "em_validacao", para: "cancelado", papeis: ["dono"] },
  { de: "ajuste_solicitado", para: "enviado", papeis: ["cliente"] },
  { de: "ajuste_solicitado", para: "cancelado", papeis: ["cliente", "dono"] },
  {
    de: "aprovado",
    para: "aguardando_liberacao_financeira",
    papeis: ["dono", "financeiro"],
  },
  { de: "aprovado", para: "expedido_producao", papeis: ["dono", "financeiro", "producao"] },
  { de: "aprovado", para: "cancelado", papeis: ["dono"] },
  {
    de: "aguardando_liberacao_financeira",
    para: "aprovado",
    papeis: ["dono", "financeiro"],
  },
  {
    de: "aguardando_liberacao_financeira",
    para: "cancelado",
    papeis: ["dono"],
  },
  {
    de: "expedido_producao",
    para: "em_producao_separacao",
    papeis: ["dono", "producao"],
  },
  {
    de: "em_producao_separacao",
    para: "expedido_transporte",
    papeis: ["dono", "producao"],
  },
];

export function transicaoPermitida(
  de: StatusPedido,
  para: StatusPedido,
  papel: Papel,
): boolean {
  return TRANSICOES_PEDIDO.some(
    (item) =>
      item.de === de && item.para === para && item.papeis.includes(papel),
  );
}

export function proximosStatus(
  de: StatusPedido,
  papel: Papel,
): StatusPedido[] {
  return TRANSICOES_PEDIDO.filter(
    (item) => item.de === de && item.papeis.includes(papel),
  ).map((item) => item.para);
}

/** Status em que o financeiro pode marcar o lançamento manual no ERP. */
export const STATUS_PERMITE_MARCAR_ERP: readonly StatusPedido[] = [
  "aprovado",
  "aguardando_liberacao_financeira",
  "expedido_producao",
  "em_producao_separacao",
  "expedido_transporte",
];

export function podeMarcarLancamentoErp(status: StatusPedido): boolean {
  return STATUS_PERMITE_MARCAR_ERP.includes(status);
}
