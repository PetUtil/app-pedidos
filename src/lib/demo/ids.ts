export const CLIENTE_ALFA_ID = "11111111-1111-4111-8111-111111111111";
export const CLIENTE_BETA_ID = "22222222-2222-4222-8222-222222222222";

export const PERFIL_ALFA_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01";
export const PERFIL_BETA_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02";

export const COOKIE_DEMO = "petutil_portal_demo";
export const COOKIE_PAINEL_DEMO = "petutil_painel_demo";

export const PERFIL_DONO_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb01";
export const PERFIL_FINANCEIRO_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb02";
export const PERFIL_PRODUCAO_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbb03";

export type PapelPainelDemo = "dono" | "financeiro" | "producao";

export const USUARIOS_PAINEL_DEMO = {
  dono: {
    papel: "dono" as const,
    id: PERFIL_DONO_ID,
    nome: "Karlen (teste)",
    email: "karlen.teste@exemplo.teste",
  },
  financeiro: {
    papel: "financeiro" as const,
    id: PERFIL_FINANCEIRO_ID,
    nome: "Remerson (teste)",
    email: "remerson.teste@exemplo.teste",
  },
  producao: {
    papel: "producao" as const,
    id: PERFIL_PRODUCAO_ID,
    nome: "Carlos e Dú (teste)",
    email: "producao.teste@exemplo.teste",
  },
};

export function usuarioPainelPorPapel(papel: string) {
  if (papel === "dono" || papel === "financeiro" || papel === "producao") {
    return USUARIOS_PAINEL_DEMO[papel];
  }
  return null;
}

export type ClienteDemoCodigo = "alfa" | "beta";

export const CLIENTES_DEMO = {
  alfa: {
    codigo: "alfa" as const,
    id: CLIENTE_ALFA_ID,
    perfilId: PERFIL_ALFA_ID,
    nome: "Cliente Fictício Alfa Ltda",
    email: "contato.alfa@exemplo.teste",
    senha: "Teste@1234",
  },
  beta: {
    codigo: "beta" as const,
    id: CLIENTE_BETA_ID,
    perfilId: PERFIL_BETA_ID,
    nome: "Cliente Fictício Beta ME",
    email: "contato.beta@exemplo.teste",
    senha: "Teste@1234",
  },
};

export function clientePorCodigo(codigo: string) {
  if (codigo === "alfa" || codigo === "beta") {
    return CLIENTES_DEMO[codigo];
  }
  return null;
}

export function clientePorEmail(email: string) {
  const alvo = email.trim().toLowerCase();
  return (
    Object.values(CLIENTES_DEMO).find((item) => item.email === alvo) ?? null
  );
}

export function clientePorId(id: string) {
  return Object.values(CLIENTES_DEMO).find((item) => item.id === id) ?? null;
}

/** UUID estável a partir da referência, para o catálogo demo. */
export function idProdutoDaReferencia(referencia: string): string {
  let hash = 2166136261;
  for (let i = 0; i < referencia.length; i += 1) {
    hash ^= referencia.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const hex = (hash >>> 0).toString(16).padStart(8, "0");
  const extra = Buffer.from(referencia).toString("hex").slice(0, 4).padStart(4, "0");
  return `dddddddd-dddd-4ddd-8ddd-${hex}${extra}`;
}
