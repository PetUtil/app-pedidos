"use client";

import { FormEvent, useEffect, useState } from "react";
import { formatarMoedaPainel } from "@/components/painel/formato";

type Produto = {
  id: string;
  referencia: string;
  descricaoErp: string;
  nomeComercial: string;
  categoria: string;
  unidade: string;
  multiploMinimo: number;
  precoBalcao: number;
  publicado: boolean;
  statusSaneamento: string;
};

export default function PaginaCatalogoPainel() {
  const [produtos, setProdutos] = useState<Produto[]>([]);
  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [editando, setEditando] = useState<Produto | null>(null);

  async function carregar(termo = busca) {
    const params = termo.trim() ? `?busca=${encodeURIComponent(termo.trim())}` : "";
    const res = await fetch(`/api/painel/catalogo${params}`);
    const dados = (await res.json()) as { produtos?: Produto[]; mensagem?: string };
    if (!res.ok) {
      setErro(dados.mensagem ?? "Não foi possível carregar o catálogo.");
      return;
    }
    setErro("");
    setProdutos(dados.produtos ?? []);
  }

  useEffect(() => {
    fetch("/api/painel/catalogo")
      .then(async (res) => {
        const dados = (await res.json()) as { produtos?: Produto[]; mensagem?: string };
        if (!res.ok) {
          setErro(dados.mensagem ?? "Não foi possível carregar o catálogo.");
          return;
        }
        setProdutos(dados.produtos ?? []);
      })
      .catch(() => setErro("Não foi possível carregar o catálogo."));
  }, []);

  async function importar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const form = evento.currentTarget;
    const arquivo = new FormData(form).get("arquivo");
    if (!(arquivo instanceof File) || arquivo.size === 0) {
      setAviso("Escolha um arquivo CSV, XLSX ou XLS.");
      return;
    }
    const corpo = new FormData();
    corpo.set("arquivo", arquivo);
    const res = await fetch("/api/painel/catalogo/importar", {
      method: "POST",
      body: corpo,
    });
    const dados = (await res.json()) as {
      novos?: number;
      atualizados?: number;
      mensagem?: string;
    };
    if (!res.ok) {
      setAviso(dados.mensagem ?? "Falha na importação.");
      return;
    }
    setAviso(
      `Importação concluída: ${dados.novos ?? 0} novos, ${dados.atualizados ?? 0} atualizados.`,
    );
    await carregar();
  }

  async function salvar() {
    if (!editando) return;
    const res = await fetch(`/api/painel/catalogo/${editando.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nomeComercial: editando.nomeComercial,
        categoria: editando.categoria,
        multiploMinimo: Number(editando.multiploMinimo),
        precoBalcao: Number(editando.precoBalcao),
        statusSaneamento: editando.statusSaneamento,
        publicado: editando.publicado,
      }),
    });
    const dados = (await res.json()) as { mensagem?: string };
    if (!res.ok) {
      setAviso(dados.mensagem ?? "Não foi possível salvar.");
      return;
    }
    setEditando(null);
    setAviso("Produto atualizado.");
    await carregar();
  }

  return (
    <main className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Catálogo</h1>
        <p className="text-sm text-stone-600">
          Importe a planilha do ERP e ajuste nome comercial, preço de balcão e publicação.
        </p>
      </div>

      <form className="flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4 shadow-sm" onSubmit={importar}>
        <label className="text-sm font-medium">
          Importar CSV/XLSX
          <input className="mt-1 block" type="file" name="arquivo" accept=".csv,.xlsx,.xls" />
        </label>
        <button type="submit" className="botao-principal">
          Importar
        </button>
      </form>

      <div className="flex gap-2">
        <input
          className="campo"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por referência ou nome"
        />
        <button type="button" className="botao-secundario" onClick={() => carregar()}>
          Buscar
        </button>
      </div>

      {erro ? <p className="text-sm text-red-700">{erro}</p> : null}
      {aviso ? <p className="text-sm text-teal-900">{aviso}</p> : null}

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-stone-100 text-stone-600">
            <tr>
              <th className="px-3 py-2">Ref.</th>
              <th className="px-3 py-2">Nome comercial</th>
              <th className="px-3 py-2">Categoria</th>
              <th className="px-3 py-2">Múltiplo</th>
              <th className="px-3 py-2">Balcão</th>
              <th className="px-3 py-2">Saneamento</th>
              <th className="px-3 py-2">Portal</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {produtos.map((produto) => (
              <tr key={produto.id} className="border-t border-stone-100">
                <td className="px-3 py-2 font-semibold">{produto.referencia}</td>
                <td className="px-3 py-2">
                  <p>{produto.nomeComercial}</p>
                  <p className="text-xs text-stone-500">{produto.descricaoErp}</p>
                </td>
                <td className="px-3 py-2">{produto.categoria}</td>
                <td className="px-3 py-2">{produto.multiploMinimo}</td>
                <td className="px-3 py-2">{formatarMoedaPainel(produto.precoBalcao)}</td>
                <td className="px-3 py-2">{produto.statusSaneamento}</td>
                <td className="px-3 py-2">{produto.publicado ? "Publicado" : "Oculto"}</td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    className="text-sm font-semibold text-teal-900 underline"
                    onClick={() => setEditando(produto)}
                  >
                    Editar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editando ? (
        <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-semibold">Editar {editando.referencia}</h2>
          <label className="block text-sm">
            Nome comercial
            <input
              className="campo mt-1"
              value={editando.nomeComercial}
              onChange={(e) => setEditando({ ...editando, nomeComercial: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            Categoria
            <input
              className="campo mt-1"
              value={editando.categoria}
              onChange={(e) => setEditando({ ...editando, categoria: e.target.value })}
            />
          </label>
          <label className="block text-sm">
            Múltiplo mínimo
            <input
              className="campo mt-1"
              type="number"
              min={1}
              value={editando.multiploMinimo}
              onChange={(e) =>
                setEditando({ ...editando, multiploMinimo: Number(e.target.value) })
              }
            />
          </label>
          <label className="block text-sm">
            Preço de balcão
            <input
              className="campo mt-1"
              type="number"
              min={0}
              step="0.01"
              value={editando.precoBalcao}
              onChange={(e) =>
                setEditando({ ...editando, precoBalcao: Number(e.target.value) })
              }
            />
          </label>
          <label className="block text-sm">
            Status de saneamento
            <select
              className="campo mt-1"
              value={editando.statusSaneamento}
              onChange={(e) =>
                setEditando({ ...editando, statusSaneamento: e.target.value })
              }
            >
              <option value="pendente">Pendente</option>
              <option value="em_revisao">Em revisão</option>
              <option value="saneado">Saneado</option>
              <option value="nao_vendavel">Não vendável</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={editando.publicado}
              onChange={(e) => setEditando({ ...editando, publicado: e.target.checked })}
            />
            Publicado no portal
          </label>
          <div className="flex gap-2">
            <button type="button" className="botao-principal" onClick={salvar}>
              Salvar
            </button>
            <button type="button" className="botao-secundario" onClick={() => setEditando(null)}>
              Cancelar
            </button>
          </div>
        </section>
      ) : null}
    </main>
  );
}
