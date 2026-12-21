"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type SessaoResposta = {
  autenticado: boolean;
  modoDemo: boolean;
  sessao: { clienteNome: string; email: string } | null;
};

const LINKS = [
  { href: "/portal", rotulo: "Catálogo" },
  { href: "/portal/carrinho", rotulo: "Carrinho" },
  { href: "/portal/pedidos", rotulo: "Meus pedidos" },
];

export function CascaPortal({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sessao, setSessao] = useState<SessaoResposta | null>(null);
  const publica =
    pathname.startsWith("/portal/entrar") || pathname.startsWith("/portal/convite");

  useEffect(() => {
    fetch("/api/portal/sessao")
      .then((res) => res.json())
      .then((dados: SessaoResposta) => {
        setSessao(dados);
        if (!dados.autenticado && !publica) {
          router.replace("/portal/entrar");
        }
      })
      .catch(() => setSessao({ autenticado: false, modoDemo: true, sessao: null }));
  }, [pathname, publica, router]);

  async function sair() {
    await fetch("/api/portal/sair", { method: "POST" });
    router.replace("/portal/entrar");
  }

  async function trocarCliente(codigo: "alfa" | "beta") {
    await fetch("/api/portal/demo/entrar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cliente: codigo }),
    });
    // Recarrega para não reaproveitar estado de outro cliente (Activity do Next.js).
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/portal");
  }

  return (
    <div className="flex min-h-full flex-1 flex-col">
      {sessao?.modoDemo ? (
        <div className="bg-amber-200 px-4 py-2 text-center text-sm font-medium text-amber-950">
          Ambiente de teste — dados fictícios
        </div>
      ) : null}

      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
              Pet Util
            </p>
            <p className="text-sm text-stone-600">
              {sessao?.sessao?.clienteNome ?? "Portal do cliente"}
            </p>
          </div>
          {sessao?.autenticado ? (
            <button type="button" className="text-sm font-medium text-teal-900" onClick={sair}>
              Sair
            </button>
          ) : null}
        </div>
        {sessao?.modoDemo && sessao.autenticado ? (
          <div className="mx-auto flex w-full max-w-3xl gap-2 px-4 pb-3">
            <button
              type="button"
              className="rounded-full bg-teal-800 px-3 py-1 text-xs font-semibold text-white"
              onClick={() => trocarCliente("alfa")}
            >
              Ver como Alfa
            </button>
            <button
              type="button"
              className="rounded-full bg-stone-800 px-3 py-1 text-xs font-semibold text-white"
              onClick={() => trocarCliente("beta")}
            >
              Ver como Beta
            </button>
          </div>
        ) : null}
      </header>

      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-4 pb-28">
        {children}
      </div>

      {sessao?.autenticado && !publica ? (
        <nav className="fixed inset-x-0 bottom-0 border-t border-stone-200 bg-white">
          <div className="mx-auto grid max-w-3xl grid-cols-3">
            {LINKS.map((link) => {
              const ativo =
                link.href === "/portal"
                  ? pathname === "/portal"
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex min-h-14 items-center justify-center text-sm font-semibold ${
                    ativo ? "text-teal-900" : "text-stone-500"
                  }`}
                >
                  {link.rotulo}
                </Link>
              );
            })}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
