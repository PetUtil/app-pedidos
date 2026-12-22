import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { podeOperarRomaneios } from "@/lib/painel/permissoes";
import {
  criarRomaneio,
  listarPedidosProntosEmbarque,
  listarRomaneios,
} from "@/lib/romaneio/servico";
import { romaneioCriacaoSchema } from "@/lib/validacoes/romaneio";

export async function GET() {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  try {
    const [pedidosProntos, romaneios] = await Promise.all([
      listarPedidosProntosEmbarque(sessao),
      listarRomaneios(sessao),
    ]);
    return Response.json({
      pedidosProntos,
      romaneios,
      podeOperar: podeOperarRomaneios(sessao.papel),
    });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}

export async function POST(request: Request) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const corpo = await request.json().catch(() => null);
  const parsed = romaneioCriacaoSchema.safeParse(corpo);
  if (!parsed.success) {
    return jsonErroPainel(parsed.error.issues[0]?.message ?? "Dados inválidos.");
  }
  try {
    const romaneio = await criarRomaneio(sessao, parsed.data);
    return Response.json({ romaneio });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
