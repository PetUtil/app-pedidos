"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { formatarDataHora, formatarMoedaCliente } from "@/components/portal/formato";
import { TEXTO_STATUS_CLIENTE, type StatusPedido } from "@/lib/pedidos/status";

type ItemPedido = {
  produtoId: string;
  nomeComercial: string;
  quantidade: number;
  unidade: string;
  observacao: string | null;
  precoUnitarioAplicado: number;
  origemPreco: string;
  subtotal: number;
};

type Pedido = {
  id: string;
  numero: string;
  status: StatusPedido;
  enviadoEm: string;
  observacaoGeral: string | null;
  valorTotal: number;
  motivoAjuste?: string | null;
  motivoRecusa?: string | null;
  eventos?: {
    id: string;
    tipo: string;
    motivo: string | null;
    criadoEm: string;
    paraStatus: string | null;
  }[];
  itens: ItemPedido[];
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
  const [aviso, setAviso] = useState("");
  const [itens, setItens] = useState<ItemPedido[]>([]);
  const [observacaoGeral, setObservacaoGeral] = useState("");

  useEffect(() => {
    fetch(`/api/portal/pedidos/${id}`)
      .then(async (res) => {
        const dados = (await res.json()) as { pedido?: Pedido; mensagem?: string };
        if (!res.ok) {
          setErro(dados.mensagem ?? "Pedido não encontrado.");
          return;
        }
        setPedido(dados.pedido ?? null);
        setItens(dados.pedido?.itens ?? []);
        setObservacaoGeral(dados.pedido?.observacaoGeral ?? "");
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

  async function reenviar() {
    setAviso("");
    const res = await fetch(`/api/portal/pedidos/${id}/ajuste`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        observacaoGeral,
        itens: itens.map((item) => ({
          produtoId: item.produtoId,
          quantidade: item.quantidade,
          observacao: item.observacao ?? "",
        })),
      }),
    });
    const dados = (await res.json()) as { pedido?: Pedido; mensagem?: string };
    if (!res.ok) {
      setAviso(dados.mensagem ?? "Não foi possível reenviar o pedido.");
      return;
    }
    setPedido(dados.pedido ?? null);
    setAviso("Pedido reenviado. Ele voltou para a fila da Pet Util.");
  }

  if (erro) return <p className="text-red-700">{erro}</p>;
  if (!pedido) return <p>Carregando pedido...</p>;

  const podeAjustar = pedido.status === "ajuste_solicitado";

  return (
    <main className="space-y-4">
      <h1 className="text-2xl font-semibold">Pedido {pedido.numero}</h1>
      <p className="text-sm text-stone-600">
        {TEXTO_STATUS_CLIENTE[pedido.status]} · {formatarDataHora(pedido.enviadoEm)}
      </p>

      {pedido.motivoAjuste ? (
        <p className="rounded-2xl bg-amber-100 p-4 text-sm text-amber-950">
          A Pet Util pediu um ajuste: {pedido.motivoAjuste}
        </p>
      ) : null}
      {pedido.motivoRecusa ? (
        <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-800">
          Pedido não atendido: {pedido.motivoRecusa}
        </p>
      ) : null}

      <ul className="space-y-2">
        {itens.map((item, indice) => (
          <li key={item.produtoId} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="font-semibold">{item.nomeComercial}</p>
            {podeAjustar ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  className="campo-qtd"
                  type="number"
                  min={1}
                  value={item.quantidade}
                  onChange={(e) => {
                    const quantidade = Number(e.target.value);
                    setItens((atual) =>
                      atual.map((linha, i) =>
                        i === indice ? { ...linha, quantidade } : linha,
                      ),
                    );
                  }}
                />
                <span className="text-sm text-stone-600">{item.unidade}</span>
                <input
                  className="campo"
                  placeholder="Observação do item"
                  value={item.observacao ?? ""}
                  onChange={(e) => {
                    const observacao = e.target.value;
                    setItens((atual) =>
                      atual.map((linha, i) =>
                        i === indice ? { ...linha, observacao } : linha,
                      ),
                    );
                  }}
                />
              </div>
            ) : (
              <p className="text-sm text-stone-600">
                {item.quantidade} {item.unidade} ·{" "}
                {formatarMoedaCliente(item.precoUnitarioAplicado)}
              </p>
            )}
            <p className="text-right font-medium">
              {formatarMoedaCliente(item.subtotal)}
            </p>
          </li>
        ))}
      </ul>

      {podeAjustar ? (
        <label className="block text-sm">
          Observação geral
          <textarea
            className="campo mt-1 min-h-20"
            value={observacaoGeral}
            onChange={(e) => setObservacaoGeral(e.target.value)}
          />
        </label>
      ) : pedido.observacaoGeral ? (
        <p className="text-sm">Observação: {pedido.observacaoGeral}</p>
      ) : null}

      <p className="text-lg font-semibold">
        Total: {formatarMoedaCliente(pedido.valorTotal)}
      </p>

      {pedido.eventos && pedido.eventos.length > 0 ? (
        <section className="rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-semibold">Andamento</h2>
          <ol className="mt-2 space-y-2 text-sm">
            {pedido.eventos.map((evento) => (
              <li key={evento.id}>
                {formatarDataHora(evento.criadoEm)} · {evento.tipo}
                {evento.motivo ? ` · ${evento.motivo}` : ""}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {aviso ? <p className="text-sm text-teal-900">{aviso}</p> : null}

      {podeAjustar ? (
        <>
          <button type="button" className="botao-principal w-full" onClick={reenviar}>
            Reenviar pedido ajustado
          </button>
          <button type="button" className="botao-secundario w-full" onClick={repetir}>
            Recarregar itens no carrinho
          </button>
        </>
      ) : (
        <button type="button" className="botao-principal w-full" onClick={repetir}>
          Repetir pedido
        </button>
      )}
    </main>
  );
}
