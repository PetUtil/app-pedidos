"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatarMoedaCliente } from "@/components/portal/formato";

type Item = {
  produtoId: string;
  nomeComercial: string;
  unidade: string;
  quantidade: number;
  observacao: string;
  multiploMinimo: number;
  precoUnitario: number;
  origemPreco: "negociado" | "balcao";
  subtotal: number;
};

type Carrinho = {
  itens: Item[];
  observacaoGeral: string;
  total: number;
};

export default function PaginaCarrinho() {
  const router = useRouter();
  const [carrinho, setCarrinho] = useState<Carrinho | null>(null);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    fetch("/api/portal/carrinho")
      .then(async (res) => {
        if (res.status === 401) return;
        setCarrinho((await res.json()) as Carrinho);
      })
      .catch(() => setErro("Não foi possível abrir o carrinho."));
  }, []);

  async function alterar(item: Item, quantidade: number, observacao?: string) {
    setErro("");
    const res = await fetch(`/api/portal/carrinho/itens/${item.produtoId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        quantidade,
        observacao: observacao ?? item.observacao,
      }),
    });
    const dados = await res.json();
    if (!res.ok) {
      setErro(dados.mensagem ?? "Quantidade inválida.");
      return;
    }
    setCarrinho(dados as Carrinho);
  }

  async function remover(produtoId: string) {
    const res = await fetch(`/api/portal/carrinho/itens/${produtoId}`, {
      method: "DELETE",
    });
    setCarrinho((await res.json()) as Carrinho);
  }

  async function enviar() {
    if (enviando) return;
    setEnviando(true);
    setErro("");
    const chave =
      sessionStorage.getItem("chave-envio") ?? crypto.randomUUID();
    sessionStorage.setItem("chave-envio", chave);

    await fetch("/api/portal/carrinho", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ observacaoGeral: carrinho?.observacaoGeral ?? "" }),
    });

    const res = await fetch("/api/portal/pedidos", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": chave,
      },
      body: JSON.stringify({ observacaoGeral: carrinho?.observacaoGeral ?? "" }),
    });
    const dados = (await res.json()) as {
      pedido?: { id: string };
      mensagem?: string;
    };
    setEnviando(false);
    if (!res.ok || !dados.pedido) {
      setErro(dados.mensagem ?? "Não foi possível enviar o pedido.");
      return;
    }
    sessionStorage.removeItem("chave-envio");
    router.push(`/portal/pedidos/confirmacao/${dados.pedido.id}`);
  }

  if (!carrinho) {
    return <p>Carregando carrinho...</p>;
  }

  return (
    <main className="space-y-4 pb-8">
      <h1 className="text-2xl font-semibold">Carrinho</h1>
      {carrinho.itens.length === 0 ? (
        <p className="text-stone-600">
          Seu carrinho está vazio.{" "}
          <Link href="/portal" className="font-medium text-teal-800">
            Ver catálogo
          </Link>
        </p>
      ) : null}

      <ul className="space-y-3">
        {carrinho.itens.map((item) => (
          <li key={item.produtoId} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="font-semibold">{item.nomeComercial}</p>
            <p className="text-sm text-stone-500">
              {formatarMoedaCliente(item.precoUnitario)} / {item.unidade}
              {item.origemPreco === "negociado" ? " · preço negociado" : ""}
            </p>
            <div className="mt-2 flex items-center gap-2">
              <input
                className="campo-qtd"
                type="number"
                min={item.multiploMinimo}
                step={item.multiploMinimo}
                value={item.quantidade}
                onChange={(e) => alterar(item, Number(e.target.value))}
              />
              <button
                type="button"
                className="text-sm font-medium text-red-700"
                onClick={() => remover(item.produtoId)}
              >
                Remover
              </button>
            </div>
            <label className="mt-2 block text-sm">
              Observação do item
              <input
                className="campo mt-1"
                value={item.observacao}
                onChange={(e) => alterar(item, item.quantidade, e.target.value)}
              />
            </label>
            <p className="mt-2 text-right font-semibold">
              Subtotal: {formatarMoedaCliente(item.subtotal)}
            </p>
          </li>
        ))}
      </ul>

      {carrinho.itens.length > 0 ? (
        <>
          <label className="block text-sm font-medium">
            Observação geral do pedido
            <textarea
              className="campo mt-1 min-h-24"
              value={carrinho.observacaoGeral}
              onChange={(e) =>
                setCarrinho({ ...carrinho, observacaoGeral: e.target.value })
              }
            />
          </label>
          <div className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-lg font-semibold">
              Total do pedido: {formatarMoedaCliente(carrinho.total)}
            </p>
            <p className="mt-1 text-sm text-stone-600">
              O pedido fica sujeito à confirmação da Pet Util.
            </p>
          </div>
          {erro ? <p className="text-sm text-red-700">{erro}</p> : null}
          <button
            type="button"
            className="botao-principal w-full"
            disabled={enviando}
            onClick={enviar}
          >
            {enviando ? "Enviando..." : "Enviar pedido"}
          </button>
        </>
      ) : null}
    </main>
  );
}
