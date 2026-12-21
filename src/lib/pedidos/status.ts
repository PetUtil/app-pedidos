/** Status do pedido no fluxo aprovado pelo dono (do portal ao transporte). */
export const STATUS_PEDIDO = [
  "rascunho",
  "enviado",
  "em_validacao",
  "ajuste_solicitado",
  "aprovado",
  "recusado",
  "aguardando_liberacao_financeira",
  "expedido_producao",
  "em_producao_separacao",
  "expedido_transporte",
  "cancelado",
] as const;

export type StatusPedido = (typeof STATUS_PEDIDO)[number];

/** Textos simples mostrados ao cliente no portal. */
export const TEXTO_STATUS_CLIENTE: Record<StatusPedido, string> = {
  rascunho: "Rascunho",
  enviado: "Recebido, aguardando confirmação",
  em_validacao: "Em análise",
  ajuste_solicitado: "Aguardando seu ajuste",
  aprovado: "Confirmado",
  recusado: "Não atendido",
  aguardando_liberacao_financeira: "Confirmado",
  expedido_producao: "Em preparação",
  em_producao_separacao: "Em separação",
  expedido_transporte: "Saiu para transporte",
  cancelado: "Cancelado",
};

export const STATUS_LIBERACAO_FINANCEIRA = [
  "nao_aplicavel",
  "pendente",
  "liberado",
  "retido",
] as const;

export type StatusLiberacaoFinanceira =
  (typeof STATUS_LIBERACAO_FINANCEIRA)[number];
