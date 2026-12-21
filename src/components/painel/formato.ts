export function formatarMoedaPainel(valor: number): string {
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatarDataHoraPainel(iso: string): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
  });
}

export const TEXTO_STATUS_PAINEL: Record<string, string> = {
  rascunho: "Rascunho",
  enviado: "Enviado",
  em_validacao: "Em validação",
  ajuste_solicitado: "Ajuste solicitado",
  aprovado: "Aprovado",
  recusado: "Recusado",
  aguardando_liberacao_financeira: "Aguardando liberação financeira",
  expedido_producao: "Expedido para produção",
  em_producao_separacao: "Em produção/separação",
  expedido_transporte: "Expedido para transporte",
  cancelado: "Cancelado",
};

export function rotuloPrioridadePainel(valor: string | null | undefined): string {
  if (valor === "alta") return "Alta";
  if (valor === "urgente") return "Urgente";
  if (valor === "normal") return "Normal";
  return "—";
}
