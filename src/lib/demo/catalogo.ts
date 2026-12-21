import { readFileSync } from "node:fs";
import path from "node:path";
import { idProdutoDaReferencia } from "@/lib/demo/ids";
import { importarProdutosDePlanilha } from "@/lib/importacao";
import { arredondarMoeda } from "@/lib/moeda";
import { normalizarTexto } from "@/lib/texto";

export type StatusSaneamento =
  | "pendente"
  | "em_revisao"
  | "saneado"
  | "nao_vendavel";

export type ProdutoDemo = {
  id: string;
  referencia: string;
  descricaoErp: string;
  nomeComercial: string;
  descricaoCliente: string;
  categoria: string;
  cor: string | null;
  unidade: string;
  multiploMinimo: number;
  fotoPath: string | null;
  precoBalcao: number;
  publicado: boolean;
  vendavel: boolean;
  statusSaneamento: StatusSaneamento;
};

function categoriaDe(descricao: string): string {
  const texto = normalizarTexto(descricao);
  if (texto.includes("prolongador")) return "Prolongadores";
  if (texto.includes("portao") || texto.includes("manipulo")) return "Portões";
  if (texto.includes("varal")) return "Varais";
  if (texto.includes("grade")) return "Grades";
  if (texto.includes("cercado") || texto.includes("fixador") || texto.includes("modulo")) {
    return "Cercados";
  }
  if (texto.includes("tabua")) return "Tábuas";
  if (texto.includes("sapateira") || texto.includes("cesto") || texto.includes("caixa") || texto.includes("prateleira")) {
    return "Organização";
  }
  return "Outros";
}

function corDe(descricao: string): string | null {
  const texto = normalizarTexto(descricao);
  if (texto.includes("preto") || texto.includes("preta")) return "preto";
  if (texto.includes("branco") || texto.includes("branca")) return "branco";
  if (texto.includes("rosa")) return "rosa";
  if (texto.includes("azul")) return "azul";
  if (texto.includes("verde")) return "verde";
  return null;
}

function nomeComercialDe(descricao: string): string {
  return descricao
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(^|\s)\S/g, (letra) => letra.toUpperCase());
}

/** Preço de balcão fictício e estável, fácil de trocar quando a tabela real chegar. */
export function precoBalcaoFicticio(referencia: string): number {
  const numero = Number.parseInt(referencia, 10);
  const base = Number.isFinite(numero) ? numero : referencia.length * 13;
  return arredondarMoeda(45 + (base % 80) + (base % 10) / 10);
}

function multiploDe(referencia: string, descricao: string): number {
  if (referencia === "343") return 5;
  if (normalizarTexto(descricao).includes("caixa bin")) return 10;
  return 1;
}

let cache: ProdutoDemo[] | null = null;

export function carregarCatalogoDemo(): ProdutoDemo[] {
  if (cache) {
    return cache;
  }

  const caminho = path.join(process.cwd(), "dados/produtos-erp-drive-limpo.csv");
  const bytes = new Uint8Array(readFileSync(caminho));
  const resultado = importarProdutosDePlanilha(bytes, "produtos-erp-drive-limpo.csv");

  cache = resultado.itens.map((item) => ({
    id: idProdutoDaReferencia(item.referencia),
    referencia: item.referencia,
    descricaoErp: item.descricao,
    nomeComercial: nomeComercialDe(item.descricao),
    descricaoCliente: `${nomeComercialDe(item.descricao)}. Unidade: ${item.unidade.toLowerCase()}.`,
    categoria: categoriaDe(item.descricao),
    cor: corDe(item.descricao),
    unidade: item.unidade,
    multiploMinimo: multiploDe(item.referencia, item.descricao),
    fotoPath: null,
    precoBalcao:
      item.referencia === "324"
        ? 189.9
        : item.referencia === "342"
          ? 49.9
          : item.referencia === "343"
            ? 54.9
            : precoBalcaoFicticio(item.referencia),
    publicado: true,
    vendavel: true,
    statusSaneamento: "saneado" as const,
  }));

  return cache;
}

export function clonarCatalogoDemo(): ProdutoDemo[] {
  return carregarCatalogoDemo().map((item) => ({ ...item }));
}

export function categoriasDemo(): string[] {
  return [...new Set(carregarCatalogoDemo().map((item) => item.categoria))].sort();
}
