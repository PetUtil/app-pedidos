import type { StatusPedido } from "@/lib/pedidos/status";

/** Pedidos que a produção enxerga, do aprovado até a separação. */
export const STATUS_FILA_PRODUCAO: readonly StatusPedido[] = [
  "aprovado",
  "expedido_producao",
  "em_producao_separacao",
];

const PESO_PRIORIDADE: Record<string, number> = {
  urgente: 0,
  alta: 1,
  normal: 2,
};

export type PedidoOrdenavel = {
  prioridadeEntrega: string | null;
  aprovadoEm: string | null;
  numero?: string;
};

export function pesoPrioridade(prioridade: string | null | undefined): number {
  if (!prioridade) return 3;
  return PESO_PRIORIDADE[prioridade] ?? 3;
}

/** Urgente primeiro, depois alta, depois normal. Dentro da mesma prioridade, o mais antigo aprovado. */
export function compararFilaProducao(a: PedidoOrdenavel, b: PedidoOrdenavel): number {
  const peso = pesoPrioridade(a.prioridadeEntrega) - pesoPrioridade(b.prioridadeEntrega);
  if (peso !== 0) return peso;
  const data = (a.aprovadoEm ?? "").localeCompare(b.aprovadoEm ?? "");
  if (data !== 0) return data;
  return (a.numero ?? "").localeCompare(b.numero ?? "");
}

export function estaNaFilaProducao(status: StatusPedido): boolean {
  return STATUS_FILA_PRODUCAO.includes(status);
}
