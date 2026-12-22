"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  classePrioridadePainel,
  formatarDataHoraPainel,
  rotuloPrioridadePainel,
  TEXTO_STATUS_PAINEL,
} from "@/components/painel/formato";

type Item = {
  produtoId: string;
  referencia: string;
  nomeComercial: string;
  unidade: string;
  quantidade: number;
  observacao: string | null;
};

type Pedido = {
  id: string;
  numero: string;
  clienteNome: string;
  status: string;
  prioridadeEntrega: string | null;
  aprovadoEm: string | null;
  observacaoGeral: string | null;
  itens: Item[];
};

export default function PaginaProducao() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [erro, setErro] = useState("");

  useEffect(() => {
    fetch("/api/painel/producao")
      .then(async (res) => {
        const dados = (await res.json()) as { pedidos?: Pedido[]; mensagem?: string };
        if (!res.ok) {
          setErro(dados.mensagem ?? "Não foi possível carregar a produção.");
          return;
        }
        setErro("");
        setPedidos(dados.pedidos ?? []);
      })
      .catch(() => setErro("Não foi possível carregar a produção."));
  }, []);

  return (
    <main className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Produção e separação</h1>
        <p className="text-sm text-stone-600">
          Pedidos aprovados, na ordem da prioridade de entrega. Urgente sai na frente.
        </p>
      </div>

      {erro ? <p className="text-sm text-red-700">{erro}</p> : null}

      {pedidos.length === 0 && !erro ? (
        <p className="rounded-2xl bg-white p-4 text-sm text-stone-600 shadow-sm">
          Nenhum pedido aguardando a produção. Quando o Karlen aprovar, o pedido aparece aqui.
        </p>
      ) : null}

      <ol className="space-y-4">
        {pedidos.map((pedido, indice) => (
          <li
            key={pedido.id}
            data-pedido={pedido.numero}
            className="rounded-2xl bg-white p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                  {indice + 1}º na fila
                </p>
                <h2 className="text-xl font-semibold">{pedido.numero}</h2>
                <p className="text-sm text-stone-700">{pedido.clienteNome}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${classePrioridadePainel(pedido.prioridadeEntrega)}`}
                >
                  {rotuloPrioridadePainel(pedido.prioridadeEntrega)}
                </span>
                <span className="text-xs text-stone-500">
                  {TEXTO_STATUS_PAINEL[pedido.status] ?? pedido.status}
                </span>
              </div>
            </div>

            <p className="mt-2 text-xs text-stone-500">
              Aprovado em {pedido.aprovadoEm ? formatarDataHoraPainel(pedido.aprovadoEm) : "—"}
            </p>
            {pedido.observacaoGeral ? (
              <p className="mt-2 text-sm text-stone-800">
                Observação do pedido: {pedido.observacaoGeral}
              </p>
            ) : null}

            <div className="mt-3 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="py-1 pr-3">Código ERP</th>
                    <th className="py-1 pr-3">Nome comercial</th>
                    <th className="py-1 pr-3">Qtd.</th>
                    <th className="py-1 pr-3">Un.</th>
                    <th className="py-1">Observação</th>
                  </tr>
                </thead>
                <tbody>
                  {pedido.itens.map((item) => (
                    <tr key={item.produtoId} className="border-t border-stone-100">
                      <td className="py-2 pr-3 font-semibold">{item.referencia}</td>
                      <td className="py-2 pr-3">{item.nomeComercial}</td>
                      <td className="py-2 pr-3">{item.quantidade}</td>
                      <td className="py-2 pr-3">{item.unidade}</td>
                      <td className="py-2 text-stone-600">{item.observacao ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <Link
              href={`/painel/producao/${pedido.id}`}
              className="botao-principal mt-3 w-full sm:w-auto"
            >
              Abrir ordem
            </Link>
          </li>
        ))}
      </ol>
    </main>
  );
}
