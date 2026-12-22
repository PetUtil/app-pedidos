import { gerarParcelasSchema } from "@/lib/validacoes/financeiro";
import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { gerarParcelasPedido } from "@/lib/financeiro/servico";

export async function POST(request: Request) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const corpo = await request.json().catch(() => null);
  const parsed = gerarParcelasSchema.safeParse(corpo);
  if (!parsed.success) {
    return jsonErroPainel(parsed.error.issues[0]?.message ?? "Dados inválidos.");
  }
  try {
    const titulos = await gerarParcelasPedido(
      sessao,
      parsed.data.pedidoId,
      parsed.data.plano,
    );
    return Response.json({ titulos });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
