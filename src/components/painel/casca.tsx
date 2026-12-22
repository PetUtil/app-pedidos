"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type SessaoResposta = {
  autenticado: boolean;
  modoDemo: boolean;
  sessao: { nome: string; papel: string } | null;
};

const LINKS: Array<{ href: string; rotulo: string; papeis?: string[] }> = [
  { href: "/painel", rotulo: "Fila de pedidos" },
  { href: "/painel/producao", rotulo: "Produção" },
  { href: "/painel/romaneios", rotulo: "Romaneios" },
  { href: "/painel/financeiro", rotulo: "Financeiro", papeis: ["dono", "financeiro"] },
  { href: "/painel/catalogo", rotulo: "Catálogo" },
  { href: "/painel/clientes", rotulo: "Clientes e preços" },
];

export function CascaPainel({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [sessao, setSessao] = useState<SessaoResposta | null>(null);

  useEffect(() => {
    fetch("/api/painel/sessao")
      .then((res) => res.json())
      .then((dados: SessaoResposta) => setSessao(dados))
      .catch(() => setSessao({ autenticado: false, modoDemo: true, sessao: null }));
  }, [pathname]);

  async function trocarPapel(papel: "dono" | "financeiro" | "producao") {
    await fetch("/api/painel/demo/papel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ papel }),
    });
    window.location.reload();
  }

  const ficha = pathname.includes("/ficha");

  return (
    <div className="flex min-h-full flex-1 flex-col">
      {sessao?.modoDemo ? (
        <div className="nao-imprimir bg-amber-200 px-4 py-2 text-center text-sm font-medium text-amber-950">
          Ambiente de teste — dados fictícios
          {sessao.sessao ? ` · papel atual: ${sessao.sessao.papel}` : ""}
        </div>
      ) : null}

      <header className="nao-imprimir border-b border-stone-200 bg-white">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
              Pet Util · Painel interno
            </p>
            <p className="text-sm text-stone-600">
              {sessao?.sessao?.nome ?? "Equipe"}
            </p>
          </div>
          {sessao?.modoDemo ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  sessao.sessao?.papel === "dono"
                    ? "bg-teal-800 text-white"
                    : "bg-stone-200 text-stone-800"
                }`}
                onClick={() => trocarPapel("dono")}
              >
                Ver como dono (Karlen)
              </button>
              <button
                type="button"
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  sessao.sessao?.papel === "financeiro"
                    ? "bg-stone-800 text-white"
                    : "bg-stone-200 text-stone-800"
                }`}
                onClick={() => trocarPapel("financeiro")}
              >
                Ver como financeiro (Remerson)
              </button>
              <button
                type="button"
                className={`rounded-full px-3 py-1 text-xs font-semibold ${
                  sessao.sessao?.papel === "producao"
                    ? "bg-rose-800 text-white"
                    : "bg-stone-200 text-stone-800"
                }`}
                onClick={() => trocarPapel("producao")}
              >
                Ver como produção (Carlos e Dú)
              </button>
            </div>
          ) : null}
        </div>
        {!ficha ? (
          <nav className="mx-auto flex w-full max-w-6xl gap-2 overflow-x-auto px-4 pb-3">
            {LINKS.filter((link) => {
              if (!link.papeis) return true;
              const papel = sessao?.sessao?.papel;
              return papel ? link.papeis.includes(papel) : false;
            }).map((link) => {
              const ativo =
                link.href === "/painel"
                  ? pathname === "/painel" || pathname.startsWith("/painel/pedidos")
                  : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                    ativo ? "bg-teal-800 text-white" : "bg-stone-100 text-stone-700"
                  }`}
                >
                  {link.rotulo}
                </Link>
              );
            })}
            <Link
              href="/portal/entrar"
              className="rounded-full bg-stone-100 px-3 py-1.5 text-sm font-semibold text-stone-700"
            >
              Abrir portal
            </Link>
          </nav>
        ) : null}
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-4">
        {children}
      </div>
    </div>
  );
}
