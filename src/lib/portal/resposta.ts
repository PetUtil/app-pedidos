export function jsonErro(mensagem: string, status = 400) {
  return Response.json({ erro: "requisicao_invalida", mensagem }, { status });
}

export function jsonNaoAutenticado() {
  return Response.json(
    { erro: "nao_autenticado", mensagem: "É preciso entrar no portal." },
    { status: 401 },
  );
}

export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof Error && erro.message) {
    return erro.message;
  }
  return "Não foi possível concluir a ação.";
}
