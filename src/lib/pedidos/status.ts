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

/** Textos simples mostrados ao cliente no portal. Sem linguagem interna de fábrica. */
export const TEXTO_STATUS_CLIENTE: Record<StatusPedido, string> = {
  rascunho: "Rascunho",
  enviado: "Enviado",
  em_validacao: "Em validação",
  ajuste_solicitado: "Ajuste solicitado",
  aprovado: "Aprovado",
  recusado: "Recusado",
  aguardando_liberacao_financeira: "Aprovado",
  expedido_producao: "Em produção e separação",
  em_producao_separacao: "Em produção e separação",
  expedido_transporte: "Expedido para transporte",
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
