"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { formatarMoedaCliente } from "@/components/portal/formato";

type Pedido = {
  id: string;
  numero: string;
  valorTotal: number;
};

export default function PaginaConfirmacao({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [pedido, setPedido] = useState<Pedido | null>(null);

  useEffect(() => {
    fetch(`/api/portal/pedidos/${id}`)
      .then((res) => res.json())
      .then((dados: { pedido?: Pedido }) => setPedido(dados.pedido ?? null));
  }, [id]);

  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Pedido enviado</h1>
      {pedido ? (
        <>
          <p className="text-lg">
            Pedido <strong>{pedido.numero}</strong> enviado. Ele está{" "}
            <strong>sujeito à confirmação da Pet Util</strong>.
          </p>
          <p>Total: {formatarMoedaCliente(pedido.valorTotal)}</p>
        </>
      ) : (
        <p>Carregando confirmação...</p>
      )}
      <Link href="/portal/pedidos" className="botao-principal w-full">
        Ver meus pedidos
      </Link>
    </main>
  );
}
