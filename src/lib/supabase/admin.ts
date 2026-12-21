import { createClient } from "@supabase/supabase-js";

/**
 * Cliente com a chave de serviço. Só pode ser usado no servidor.
 * Ignora RLS; use apenas em rotinas internas bem controladas.
 */
export function criarClienteAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !chave) {
    throw new Error(
      "Faltam NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY.",
    );
  }

  return createClient(url, chave, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
