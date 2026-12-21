import { formatarMoeda } from "@/lib/moeda";
import type { FichaErp } from "@/lib/painel/tipos";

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

export function gerarCsvFichaErp(ficha: FichaErp): string {
  const cabecalho = [
    "Pedido",
    "Cliente",
    "Codigo_Cliente_ERP",
    "Prioridade",
    "Data",
    "Linha",
    "Referencia",
    "Descricao_ERP",
    "Quantidade",
    "Unidade",
    "Preco_Unitario",
    "Subtotal",
    "Observacao",
  ];

  const linhas = ficha.itens.map((item, indice) =>
    [
      ficha.numero,
      ficha.clienteNome,
      ficha.clienteCodigoErp ?? "",
      ficha.prioridadeEntrega ?? "",
      ficha.data,
      indice + 1,
      item.referencia,
      item.descricaoErp,
      item.quantidade,
      item.unidade,
      decimalBr(item.precoUnitarioAplicado),
      decimalBr(item.subtotal),
      item.observacao ?? "",
    ]
      .map(csvCampo)
      .join(";"),
  );

  const total = [
    ficha.numero,
    ficha.clienteNome,
    ficha.clienteCodigoErp ?? "",
    ficha.prioridadeEntrega ?? "",
    ficha.data,
    "",
    "",
    "TOTAL",
    "",
    "",
    "",
    decimalBr(ficha.valorTotal),
    "",
  ]
    .map(csvCampo)
    .join(";");

  return `\uFEFF${[cabecalho.join(";"), ...linhas, total].join("\r\n")}\r\n`;
}

export function rotuloPrioridade(valor: string | null | undefined): string {
  if (valor === "alta") return "Alta";
  if (valor === "urgente") return "Urgente";
  if (valor === "normal") return "Normal";
  return valor?.trim() || "Não definida";
}

export function formatarMoedaFicha(valor: number): string {
  return formatarMoeda(valor);
}
