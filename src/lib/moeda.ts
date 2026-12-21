/** Arredonda para duas casas, no padrão de numeric(12,2). */
export function arredondarMoeda(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

export function formatarMoeda(valor: number): string {
  return valor.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/** Aceita 12.5, 12,50, 1.234,56 e R$ 12,50. */
export function parseNumeroBrasileiro(valor: unknown): number | null {
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return arredondarMoeda(valor);
  }
  if (typeof valor !== "string") {
    return null;
  }

  const limpo = valor
    .replace(/r\$/gi, "")
    .replace(/\s/g, "")
    .trim();

  if (!limpo) {
    return null;
  }

  let normalizado = limpo;
  if (limpo.includes(",") && limpo.includes(".")) {
    normalizado = limpo.replace(/\./g, "").replace(",", ".");
  } else if (limpo.includes(",")) {
    normalizado = limpo.replace(",", ".");
  }

  const numero = Number(normalizado);
  if (!Number.isFinite(numero)) {
    return null;
  }
  return arredondarMoeda(numero);
}
