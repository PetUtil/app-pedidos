"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatarDataHora, formatarMoedaCliente } from "@/components/portal/formato";
import { TEXTO_STATUS_CLIENTE, type StatusPedido } from "@/lib/pedidos/status";

type Pedido = {
  id: string;
  numero: string;
  status: StatusPedido;
  enviadoEm: string;
  valorTotal: number;
  itens: { nomeComercial: string; quantidade: number }[];
};

export default function PaginaPedidos() {
  const router = useRouter();
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [erro, setErro] = useState("");

  useEffect(() => {
    fetch("/api/portal/pedidos")
      .then(async (res) => {
        if (res.status === 401) return;
        const dados = (await res.json()) as { pedidos: Pedido[] };
        setPedidos(dados.pedidos ?? []);
      })
      .catch(() => setErro("Não foi possível carregar seus pedidos."));
  }, []);

  async function repetir(id: string) {
    const res = await fetch(`/api/portal/pedidos/${id}/repetir?modo=substituir`, {
      method: "POST",
    });
    if (res.ok) {
      router.push("/portal/carrinho");
    }
  }

  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Meus pedidos</h1>
      {erro ? <p className="text-sm text-red-700">{erro}</p> : null}
      {pedidos.length === 0 ? (
        <p className="text-stone-600">Você ainda não enviou pedidos.</p>
      ) : null}
      <ul className="space-y-3">
        {pedidos.map((pedido) => (
          <li key={pedido.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{pedido.numero}</p>
                <p className="text-sm text-stone-500">
                  {formatarDataHora(pedido.enviadoEm)}
                </p>
              </div>
              <p className="max-w-[9.5rem] text-right text-sm font-medium text-teal-900">
                {TEXTO_STATUS_CLIENTE[pedido.status]}
              </p>
            </div>
            <p className="mt-2 text-sm text-stone-600">
              {pedido.itens.length} itens · {formatarMoedaCliente(pedido.valorTotal)}
            </p>
            {pedido.status === "ajuste_solicitado" ? (
              <p className="mt-2 text-sm text-amber-800">
                A Pet Util pediu um ajuste. Abra o detalhe para corrigir e reenviar.
              </p>
            ) : null}
            <div className="mt-3 flex gap-2">
              <Link href={`/portal/pedidos/${pedido.id}`} className="botao-secundario flex-1">
                Ver detalhe
              </Link>
              <button
                type="button"
                className="botao-principal flex-1"
                onClick={() => repetir(pedido.id)}
              >
                Repetir pedido
              </button>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
