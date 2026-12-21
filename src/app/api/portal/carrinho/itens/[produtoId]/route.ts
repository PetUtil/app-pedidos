import { jsonErro, jsonNaoAutenticado, mensagemDeErro } from "@/lib/portal/resposta";
import { obterSessaoPortal } from "@/lib/portal/sessao";
import { atualizarItemCarrinho, removerItemCarrinho } from "@/lib/portal/servico";

export async function PUT(
  request: Request,
  context: { params: Promise<{ produtoId: string }> },
) {
  const sessao = await obterSessaoPortal();
  if (!sessao) return jsonNaoAutenticado();
  const { produtoId } = await context.params;
  const corpo = (await request.json().catch(() => null)) as
    | { quantidade?: number; observacao?: string }
    | null;

  try {
    const carrinho = await atualizarItemCarrinho(
      sessao,
      produtoId,
      Number(corpo?.quantidade),
      corpo?.observacao,
    );
    return Response.json(carrinho);
  } catch (erro) {
    return jsonErro(mensagemDeErro(erro));
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ produtoId: string }> },
) {
  const sessao = await obterSessaoPortal();
  if (!sessao) return jsonNaoAutenticado();
  const { produtoId } = await context.params;
  try {
    return Response.json(await removerItemCarrinho(sessao, produtoId));
  } catch (erro) {
    return jsonErro(mensagemDeErro(erro));
  }
}
