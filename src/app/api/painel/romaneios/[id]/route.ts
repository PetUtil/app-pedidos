import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { podeOperarRomaneios } from "@/lib/painel/permissoes";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { atualizarRomaneio, obterRomaneio } from "@/lib/romaneio/servico";
import { romaneioEdicaoSchema } from "@/lib/validacoes/romaneio";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const { id } = await context.params;
  try {
    const romaneio = await obterRomaneio(sessao, id);
    return Response.json({
      romaneio,
      podeOperar: podeOperarRomaneios(sessao.papel),
    });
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
  const corpo = await request.json().catch(() => null);
  const parsed = romaneioEdicaoSchema.safeParse(corpo);
  if (!parsed.success) {
    return jsonErroPainel(parsed.error.issues[0]?.message ?? "Dados inválidos.");
  }
  try {
    const romaneio = await atualizarRomaneio(sessao, id, parsed.data);
    return Response.json({ romaneio, podeOperar: true });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
