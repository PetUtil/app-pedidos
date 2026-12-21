import { jsonErro, jsonNaoAutenticado, mensagemDeErro } from "@/lib/portal/resposta";
import { obterSessaoPortal } from "@/lib/portal/sessao";
import { repetirPedido } from "@/lib/portal/servico";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPortal();
  if (!sessao) return jsonNaoAutenticado();
  const { id } = await context.params;
  const url = new URL(request.url);
  const modo = url.searchParams.get("modo") === "juntar" ? "juntar" : "substituir";

  try {
    const resultado = await repetirPedido(sessao, id, modo);
    return Response.json(resultado);
  } catch (erro) {
    return jsonErro(mensagemDeErro(erro), 404);
  }
}
