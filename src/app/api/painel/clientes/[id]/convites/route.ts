import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { gerarConvitePainel, listarConvitesPainel } from "@/lib/painel/servico";

function origemDaRequisicao(request: Request) {
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const { id } = await context.params;
  try {
    return Response.json({
      convites: await listarConvitesPainel(sessao, id, origemDaRequisicao(request)),
    });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const { id } = await context.params;
  const corpo = (await request.json().catch(() => null)) as { email?: string } | null;
  try {
    const convite = await gerarConvitePainel(
      sessao,
      id,
      corpo?.email ?? "",
      origemDaRequisicao(request),
    );
    return Response.json({ convite });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
