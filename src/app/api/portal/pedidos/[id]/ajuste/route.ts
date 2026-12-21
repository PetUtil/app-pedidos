import { pedidoReenvioAjusteSchema } from "@/lib/validacoes/pedido";
import { jsonErro, jsonNaoAutenticado, mensagemDeErro } from "@/lib/portal/resposta";
import { obterSessaoPortal } from "@/lib/portal/sessao";
import { reenviarPedidoAjustado } from "@/lib/portal/servico";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPortal();
  if (!sessao) return jsonNaoAutenticado();
  const { id } = await context.params;
  const corpo = await request.json().catch(() => null);
  const parsed = pedidoReenvioAjusteSchema.safeParse(corpo);
  if (!parsed.success) {
    return jsonErro(parsed.error.issues[0]?.message ?? "Dados inválidos.");
  }
  try {
    const pedido = await reenviarPedidoAjustado(sessao, id, parsed.data);
    return Response.json({ pedido });
  } catch (erro) {
    return jsonErro(mensagemDeErro(erro));
  }
}
