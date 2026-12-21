/** Remove acentos e deixa minúsculo, para busca e cabeçalhos de planilha. */
export function normalizarTexto(valor: string): string {
  return valor
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function contemBusca(alvo: string, busca: string): boolean {
  if (!busca.trim()) {
    return true;
  }
  return normalizarTexto(alvo).includes(normalizarTexto(busca));
}
