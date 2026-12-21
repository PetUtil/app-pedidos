import { cookies } from "next/headers";
import { modoDemoAtivo } from "@/lib/ambiente";
import {
  COOKIE_DEMO,
  clientePorCodigo,
  clientePorId,
} from "@/lib/demo/ids";
import type { SessaoPortal } from "@/lib/portal/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";

export async function obterSessaoPortal(): Promise<SessaoPortal | null> {
  if (modoDemoAtivo()) {
    const cookieStore = await cookies();
    const codigo = cookieStore.get(COOKIE_DEMO)?.value;
    if (!codigo) {
      return null;
    }
    const porCodigo = clientePorCodigo(codigo);
    const porId = clientePorId(codigo);
    const cliente = porCodigo ?? porId;
    if (!cliente) {
      return null;
    }
    return {
      modo: "demo",
      clienteId: cliente.id,
      clienteNome: cliente.nome,
      perfilId: cliente.perfilId,
      email: cliente.email,
    };
  }

  const supabase = await criarClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return null;
  }

  const { data: perfil } = await supabase
    .from("perfis")
    .select("id, papel, cliente_id, ativo, email, nome")
    .eq("id", auth.user.id)
    .maybeSingle();

  if (!perfil || perfil.papel !== "cliente" || !perfil.ativo || !perfil.cliente_id) {
    return null;
  }

  const { data: cliente } = await supabase
    .from("clientes")
    .select("id, nome, status_acesso, ativo")
    .eq("id", perfil.cliente_id)
    .maybeSingle();

  if (!cliente || !cliente.ativo || cliente.status_acesso !== "ativo") {
    return null;
  }

  return {
    modo: "supabase",
    clienteId: cliente.id,
    clienteNome: cliente.nome,
    perfilId: perfil.id,
    email: perfil.email ?? auth.user.email ?? "",
  };
}

export async function gravarSessaoDemo(codigo: "alfa" | "beta") {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_DEMO, codigo, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function limparSessaoPortal() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_DEMO);
  if (!modoDemoAtivo()) {
    const supabase = await criarClienteServidor();
    await supabase.auth.signOut();
  }
}
