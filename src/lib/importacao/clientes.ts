import { valorPorAliases } from "@/lib/importacao/normalizar";
import { lerPlanilha } from "@/lib/importacao/planilha";
import type { ClienteImportado, ResultadoImportacao } from "@/lib/importacao/tipos";

const ALIAS_NOME = [
  "cliente",
  "nome",
  "razao social",
  "razão social",
  "fantasia",
  "nome fantasia",
  "empresa",
];
const ALIAS_CODIGO = ["codigo", "código", "codigo erp", "cod", "cod cliente"];
const ALIAS_CIDADE = ["cidade", "municipio", "município"];
const ALIAS_UF = ["uf", "estado"];
const ALIAS_CONTATO = ["contato", "nome contato", "nome do contato"];

/** Dados pessoais ou fiscais que o MVP não importa. */
const COLUNAS_RECUSADAS = [
  "cpf",
  "cnpj",
  "cpf cnpj",
  "endereco",
  "endereço",
  "telefone",
  "celular",
  "email",
  "e mail",
  "ie",
];

export function importarClientesDePlanilha(
  bytes: Uint8Array,
  nomeArquivo: string,
): ResultadoImportacao<ClienteImportado> {
  const planilha = lerPlanilha(bytes, nomeArquivo, "cliente");
  const itens: ClienteImportado[] = [];
  const avisos: string[] = [];
  const erros: string[] = [];

  const cabecalhosSensiveis = planilha.cabecalhos.filter((cab) =>
    COLUNAS_RECUSADAS.some((item) =>
      cab
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .toLowerCase()
        .includes(item.normalize("NFD").replace(/\p{M}/gu, "")),
    ),
  );
  if (cabecalhosSensiveis.length > 0) {
    avisos.push(
      "Colunas de CPF/CNPJ, endereço, telefone ou e-mail foram ignoradas. O MVP não importa esses dados.",
    );
  }

  planilha.linhas.forEach((linha, indice) => {
    const nome = valorPorAliases(linha, ALIAS_NOME);
    const numeroLinha = planilha.linhaCabecalho + indice + 2;
    if (!nome) {
      if (Object.values(linha).some((valor) => valor.trim())) {
        erros.push(`Linha ${numeroLinha}: falta o nome do cliente.`);
      }
      return;
    }

    itens.push({
      nome,
      codigoErp: valorPorAliases(linha, ALIAS_CODIGO) || null,
      cidade: valorPorAliases(linha, ALIAS_CIDADE) || null,
      uf: valorPorAliases(linha, ALIAS_UF) || null,
      nomeContato: valorPorAliases(linha, ALIAS_CONTATO) || null,
    });
  });

  if (itens.length === 0 && erros.length === 0) {
    erros.push("Nenhum cliente encontrado. Confira o cabeçalho da planilha.");
  }

  return { itens, avisos, erros };
}
