function preenchido(valor: string | undefined): valor is string {
  return Boolean(valor && valor.trim() && !valor.includes("seu-projeto") && !valor.includes("exemplo"));
}

/** Verdadeiro quando URL e chave anônima do Supabase parecem reais. */
export function supabaseConfigurado(): boolean {
  return (
    preenchido(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    preenchido(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

/**
 * Modo de demonstração: dados fictícios locais.
 * Liga sozinho quando o Supabase não está configurado, ou com PORTAL_MODO_DEMO=true.
 */
export function modoDemoAtivo(): boolean {
  if (process.env.PORTAL_MODO_DEMO === "true") {
    return true;
  }
  if (process.env.PORTAL_MODO_DEMO === "false" && supabaseConfigurado()) {
    return false;
  }
  return !supabaseConfigurado();
}
