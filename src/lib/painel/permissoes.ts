import type { PapelInterno } from "@/lib/papeis";

export function podeVerFila(papel: PapelInterno): boolean {
  return papel === "dono" || papel === "financeiro" || papel === "equipe" || papel === "producao";
}

/** Chão de fábrica: Carlos, Dú e o dono. */
export function podeOperarProducao(papel: PapelInterno): boolean {
  return papel === "dono" || papel === "producao";
}

/** Consulta e impressão do romaneio. O cliente nunca entra aqui. */
export function podeVerRomaneios(papel: PapelInterno): boolean {
  return papel === "dono" || papel === "producao" || papel === "financeiro";
}

/** Montar, editar e expedir carga. */
export function podeOperarRomaneios(papel: PapelInterno): boolean {
  return papel === "dono" || papel === "producao";
}

export function podeValidarPedido(papel: PapelInterno): boolean {
  return papel === "dono";
}

export function podeMarcarErp(papel: PapelInterno): boolean {
  return papel === "dono" || papel === "financeiro";
}

export function podeGerirCatalogo(papel: PapelInterno): boolean {
  return papel === "dono" || papel === "equipe";
}

export function podeGerirClientes(papel: PapelInterno): boolean {
  return papel === "dono" || papel === "equipe";
}

export function podeVerCatalogo(papel: PapelInterno): boolean {
  return podeGerirCatalogo(papel) || papel === "financeiro";
}

export function podeVerClientes(papel: PapelInterno): boolean {
  return podeGerirClientes(papel) || papel === "financeiro";
}

export function podeVerFinanceiro(papel: PapelInterno): boolean {
  return papel === "dono" || papel === "financeiro";
}

export function podeGerirFinanceiro(papel: PapelInterno): boolean {
  return papel === "dono" || papel === "financeiro";
}

export function exigirPermissao(condicao: boolean, mensagem: string) {
  if (!condicao) {
    const erro = new Error(mensagem) as Error & { status: number };
    erro.status = 403;
    throw erro;
  }
}
