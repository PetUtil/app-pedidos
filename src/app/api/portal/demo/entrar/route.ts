import { modoDemoAtivo } from "@/lib/ambiente";
import { clientePorCodigo } from "@/lib/demo/ids";
import { jsonErro } from "@/lib/portal/resposta";
import { gravarSessaoDemo } from "@/lib/portal/sessao";

export async function POST(request: Request) {
  if (!modoDemoAtivo()) {
    return jsonErro("O modo de demonstração está desligado.", 403);
  }

  const corpo = (await request.json().catch(() => null)) as
    | { cliente?: string }
    | null;
  const cliente = clientePorCodigo(corpo?.cliente ?? "");
  if (!cliente) {
    return jsonErro("Escolha o Cliente Fictício Alfa ou o Cliente Fictício Beta.");
  }

  await gravarSessaoDemo(cliente.codigo);
  return Response.json({
    ok: true,
    cliente: { id: cliente.id, nome: cliente.nome, codigo: cliente.codigo },
  });
}
