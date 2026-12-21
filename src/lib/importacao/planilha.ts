import { lerCsvComoMatriz } from "@/lib/importacao/csv";
import { matrizParaLinhas } from "@/lib/importacao/normalizar";
import type { PlanilhaLida } from "@/lib/importacao/tipos";
import { lerXlsComoMatriz } from "@/lib/importacao/xls";
import { lerXlsxComoMatriz } from "@/lib/importacao/xlsx";

export type TipoPlanilha = "produto" | "cliente" | "qualquer";

function extensao(nomeArquivo: string): string {
  const ponto = nomeArquivo.lastIndexOf(".");
  return ponto >= 0 ? nomeArquivo.slice(ponto + 1).toLowerCase() : "";
}

function pareceXlsx(bytes: Uint8Array): boolean {
  return bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b;
}

function pareceXls(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  );
}

export function lerMatrizPlanilha(
  bytes: Uint8Array,
  nomeArquivo: string,
): string[][] {
  const ext = extensao(nomeArquivo);

  if (ext === "xlsx" || pareceXlsx(bytes)) {
    return lerXlsxComoMatriz(bytes);
  }
  if (ext === "xls" || pareceXls(bytes)) {
    return lerXlsComoMatriz(bytes);
  }
  if (ext === "csv" || ext === "txt" || ext === "") {
    const texto = new TextDecoder("utf-8").decode(bytes);
    return lerCsvComoMatriz(texto);
  }

  throw new Error("Formato não suportado. Envie CSV, XLSX ou XLS.");
}

export function lerPlanilha(
  bytes: Uint8Array,
  nomeArquivo: string,
  tipo: TipoPlanilha = "qualquer",
): PlanilhaLida {
  const matriz = lerMatrizPlanilha(bytes, nomeArquivo);
  return matrizParaLinhas(matriz, tipo);
}
