import { modoDemoAtivo } from "@/lib/ambiente";
import { obterSessaoPainel } from "@/lib/painel/sessao";

export async function GET() {
  const sessao = await obterSessaoPainel();
  return Response.json({
    autenticado: Boolean(sessao),
    modoDemo: modoDemoAtivo(),
    sessao,
  });
}
