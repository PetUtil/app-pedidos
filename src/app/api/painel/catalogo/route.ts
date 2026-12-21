import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { listarCatalogoPainel } from "@/lib/painel/servico";

export async function GET(request: Request) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const busca = new URL(request.url).searchParams.get("busca") ?? undefined;
  try {
    return Response.json({ produtos: await listarCatalogoPainel(sessao, busca) });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
