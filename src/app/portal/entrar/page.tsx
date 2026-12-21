"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function PaginaEntrar() {
  const router = useRouter();
  const [email, setEmail] = useState("contato.alfa@exemplo.teste");
  const [senha, setSenha] = useState("Teste@1234");
  const [erro, setErro] = useState("");
  const [modoDemo, setModoDemo] = useState(true);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    fetch("/api/portal/sessao")
      .then((res) => res.json())
      .then((dados: { modoDemo: boolean; autenticado: boolean }) => {
        setModoDemo(dados.modoDemo);
        if (dados.autenticado) {
          router.replace("/portal");
        }
      })
      .catch(() => undefined);
  }, [router]);

  async function entrarDemo(cliente: "alfa" | "beta") {
    setErro("");
    const res = await fetch("/api/portal/demo/entrar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cliente }),
    });
    if (!res.ok) {
      const dados = (await res.json()) as { mensagem?: string };
      setErro(dados.mensagem ?? "Não foi possível entrar.");
      return;
    }
    router.replace("/portal");
  }

  async function entrar(evento: FormEvent) {
    evento.preventDefault();
    setEnviando(true);
    setErro("");
    const res = await fetch("/api/portal/entrar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, senha }),
    });
    setEnviando(false);
    if (!res.ok) {
      const dados = (await res.json()) as { mensagem?: string };
      setErro(dados.mensagem ?? "E-mail ou senha inválidos.");
      return;
    }
    router.replace("/portal");
  }

  return (
    <main className="flex flex-1 flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Entrar no portal</h1>
        <p className="mt-2 text-stone-600">
          Use o e-mail e a senha do convite. Não há cadastro aberto.
        </p>
      </div>

      {modoDemo ? (
        <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-sm text-stone-600">
            Ambiente de teste: escolha um cliente fictício para ver só os preços
            e pedidos daquela empresa.
          </p>
          <button
            type="button"
            className="botao-principal w-full"
            onClick={() => entrarDemo("alfa")}
          >
            Entrar como Cliente Fictício Alfa
          </button>
          <button
            type="button"
            className="botao-secundario w-full"
            onClick={() => entrarDemo("beta")}
          >
            Entrar como Cliente Fictício Beta
          </button>
        </section>
      ) : null}

      <form className="space-y-3 rounded-2xl bg-white p-4 shadow-sm" onSubmit={entrar}>
        <label className="block text-sm font-medium">
          E-mail
          <input
            className="campo mt-1"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
          />
        </label>
        <label className="block text-sm font-medium">
          Senha
          <input
            className="campo mt-1"
            type="password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            autoComplete="current-password"
          />
        </label>
        {erro ? <p className="text-sm text-red-700">{erro}</p> : null}
        <button type="submit" className="botao-principal w-full" disabled={enviando}>
          {enviando ? "Entrando..." : "Entrar"}
        </button>
      </form>
    </main>
  );
}
