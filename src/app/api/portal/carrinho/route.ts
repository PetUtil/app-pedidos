import { jsonErro, jsonNaoAutenticado, mensagemDeErro } from "@/lib/portal/resposta";
import { obterSessaoPortal } from "@/lib/portal/sessao";
import { obterCarrinho, salvarObservacaoCarrinho } from "@/lib/portal/servico";

export async function GET() {
  const sessao = await obterSessaoPortal();
  if (!sessao) return jsonNaoAutenticado();
  try {
    return Response.json(await obterCarrinho(sessao));
  } catch (erro) {
    return jsonErro(mensagemDeErro(erro), 500);
  }
}

export async function PATCH(request: Request) {
  const sessao = await obterSessaoPortal();
  if (!sessao) return jsonNaoAutenticado();
  const corpo = (await request.json().catch(() => null)) as
    | { observacaoGeral?: string }
    | null;
  try {
    await salvarObservacaoCarrinho(sessao, corpo?.observacaoGeral ?? "");
    return Response.json(await obterCarrinho(sessao));
  } catch (erro) {
    return jsonErro(mensagemDeErro(erro));
  }
}
