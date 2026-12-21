/** Papéis do sistema, gravados em `perfis.papel`. */
export const PAPEIS = [
  "dono",
  "financeiro",
  "producao",
  "equipe",
  "cliente",
] as const;

export type Papel = (typeof PAPEIS)[number];

export const PAPEIS_INTERNOS = [
  "dono",
  "financeiro",
  "producao",
  "equipe",
] as const;

export type PapelInterno = (typeof PAPEIS_INTERNOS)[number];

export function ehPapelInterno(papel: string): papel is PapelInterno {
  return (PAPEIS_INTERNOS as readonly string[]).includes(papel);
}
