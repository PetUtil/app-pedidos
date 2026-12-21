import { pedidoLancamentoErpSchema } from "@/lib/validacoes/pedido";
import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { marcarLancadoErp } from "@/lib/painel/servico";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const { id } = await context.params;
  const corpo = (await request.json().catch(() => null)) as { referenciaErp?: string } | null;
  const parsed = pedidoLancamentoErpSchema.safeParse({
    pedidoId: id,
    referenciaErp: corpo?.referenciaErp,
  });
  if (!parsed.success) {
    return jsonErroPainel(parsed.error.issues[0]?.message ?? "Dados inválidos.");
  }
  try {
    const pedido = await marcarLancadoErp(sessao, id, parsed.data.referenciaErp);
    return Response.json({ pedido });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
