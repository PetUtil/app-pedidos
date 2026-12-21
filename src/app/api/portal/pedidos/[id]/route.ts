import { jsonErro, jsonNaoAutenticado, mensagemDeErro } from "@/lib/portal/resposta";
import { obterSessaoPortal } from "@/lib/portal/sessao";
import { obterPedido } from "@/lib/portal/servico";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPortal();
  if (!sessao) return jsonNaoAutenticado();
  const { id } = await context.params;
  try {
    const pedido = await obterPedido(sessao, id);
    if (!pedido) {
      return jsonErro("Pedido não encontrado.", 404);
    }
    return Response.json({ pedido });
  } catch (erro) {
    return jsonErro(mensagemDeErro(erro), 500);
  }
}
