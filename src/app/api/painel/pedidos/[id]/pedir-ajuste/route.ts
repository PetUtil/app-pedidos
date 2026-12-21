import { pedidoAjusteSchema } from "@/lib/validacoes/pedido";
import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { pedirAjustePedido } from "@/lib/painel/servico";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const { id } = await context.params;
  const corpo = (await request.json().catch(() => null)) as { motivo?: string } | null;
  const parsed = pedidoAjusteSchema.safeParse({ pedidoId: id, motivo: corpo?.motivo });
  if (!parsed.success) {
    return jsonErroPainel(parsed.error.issues[0]?.message ?? "Informe o que o cliente precisa ajustar.");
  }
  try {
    const pedido = await pedirAjustePedido(sessao, id, parsed.data.motivo);
    return Response.json({ pedido });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
