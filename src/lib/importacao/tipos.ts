export type LinhaPlanilha = Record<string, string>;

export type PlanilhaLida = {
  cabecalhos: string[];
  linhas: LinhaPlanilha[];
  linhaCabecalho: number;
};

export type ProdutoImportado = {
  referencia: string;
  descricao: string;
  unidade: string;
  precoVenda: number | null;
};

export type ClienteImportado = {
  nome: string;
  codigoErp: string | null;
  cidade: string | null;
  uf: string | null;
  nomeContato: string | null;
};

export type ResultadoImportacao<T> = {
  itens: T[];
  avisos: string[];
  erros: string[];
};
