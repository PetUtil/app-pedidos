export const CLIENTE_ALFA_ID = "11111111-1111-4111-8111-111111111111";
export const CLIENTE_BETA_ID = "22222222-2222-4222-8222-222222222222";

export const PERFIL_ALFA_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa01";
export const PERFIL_BETA_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaa02";

export const COOKIE_DEMO = "petutil_portal_demo";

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
