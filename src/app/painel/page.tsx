"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  formatarDataHoraPainel,
  formatarMoedaPainel,
  rotuloPrioridadePainel,
  TEXTO_STATUS_PAINEL,
} from "@/components/painel/formato";
import { STATUS_PEDIDO } from "@/lib/pedidos/status";

type PedidoFila = {
  id: string;
  numero: string;
  clienteNome: string;
  status: string;
  enviadoEm: string;
  quantidadeLinhas: number;
  quantidadeItens: number;
  valorTotal: number;
  prioridadeEntrega: string | null;
  erpLancado: boolean;
};

export default function PaginaPainel() {
  const [pedidos, setPedidos] = useState<PedidoFila[]>([]);
  const [status, setStatus] = useState("");
  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (busca.trim()) params.set("busca", busca.trim());
    fetch(`/api/painel/pedidos?${params.toString()}`)
      .then(async (res) => {
        const dados = (await res.json()) as { pedidos?: PedidoFila[]; mensagem?: string };
        if (!res.ok) {
          setErro(dados.mensagem ?? "Não foi possível carregar a fila.");
          return;
        }
        setErro("");
        setPedidos(dados.pedidos ?? []);
      })
      .catch(() => setErro("Não foi possível carregar a fila."));
  }, [status, busca]);

  return (
    <main className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Fila de pedidos</h1>
        <p className="text-sm text-stone-600">
          Pedidos estruturados do portal, com código do ERP e preço já aplicado.
        </p>
      </div>

      <div className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-[1fr_16rem]">
        <label className="text-sm font-medium">
          Buscar por número ou cliente
          <input
            className="campo mt-1"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="PED-0001 ou nome do cliente"
          />
        </label>
        <label className="text-sm font-medium">
          Status
          <select
            className="campo mt-1"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">Todos</option>
            {STATUS_PEDIDO.filter((item) => item !== "rascunho").map((item) => (
              <option key={item} value={item}>
                {TEXTO_STATUS_PAINEL[item]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {erro ? <p className="text-sm text-red-700">{erro}</p> : null}

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-stone-100 text-stone-600">
            <tr>
              <th className="px-3 py-2">Pedido</th>
              <th className="px-3 py-2">Cliente</th>
              <th className="px-3 py-2">Chegada</th>
              <th className="px-3 py-2">Linhas</th>
              <th className="px-3 py-2">Total</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Prioridade</th>
              <th className="px-3 py-2">ERP</th>
            </tr>
          </thead>
          <tbody>
            {pedidos.length === 0 ? (
              <tr>
                <td className="px-3 py-6 text-stone-500" colSpan={8}>
                  Nenhum pedido na fila. Envie um pedido pelo portal de teste.
                </td>
              </tr>
            ) : null}
            {pedidos.map((pedido) => (
              <tr key={pedido.id} className="border-t border-stone-100">
                <td className="px-3 py-3 font-semibold">
                  <Link className="text-teal-900 underline" href={`/painel/pedidos/${pedido.id}`}>
                    {pedido.numero}
                  </Link>
                </td>
                <td className="px-3 py-3">{pedido.clienteNome}</td>
                <td className="px-3 py-3">{formatarDataHoraPainel(pedido.enviadoEm)}</td>
                <td className="px-3 py-3">
                  {pedido.quantidadeLinhas} · {pedido.quantidadeItens} un.
                </td>
                <td className="px-3 py-3">{formatarMoedaPainel(pedido.valorTotal)}</td>
                <td className="px-3 py-3">{TEXTO_STATUS_PAINEL[pedido.status] ?? pedido.status}</td>
                <td className="px-3 py-3">{rotuloPrioridadePainel(pedido.prioridadeEntrega)}</td>
                <td className="px-3 py-3">{pedido.erpLancado ? "Lançado" : "Pendente"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
}
