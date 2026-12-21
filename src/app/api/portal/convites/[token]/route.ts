import { jsonErro } from "@/lib/portal/resposta";
import { obterConvite } from "@/lib/portal/servico";

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const convite = await obterConvite(token);
  if (!convite) {
    return jsonErro("Convite inválido.", 404);
  }
  if (convite.expirado) {
    return jsonErro("Convite expirado. Peça um novo à Pet Util.", 410);
  }
  if (convite.usado) {
    return jsonErro("Este convite já foi usado. Peça um novo à Pet Util.", 409);
  }
  return Response.json({ convite });
}
