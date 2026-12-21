import { modoDemoAtivo } from "@/lib/ambiente";
import { jsonErro, mensagemDeErro } from "@/lib/portal/resposta";
import { gravarSessaoDemo } from "@/lib/portal/sessao";
import { ativarConvite } from "@/lib/portal/servico";

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const corpo = (await request.json().catch(() => null)) as
    | { senha?: string; aceitouTermos?: boolean }
    | null;

  try {
    const cliente = await ativarConvite({
      token,
      senha: corpo?.senha ?? "",
      aceitouTermos: corpo?.aceitouTermos === true,
    });
    if (modoDemoAtivo() && cliente && "codigo" in cliente) {
      await gravarSessaoDemo(cliente.codigo);
    }
    return Response.json({ ok: true });
  } catch (erro) {
    return jsonErro(mensagemDeErro(erro));
  }
}
