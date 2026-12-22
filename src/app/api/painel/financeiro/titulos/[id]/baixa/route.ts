import { baixaTituloSchema } from "@/lib/validacoes/financeiro";
import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { baixarTitulo } from "@/lib/financeiro/servico";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const { id } = await context.params;
  const corpo = await request.json().catch(() => null);
  const parsed = baixaTituloSchema.safeParse(corpo);
  if (!parsed.success) {
    return jsonErroPainel(parsed.error.issues[0]?.message ?? "Dados inválidos.");
  }
  try {
    const titulo = await baixarTitulo(sessao, id, parsed.data);
    return Response.json({ titulo });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
