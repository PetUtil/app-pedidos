import { cookies } from "next/headers";
import { modoDemoAtivo } from "@/lib/ambiente";
import {
  COOKIE_PAINEL_DEMO,
  usuarioPainelPorPapel,
  type PapelPainelDemo,
} from "@/lib/demo/ids";
import { ehPapelInterno } from "@/lib/papeis";
import type { SessaoPainel } from "@/lib/painel/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export async function obterSessaoPainel(): Promise<SessaoPainel | null> {
  if (modoDemoAtivo()) {
    const cookieStore = await cookies();
    const papel = cookieStore.get(COOKIE_PAINEL_DEMO)?.value ?? "dono";
    const usuario = usuarioPainelPorPapel(papel) ?? usuarioPainelPorPapel("dono");
    if (!usuario) {
      return null;
    }
    return {
      modo: "demo",
      perfilId: usuario.id,
      nome: usuario.nome,
      email: usuario.email,
      papel: usuario.papel,
    };
  }

  const supabase = await criarClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return null;
  }

  const { data: perfil } = await supabase
    .from("perfis")
    .select("id, papel, ativo, email, nome")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (!perfil || !perfil.ativo || !ehPapelInterno(perfil.papel)) {
    return null;
  }

  return {
    modo: "supabase",
    perfilId: perfil.id,
    nome: perfil.nome,
    email: perfil.email ?? auth.user.email ?? "",
    papel: perfil.papel,
  };
}

export async function gravarSessaoPainelDemo(papel: PapelPainelDemo) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_PAINEL_DEMO, papel, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}
