import {
  jsonNaoAutenticadoPainel,
  jsonErroPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { listarFilaProducao } from "@/lib/producao/servico";

export async function GET() {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  try {
    const pedidos = await listarFilaProducao(sessao);
    return Response.json({ pedidos });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
