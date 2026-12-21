import { jsonNaoAutenticado, mensagemDeErro, jsonErro } from "@/lib/portal/resposta";
import { obterSessaoPortal } from "@/lib/portal/sessao";
import { listarCatalogo, listarCategorias } from "@/lib/portal/servico";

export async function GET(request: Request) {
  const sessao = await obterSessaoPortal();
  if (!sessao) {
    return jsonNaoAutenticado();
  }

  const url = new URL(request.url);
  try {
    const [produtos, categorias] = await Promise.all([
      listarCatalogo(sessao, {
        busca: url.searchParams.get("q") ?? undefined,
        categoria: url.searchParams.get("categoria") ?? undefined,
      }),
      listarCategorias(sessao),
    ]);

    return Response.json({
      produtos,
      categorias,
      cliente: { id: sessao.clienteId, nome: sessao.clienteNome },
    });
  } catch (erro) {
    return jsonErro(mensagemDeErro(erro), 500);
  }
}
