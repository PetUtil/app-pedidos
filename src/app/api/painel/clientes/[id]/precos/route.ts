import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import {
  listarPrecosClientePainel,
  salvarPrecoClientePainel,
} from "@/lib/painel/servico";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const { id } = await context.params;
  try {
    return Response.json({ precos: await listarPrecosClientePainel(sessao, id) });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const { id } = await context.params;
  const corpo = (await request.json().catch(() => null)) as {
    produtoId?: string;
    precoNegociado?: number | null;
  } | null;
  if (!corpo?.produtoId) {
    return jsonErroPainel("Informe o produto.");
  }
  try {
    const preco = await salvarPrecoClientePainel(
      sessao,
      id,
      corpo.produtoId,
      corpo.precoNegociado ?? null,
    );
    return Response.json({ preco });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
