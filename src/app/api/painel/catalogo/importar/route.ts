import {
  jsonErroPainel,
  jsonNaoAutenticadoPainel,
  mensagemDeErroPainel,
  statusDeErro,
} from "@/lib/painel/resposta";
import { obterSessaoPainel } from "@/lib/painel/sessao";
import { importarCatalogoPainel } from "@/lib/painel/servico";

export async function POST(request: Request) {
  const sessao = await obterSessaoPainel();
  if (!sessao) return jsonNaoAutenticadoPainel();
  try {
    const form = await request.formData();
    const arquivo = form.get("arquivo");
    if (!(arquivo instanceof File)) {
      return jsonErroPainel("Envie um arquivo CSV, XLSX ou XLS.");
    }
    const bytes = new Uint8Array(await arquivo.arrayBuffer());
    const resultado = await importarCatalogoPainel(sessao, bytes, arquivo.name);
    return Response.json(resultado);
  } catch (erro) {
    return jsonErroPainel(mensagemDeErroPainel(erro), statusDeErro(erro));
  }
}
