"use client";

import { FormEvent, use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function PaginaConvite({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const router = useRouter();
  const [clienteNome, setClienteNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [aceitou, setAceitou] = useState(false);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    fetch(`/api/portal/convites/${token}`)
      .then(async (res) => {
        const dados = (await res.json()) as {
          convite?: { clienteNome: string; email: string };
          mensagem?: string;
        };
        if (!res.ok) {
          setErro(dados.mensagem ?? "Convite inválido.");
          return;
        }
        setClienteNome(dados.convite?.clienteNome ?? "");
        setEmail(dados.convite?.email ?? "");
      })
      .finally(() => setCarregando(false));
  }, [token]);

  async function ativar(evento: FormEvent) {
    evento.preventDefault();
    setErro("");
    const res = await fetch(`/api/portal/convites/${token}/ativar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ senha, aceitouTermos: aceitou }),
    });
    const dados = (await res.json()) as { mensagem?: string };
    if (!res.ok) {
      setErro(dados.mensagem ?? "Não foi possível ativar o convite.");
      return;
    }
    router.replace("/portal");
  }

  if (carregando) {
    return <p>Carregando convite...</p>;
  }

  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Ativar acesso</h1>
      {erro && !clienteNome ? <p className="text-red-700">{erro}</p> : null}
      {clienteNome ? (
        <form className="space-y-3 rounded-2xl bg-white p-4 shadow-sm" onSubmit={ativar}>
          <p>
            Empresa: <strong>{clienteNome}</strong>
          </p>
          <p className="text-sm text-stone-600">{email}</p>
          <label className="block text-sm font-medium">
            Crie sua senha
            <input
              className="campo mt-1"
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              minLength={8}
            />
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1"
              checked={aceitou}
              onChange={(e) => setAceitou(e.target.checked)}
            />
            Li e aceito os termos de uso e a política de privacidade.
          </label>
          {erro ? <p className="text-sm text-red-700">{erro}</p> : null}
          <button type="submit" className="botao-principal w-full">
            Ativar e entrar
          </button>
        </form>
      ) : null}
    </main>
  );
}
