import { normalizarTexto } from "@/lib/texto";

export function normalizarCabecalho(valor: string): string {
  return normalizarTexto(valor)
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function celulaParaTexto(valor: unknown): string {
  if (valor == null) {
    return "";
  }
  if (typeof valor === "number" && Number.isFinite(valor)) {
    return String(valor);
  }
  if (valor instanceof Date) {
    return valor.toISOString();
  }
  return String(valor).trim();
}

const CABECALHOS_PRODUTO = [
  "produto",
  "referencia",
  "descricao",
  "unidade",
  "preco de venda r",
  "preco de venda",
];

const CABECALHOS_CLIENTE = [
  "cliente",
  "nome",
  "razao social",
  "fantasia",
  "codigo",
  "cidade",
  "uf",
];

export function linhaPareceCabecalho(
  celulas: string[],
  tipo: "produto" | "cliente" | "qualquer" = "qualquer",
): boolean {
  const normalizados = celulas.map(normalizarCabecalho).filter(Boolean);
  if (normalizados.length < 2) {
    return false;
  }

  const conjunto =
    tipo === "produto"
      ? CABECALHOS_PRODUTO
      : tipo === "cliente"
        ? CABECALHOS_CLIENTE
        : [...CABECALHOS_PRODUTO, ...CABECALHOS_CLIENTE];

  const acertos = normalizados.filter((item) =>
    conjunto.some((cab) => item === cab || item.startsWith(cab)),
  );
  return acertos.length >= 2;
}

export function indiceCabecalho(
  matriz: string[][],
  tipo: "produto" | "cliente" | "qualquer" = "qualquer",
): number {
  const limite = Math.min(matriz.length, 15);
  for (let i = 0; i < limite; i += 1) {
    if (linhaPareceCabecalho(matriz[i] ?? [], tipo)) {
      return i;
    }
  }
  return 0;
}

export function matrizParaLinhas(
  matriz: string[][],
  tipo: "produto" | "cliente" | "qualquer" = "qualquer",
): { cabecalhos: string[]; linhas: Record<string, string>[]; linhaCabecalho: number } {
  if (matriz.length === 0) {
    return { cabecalhos: [], linhas: [], linhaCabecalho: 0 };
  }

  const linhaCabecalho = indiceCabecalho(matriz, tipo);
  const cabecalhos = (matriz[linhaCabecalho] ?? []).map((item) => item.trim());
  const linhas: Record<string, string>[] = [];

  for (let i = linhaCabecalho + 1; i < matriz.length; i += 1) {
    const celulas = matriz[i] ?? [];
    if (celulas.every((item) => !item.trim())) {
      continue;
    }
    const linha: Record<string, string> = {};
    cabecalhos.forEach((cabecalho, indice) => {
      if (!cabecalho) {
        return;
      }
      linha[cabecalho] = (celulas[indice] ?? "").trim();
    });
    linhas.push(linha);
  }

  return { cabecalhos, linhas, linhaCabecalho };
}

export function valorPorAliases(
  linha: Record<string, string>,
  aliases: string[],
): string {
  const mapa = new Map<string, string>();
  for (const [chave, valor] of Object.entries(linha)) {
    mapa.set(normalizarCabecalho(chave), valor);
  }

  for (const alias of aliases) {
    const encontrado = mapa.get(normalizarCabecalho(alias));
    if (encontrado != null && encontrado !== "") {
      return encontrado;
    }
  }

  for (const alias of aliases) {
    const alvo = normalizarCabecalho(alias);
    for (const [chave, valor] of mapa.entries()) {
      if (chave.startsWith(alvo) && valor) {
        return valor;
      }
    }
  }

  return "";
}
