import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { listarPainelFinanceiro } from "@/lib/financeiro/servico";

export async function GET(request: Request) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const url = new URL(request.url);
  try {
    const painel = await listarPainelFinanceiro(sessao, {
      periodo: url.searchParams.get("periodo") ?? undefined,
      clienteId: url.searchParams.get("clienteId") ?? undefined,
      statusTitulo: url.searchParams.get("statusTitulo") ?? undefined,
    });
    return Response.json(painel);
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
