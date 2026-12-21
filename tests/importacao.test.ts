import { describe, expect, it } from "vitest";
import {
  escreverXlsSimples,
  escreverXlsxSimples,
  importarClientesDePlanilha,
  importarProdutosDePlanilha,
  lerCsvComoMatriz,
} from "@/lib/importacao";

const csvProdutos = `Produto,Descrição,Unidade
T-100,PORTAO FICTICIO BRANCO,UNIDADE
T-200,VARAL FICTICIO PRETO,UNIDADE
`;

const csvProdutosErp = `Referencia;Descricao;Unidade;Estoque;Preco_Venda;Preco_Custo
T-300;GRADE FICTICIA;UNIDADE;-10;89,90;40,00
`;

const csvComPrecoRealFormato = `Produto,Descrição,Unidade,Preço de venda (R$),Estoque
T-400,CESTO FICTICIO,UNIDADE,"32,50",15
`;

describe("importação de CSV", () => {
  it("lê produtos no formato Produto, Descrição, Unidade", () => {
    const resultado = importarProdutosDePlanilha(
      new TextEncoder().encode(csvProdutos),
      "produtos.csv",
    );
    expect(resultado.erros).toEqual([]);
    expect(resultado.itens).toHaveLength(2);
    expect(resultado.itens[0]?.referencia).toBe("T-100");
    expect(resultado.itens[0]?.descricao).toBe("PORTAO FICTICIO BRANCO");
  });

  it("aceita Referencia/Descricao e ignora estoque e custo na exposição", () => {
    const resultado = importarProdutosDePlanilha(
      new TextEncoder().encode(csvProdutosErp),
      "produtos-erp.csv",
    );
    expect(resultado.itens[0]?.referencia).toBe("T-300");
    expect(resultado.itens[0]?.precoVenda).toBe(89.9);
    expect(resultado.itens[0]).not.toHaveProperty("estoque");
    expect(resultado.itens[0]).not.toHaveProperty("precoCusto");
  });

  it("lê preço de venda opcional no formato brasileiro", () => {
    const resultado = importarProdutosDePlanilha(
      new TextEncoder().encode(csvComPrecoRealFormato),
      "precos.csv",
    );
    expect(resultado.itens[0]?.precoVenda).toBe(32.5);
  });

  it("lê CSV com BOM e ponto e vírgula", () => {
    const matriz = lerCsvComoMatriz("\uFEFFProduto;Descrição\nT-1;ITEM");
    expect(matriz[0]?.[0]).toBe("Produto");
    expect(matriz[1]?.[1]).toBe("ITEM");
  });
});

describe("importação de Excel", () => {
  it("lê produtos em .xlsx fictício", () => {
    const bytes = escreverXlsxSimples([
      ["Produto", "Descrição", "Unidade"],
      ["T-500", "PORTAO XLSX FICTICIO", "UNIDADE"],
    ]);
    const resultado = importarProdutosDePlanilha(bytes, "produtos.xlsx");
    expect(resultado.erros).toEqual([]);
    expect(resultado.itens[0]?.referencia).toBe("T-500");
    expect(resultado.itens[0]?.descricao).toBe("PORTAO XLSX FICTICIO");
  });

  it("lê produtos em .xls fictício", () => {
    const bytes = escreverXlsSimples([
      ["Referencia", "Descricao", "Unidade"],
      ["T-600", "VARAL XLS FICTICIO", "PECA"],
    ]);
    const resultado = importarProdutosDePlanilha(bytes, "produtos.xls");
    expect(resultado.itens[0]?.referencia).toBe("T-600");
    expect(resultado.itens[0]?.unidade).toBe("PECA");
  });

  it("lê clientes com linha de título acima do cabeçalho", () => {
    const bytes = escreverXlsxSimples([
      ["Relatório de Cliente"],
      ["Codigo", "Nome", "Cidade", "UF", "CNPJ"],
      ["C-01", "Cliente Fictício Gama Ltda", "Cidade Exemplo", "SP", "00.000.000/0000-00"],
    ]);
    const resultado = importarClientesDePlanilha(bytes, "clientes.xlsx");
    expect(resultado.itens).toHaveLength(1);
    expect(resultado.itens[0]?.nome).toBe("Cliente Fictício Gama Ltda");
    expect(resultado.itens[0]?.codigoErp).toBe("C-01");
    expect(resultado.avisos.join(" ")).toMatch(/CNPJ|CPF/i);
    expect(JSON.stringify(resultado.itens)).not.toContain("00.000.000");
  });
});
