"use client";

import { useEffect, useMemo, useState } from "react";
import { formatarMoedaCliente } from "@/components/portal/formato";

type Produto = {
  id: string;
  referencia: string;
  nomeComercial: string;
  descricaoCliente: string | null;
  categoria: string | null;
  unidade: string;
  multiploMinimo: number;
  fotoPath: string | null;
  precoAplicado: number;
  origemPreco: "negociado" | "balcao";
};

export default function PaginaCatalogo() {
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [categorias, setCategorias] = useState<string[]>([]);
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState("");
  const [quantidades, setQuantidades] = useState<Record<string, number>>({});
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");

  useEffect(() => {
    const params = new URLSearchParams();
    if (busca) params.set("q", busca);
    if (categoria) params.set("categoria", categoria);
    fetch(`/api/portal/catalogo?${params.toString()}`)
      .then(async (res) => {
        if (res.status === 401) return;
        const dados = (await res.json()) as {
          produtos: Produto[];
          categorias: string[];
        };
        setProdutos(dados.produtos ?? []);
        setCategorias(dados.categorias ?? []);
        setQuantidades((atual) => {
          const proximo = { ...atual };
          for (const produto of dados.produtos ?? []) {
            if (!proximo[produto.id]) {
              proximo[produto.id] = produto.multiploMinimo;
            }
          }
          return proximo;
        });
      })
      .catch(() => setErro("Não foi possível carregar o catálogo."));
  }, [busca, categoria]);

  const lista = useMemo(() => produtos, [produtos]);

  async function adicionar(produto: Produto) {
    setAviso("");
    setErro("");
    const quantidade = quantidades[produto.id] ?? produto.multiploMinimo;
    const res = await fetch(`/api/portal/carrinho/itens/${produto.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantidade }),
    });
    const dados = (await res.json()) as { mensagem?: string };
    if (!res.ok) {
      setErro(dados.mensagem ?? "Não foi possível adicionar.");
      return;
    }
    setAviso(`${produto.nomeComercial} entrou no carrinho.`);
  }

  return (
    <main className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Catálogo</h1>
        <p className="mt-1 text-sm text-stone-600">
          Os preços abaixo são os da sua empresa. Estoque não é informado.
        </p>
      </div>

      <input
        className="campo"
        placeholder="Buscar por nome ou referência"
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
      />

      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          type="button"
          className={`rounded-full px-3 py-2 text-sm ${
            categoria === "" ? "bg-teal-800 text-white" : "bg-white"
          }`}
          onClick={() => setCategoria("")}
        >
          Todas
        </button>
        {categorias.map((item) => (
          <button
            key={item}
            type="button"
            className={`rounded-full px-3 py-2 text-sm whitespace-nowrap ${
              categoria === item ? "bg-teal-800 text-white" : "bg-white"
            }`}
            onClick={() => setCategoria(item)}
          >
            {item}
          </button>
        ))}
      </div>

      {aviso ? <p className="text-sm text-teal-800">{aviso}</p> : null}
      {erro ? <p className="text-sm text-red-700">{erro}</p> : null}

      <ul className="space-y-3">
        {lista.map((produto) => (
          <li key={produto.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex gap-3">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-xs text-stone-500">
                {produto.fotoPath ? "Foto" : "Sem foto"}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{produto.nomeComercial}</p>
                <p className="text-xs text-stone-500">
                  Ref. {produto.referencia} · {produto.unidade}
                  {produto.multiploMinimo > 1
                    ? ` · múltiplo de ${produto.multiploMinimo}`
                    : ""}
                </p>
                <p className="mt-1 text-lg font-semibold text-teal-900">
                  {formatarMoedaCliente(produto.precoAplicado)}
                </p>
                {produto.origemPreco === "negociado" ? (
                  <p className="text-xs font-medium text-amber-800">Preço negociado</p>
                ) : (
                  <p className="text-xs text-stone-500">Preço de balcão</p>
                )}
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <input
                className="campo-qtd"
                type="number"
                min={produto.multiploMinimo}
                step={produto.multiploMinimo}
                value={quantidades[produto.id] ?? produto.multiploMinimo}
                onChange={(e) =>
                  setQuantidades((atual) => ({
                    ...atual,
                    [produto.id]: Number(e.target.value),
                  }))
                }
              />
              <button
                type="button"
                className="botao-principal flex-1"
                onClick={() => adicionar(produto)}
              >
                Adicionar
              </button>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
