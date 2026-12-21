import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { atualizarProdutoPainel } from "@/lib/painel/servico";
import type { StatusSaneamento } from "@/lib/demo/catalogo";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const { id } = await context.params;
  const corpo = (await request.json().catch(() => null)) as {
    nomeComercial?: string;
    categoria?: string;
    multiploMinimo?: number;
    precoBalcao?: number;
    statusSaneamento?: StatusSaneamento;
    publicado?: boolean;
  } | null;
  try {
    const produto = await atualizarProdutoPainel(sessao, id, corpo ?? {});
    return Response.json({ produto });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
