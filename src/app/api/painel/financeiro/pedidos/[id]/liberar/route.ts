import { liberacaoFinanceiraSchema } from "@/lib/validacoes/financeiro";
import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { liberarPedidoFinanceiro } from "@/lib/financeiro/servico";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const { id } = await context.params;
  const corpo = await request.json().catch(() => ({}));
  const parsed = liberacaoFinanceiraSchema.safeParse(corpo ?? {});
  if (!parsed.success) {
    return jsonErroPainel(parsed.error.issues[0]?.message ?? "Dados inválidos.");
  }
  try {
    const pedido = await liberarPedidoFinanceiro(sessao, id, parsed.data.observacao);
    return Response.json({ pedido });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
