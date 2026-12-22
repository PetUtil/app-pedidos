import { financeiroClienteSchema } from "@/lib/validacoes/financeiro";
import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import {
  atualizarFinanceiroCliente,
  obterResumoClienteFinanceiro,
} from "@/lib/financeiro/servico";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const { id } = await context.params;
  try {
    const resumo = await obterResumoClienteFinanceiro(sessao, id);
    return Response.json({ resumo });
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
  const parsed = financeiroClienteSchema.safeParse(corpo);
  if (!parsed.success) {
    return jsonErroPainel(parsed.error.issues[0]?.message ?? "Dados inválidos.");
  }
  try {
    const cliente = await atualizarFinanceiroCliente(sessao, id, parsed.data);
    return Response.json({ cliente });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
