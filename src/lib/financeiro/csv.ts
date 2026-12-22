import type { TituloReceber } from "@/lib/financeiro/tipos";

function csvCampo(valor: string | number | null | undefined): string {
  const texto = valor == null ? "" : String(valor);
  if (/[;"\n]/.test(texto)) {
    return `"${texto.replace(/"/g, '""')}"`;
  }
  return texto;
}

function decimalBr(valor: number): string {
  return valor.toFixed(2).replace(".", ",");
}

export function gerarCsvFinanceiro(titulos: TituloReceber[]): string {
  const cabecalho = [
    "Titulo",
    "Pedido",
    "Cliente",
    "Codigo_Cliente_ERP",
    "Parcela",
    "Total_Parcelas",
    "Valor",
    "Vencimento",
    "Pagamento",
    "Forma_Pagamento",
    "Status",
    "Vencido",
    "Observacao",
  ];

  const linhas = titulos.map((titulo) =>
    [
      titulo.id,
      titulo.pedidoNumero,
      titulo.clienteNome,
      titulo.clienteCodigoErp ?? "",
      titulo.numeroParcela,
      titulo.totalParcelas,
      decimalBr(titulo.valor),
      titulo.dataVencimento,
      titulo.dataPagamento ?? "",
      titulo.formaPagamento ?? "",
      titulo.vencido ? "vencido" : titulo.status,
      titulo.vencido ? "sim" : "nao",
      titulo.observacao ?? "",
    ]
      .map(csvCampo)
      .join(";"),
  );

  return `\uFEFF${[cabecalho.join(";"), ...linhas].join("\r\n")}\r\n`;
}
