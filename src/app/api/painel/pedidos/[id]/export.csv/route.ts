import { gerarCsvFichaErp } from "@/lib/painel/ficha";
import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { obterFichaErp } from "@/lib/painel/servico";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  const { id } = await context.params;
  try {
    const ficha = await obterFichaErp(sessao, id);
    const csv = gerarCsvFichaErp(ficha);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${ficha.numero}-erp.csv"`,
      },
    });
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
