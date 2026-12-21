"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { formatarDataHora, formatarMoedaCliente } from "@/components/portal/formato";
import { TEXTO_STATUS_CLIENTE, type StatusPedido } from "@/lib/pedidos/status";

type Pedido = {
  id: string;
  numero: string;
  status: StatusPedido;
  enviadoEm: string;
  observacaoGeral: string | null;
  valorTotal: number;
  itens: {
    nomeComercial: string;
    quantidade: number;
    unidade: string;
    observacao: string | null;
    precoUnitarioAplicado: number;
    origemPreco: string;
    subtotal: number;
  }[];
};

export default function PaginaDetalhePedido({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    fetch(`/api/portal/pedidos/${id}`)
      .then(async (res) => {
        const dados = (await res.json()) as { pedido?: Pedido; mensagem?: string };
        if (!res.ok) {
          setErro(dados.mensagem ?? "Pedido não encontrado.");
          return;
        }
        setPedido(dados.pedido ?? null);
      })
      .catch(() => setErro("Pedido não encontrado."));
  }, [id]);

  async function repetir() {
    const res = await fetch(`/api/portal/pedidos/${id}/repetir?modo=substituir`, {
      method: "POST",
    });
    if (res.ok) {
      router.push("/portal/carrinho");
    }
  }

  if (erro) return <p className="text-red-700">{erro}</p>;
  if (!pedido) return <p>Carregando pedido...</p>;

  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Pedido {pedido.numero}</h1>
      <p className="text-sm text-stone-600">
        {TEXTO_STATUS_CLIENTE[pedido.status]} · {formatarDataHora(pedido.enviadoEm)}
      </p>
      <ul className="space-y-2">
        {pedido.itens.map((item) => (
          <li key={item.nomeComercial} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="font-semibold">{item.nomeComercial}</p>
            <p className="text-sm text-stone-600">
              {item.quantidade} {item.unidade} ·{" "}
              {formatarMoedaCliente(item.precoUnitarioAplicado)}
            </p>
            <p className="text-right font-medium">
              {formatarMoedaCliente(item.subtotal)}
            </p>
          </li>
        ))}
      </ul>
      {pedido.observacaoGeral ? (
        <p className="text-sm">Observação: {pedido.observacaoGeral}</p>
      ) : null}
      <p className="text-lg font-semibold">
        Total: {formatarMoedaCliente(pedido.valorTotal)}
      </p>
      <button type="button" className="botao-principal w-full" onClick={repetir}>
        Repetir pedido
      </button>
    </main>
  );
}
