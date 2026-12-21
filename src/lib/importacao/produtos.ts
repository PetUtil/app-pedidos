import { parseNumeroBrasileiro } from "@/lib/moeda";
import { valorPorAliases } from "@/lib/importacao/normalizar";
import { lerPlanilha } from "@/lib/importacao/planilha";
import type { ProdutoImportado, ResultadoImportacao } from "@/lib/importacao/tipos";

const ALIAS_REFERENCIA = ["produto", "referencia", "referência", "codigo", "código"];
const ALIAS_DESCRICAO = ["descricao", "descrição", "nome", "produto descricao"];
const ALIAS_UNIDADE = ["unidade", "un", "und"];
const ALIAS_PRECO = [
  "preco de venda r",
  "preço de venda (r$)",
  "preco de venda (r$)",
  "preco de venda",
  "preço de venda",
  "preco venda",
];

/** Colunas internas que nunca devem ir para o portal. */
export const COLUNAS_IGNORADAS_PORTAL = [
  "estoque",
  "qtde estoque",
  "quantidade estoque",
  "preco de custo",
  "preço de custo",
  "custo",
  "preco custo",
];

export function importarProdutosDePlanilha(
  bytes: Uint8Array,
  nomeArquivo: string,
): ResultadoImportacao<ProdutoImportado> {
  const planilha = lerPlanilha(bytes, nomeArquivo, "produto");
  const itens: ProdutoImportado[] = [];
  const avisos: string[] = [];
  const erros: string[] = [];
  const vistos = new Set<string>();

  planilha.linhas.forEach((linha, indice) => {
    const referencia = valorPorAliases(linha, ALIAS_REFERENCIA);
    const descricao = valorPorAliases(linha, ALIAS_DESCRICAO);
    const unidade = valorPorAliases(linha, ALIAS_UNIDADE) || "UNIDADE";
    const precoBruto = valorPorAliases(linha, ALIAS_PRECO);
    const numeroLinha = planilha.linhaCabecalho + indice + 2;

    if (!referencia && !descricao) {
      return;
    }
    if (!referencia) {
      erros.push(`Linha ${numeroLinha}: falta a referência do produto.`);
      return;
    }
    if (!descricao) {
      erros.push(`Linha ${numeroLinha}: falta a descrição do produto ${referencia}.`);
      return;
    }
    if (vistos.has(referencia)) {
      avisos.push(`Referência ${referencia} repetida; a primeira ocorrência foi mantida.`);
      return;
    }
    vistos.add(referencia);

    itens.push({
      referencia,
      descricao,
      unidade,
      precoVenda: precoBruto ? parseNumeroBrasileiro(precoBruto) : null,
    });
  });

  if (itens.length === 0 && erros.length === 0) {
    erros.push("Nenhum produto encontrado. Confira as colunas Produto/Referencia, Descrição e Unidade.");
  }

  return { itens, avisos, erros };
}
