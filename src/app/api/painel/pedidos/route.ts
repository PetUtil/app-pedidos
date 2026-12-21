import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { listarFila } from "@/lib/painel/servico";

export async function GET(request: Request) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const url = new URL(request.url);
  try {
    const pedidos = await listarFila(sessao, {
      status: url.searchParams.get("status") ?? undefined,
      busca: url.searchParams.get("busca") ?? undefined,
    });
    return Response.json({ pedidos });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
