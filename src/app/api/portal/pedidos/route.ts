import { jsonErro, jsonNaoAutenticado, mensagemDeErro } from "@/lib/portal/resposta";
import { obterSessaoPortal } from "@/lib/portal/sessao";
import { enviarPedido, listarPedidos } from "@/lib/portal/servico";

export async function GET() {
  const sessao = await obterSessaoPortal();
  if (!sessao) return jsonNaoAutenticado();
  try {
    return Response.json({ pedidos: await listarPedidos(sessao) });
  } catch (erro) {
    return jsonErro(mensagemDeErro(erro), 500);
  }
}

export async function POST(request: Request) {
  const sessao = await obterSessaoPortal();
  if (!sessao) return jsonNaoAutenticado();

  const chave = request.headers.get("Idempotency-Key") ?? "";
  const corpo = (await request.json().catch(() => null)) as
    | { observacaoGeral?: string }
    | null;

  if (chave.trim().length < 8) {
    return jsonErro("A chave de envio é obrigatória.");
  }

  try {
    const pedido = await enviarPedido(sessao, chave.trim(), corpo?.observacaoGeral);
    return Response.json({ pedido });
  } catch (erro) {
    return jsonErro(mensagemDeErro(erro));
  }
}
