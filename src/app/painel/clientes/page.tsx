"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Cliente = {
  id: string;
  nome: string;
  codigoErp: string | null;
  email: string | null;
  statusAcesso: string;
  situacaoFinanceira?: string;
  limiteCredito?: number | null;
  condicaoPagamentoPadrao?: string | null;
};

export default function PaginaClientesPainel() {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [erro, setErro] = useState("");

  useEffect(() => {
    fetch("/api/painel/clientes")
      .then(async (res) => {
        const dados = (await res.json()) as { clientes?: Cliente[]; mensagem?: string };
        if (!res.ok) {
          setErro(dados.mensagem ?? "Não foi possível carregar os clientes.");
          return;
        }
        setClientes(dados.clientes ?? []);
      })
      .catch(() => setErro("Não foi possível carregar os clientes."));
  }, []);

  return (
    <main className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Clientes, preços e convites</h1>
        <p className="text-sm text-stone-600">
          Preços negociados fictícios, prontos para troca quando a tabela real chegar.
        </p>
      </div>
      {erro ? <p className="text-sm text-red-700">{erro}</p> : null}
      <ul className="space-y-3">
        {clientes.map((cliente) => (
          <li key={cliente.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="font-semibold">{cliente.nome}</p>
            <p className="text-sm text-stone-600">
              Código ERP {cliente.codigoErp ?? "—"} · {cliente.statusAcesso}
              {cliente.situacaoFinanceira
                ? ` · financeiro ${cliente.situacaoFinanceira}`
                : ""}
            </p>
            <Link
              href={`/painel/clientes/${cliente.id}`}
              className="mt-3 inline-flex text-sm font-semibold text-teal-900 underline"
            >
              Preços negociados e convite
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
