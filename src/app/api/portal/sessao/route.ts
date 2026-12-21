import { modoDemoAtivo } from "@/lib/ambiente";
import { obterSessaoPortal } from "@/lib/portal/sessao";

export async function GET() {
  const sessao = await obterSessaoPortal();
  return Response.json({
    autenticado: Boolean(sessao),
    modoDemo: modoDemoAtivo(),
    sessao,
  });
}
