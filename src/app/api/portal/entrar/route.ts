import { modoDemoAtivo } from "@/lib/ambiente";
import { jsonErro, mensagemDeErro } from "@/lib/portal/resposta";
import { gravarSessaoDemo } from "@/lib/portal/sessao";
import { entrarComSenha } from "@/lib/portal/servico";

export async function POST(request: Request) {
  const corpo = (await request.json().catch(() => null)) as
    | { email?: string; senha?: string }
    | null;

  if (!corpo?.email || !corpo.senha) {
    return jsonErro("Informe e-mail e senha.");
  }

  try {
    const cliente = await entrarComSenha(corpo.email, corpo.senha);
    if (modoDemoAtivo() && cliente) {
      await gravarSessaoDemo(cliente.codigo);
    }
    return Response.json({ ok: true });
  } catch (erro) {
    return jsonErro(mensagemDeErro(erro), 401);
  }
}
