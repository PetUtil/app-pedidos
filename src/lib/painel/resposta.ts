export function jsonErroPainel(mensagem: string, status = 400) {
  return Response.json({ erro: "requisicao_invalida", mensagem }, { status });
}

export function jsonNaoAutenticadoPainel() {
  return Response.json(
    { erro: "nao_autenticado", mensagem: "É preciso entrar no painel interno." },
    { status: 401 },
  );
}

export function jsonSemPermissao(mensagem = "Sem permissão para esta ação.") {
  return Response.json({ erro: "sem_permissao", mensagem }, { status: 403 });
}

export function statusDeErro(erro: unknown): number {
  if (erro && typeof erro === "object" && "status" in erro) {
    const status = Number((erro as { status: number }).status);
    if (status >= 400 && status < 600) return status;
  }
  return 400;
}

export function mensagemDeErroPainel(erro: unknown): string {
  if (erro instanceof Error && erro.message) {
    return erro.message;
  }
  return "Não foi possível concluir a ação.";
}
