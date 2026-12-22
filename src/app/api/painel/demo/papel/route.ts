import { modoDemoAtivo } from "@/lib/ambiente";
import { jsonErroPainel } from "@/lib/painel/resposta";
import { gravarSessaoPainelDemo } from "@/lib/painel/sessao";

export async function POST(request: Request) {
  if (!modoDemoAtivo()) {
    return jsonErroPainel("O modo de demonstração está desligado.", 403);
  }
  const corpo = (await request.json().catch(() => null)) as { papel?: string } | null;
  if (corpo?.papel !== "dono" && corpo?.papel !== "financeiro" && corpo?.papel !== "producao") {
    return jsonErroPainel("Escolha o papel dono, financeiro ou produção.");
  }
  await gravarSessaoPainelDemo(corpo.papel);
  return Response.json({ ok: true, papel: corpo.papel });
}
