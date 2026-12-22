import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { obterResumoClienteFinanceiro } from "@/lib/financeiro/servico";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const { id } = await context.params;
  const valor = Number(new URL(request.url).searchParams.get("valorPedido") ?? "0");
  try {
    const resumo = await obterResumoClienteFinanceiro(
      sessao,
      id,
      Number.isFinite(valor) ? valor : 0,
    );
    return Response.json({ resumo });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
