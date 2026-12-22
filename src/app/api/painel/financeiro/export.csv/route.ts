import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { exportarCsvFinanceiro } from "@/lib/financeiro/servico";

export async function GET(request: Request) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const url = new URL(request.url);
  try {
    const csv = await exportarCsvFinanceiro(sessao, {
      periodo: url.searchParams.get("periodo") ?? undefined,
      clienteId: url.searchParams.get("clienteId") ?? undefined,
      statusTitulo: url.searchParams.get("statusTitulo") ?? undefined,
    });
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="financeiro-titulos.csv"',
      },
    });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
