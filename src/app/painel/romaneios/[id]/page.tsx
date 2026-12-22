"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { formatarDataHoraPainel } from "@/components/painel/formato";

type Item = {
  produtoId: string;
  referencia: string;
  nomeComercial: string;
  unidade: string;
  quantidade: number;
  quantidadeSeparada: number | null;
};

type Pedido = {
  id: string;
  numero: string;
  clienteNome: string;
  volumesPreparados: number | null;
  itens: Item[];
};

type Resumo = {
  produtoId: string;
  referencia: string;
  nomeComercial: string;
  unidade: string;
  quantidadeSeparada: number;
};

type Romaneio = {
  id: string;
  numero: string;
  nomeCarga: string;
  motorista: string | null;
  placa: string | null;
  dataPrevista: string | null;
  dataExpedicao: string | null;
  observacao: string | null;
  status: string;
  criadoEm: string;
  totalVolumes: number;
  quantidadePedidos: number;
  pedidos: Pedido[];
  resumoProdutos: Resumo[];
};

export default function PaginaRomaneioDetalhe({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [romaneio, setRomaneio] = useState<Romaneio | null>(null);
  const [podeOperar, setPodeOperar] = useState(false);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    fetch(`/api/painel/romaneios/${id}`)
      .then(async (res) => {
        const dados = (await res.json()) as {
          romaneio?: Romaneio;
          podeOperar?: boolean;
          mensagem?: string;
        };
        if (!res.ok || !dados.romaneio) {
          setErro(dados.mensagem ?? "Romaneio não encontrado.");
          return;
        }
        setRomaneio(dados.romaneio);
        setPodeOperar(Boolean(dados.podeOperar));
      })
      .catch(() => setErro("Romaneio não encontrado."));
  }, [id]);

  async function expedir() {
    setAviso("");
    setOcupado(true);
    const res = await fetch(`/api/painel/romaneios/${id}/expedir`, { method: "POST" });
    const dados = (await res.json()) as { romaneio?: Romaneio; mensagem?: string };
    setOcupado(false);
    if (!res.ok || !dados.romaneio) {
      setAviso(dados.mensagem ?? "Não foi possível expedir a carga.");
      return;
    }
    setRomaneio(dados.romaneio);
    setAviso("Carga expedida. Os pedidos desta carga já aparecem como Expedido para transporte no portal.");
  }

  if (erro) return <p className="text-red-700">{erro}</p>;
  if (!romaneio) return <p>Carregando romaneio...</p>;

  const montando = romaneio.status === "montando";

  return (
    <main className="romaneio-impressao space-y-4">
      <div className="nao-imprimir">
        <Link href="/painel/romaneios" className="text-sm text-teal-900 underline">
          Voltar para os romaneios
        </Link>
      </div>

      <header className="rounded-2xl bg-white p-4 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
          Romaneio de carga e transporte
        </p>
        <h1 className="text-2xl font-semibold">
          {romaneio.numero} · {romaneio.nomeCarga}
        </h1>
        <p className="text-sm text-stone-700">
          {montando ? "Montando" : "Expedido"} · {romaneio.quantidadePedidos} pedido(s) ·{" "}
          {romaneio.totalVolumes} volumes
        </p>
        <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase tracking-wide text-stone-500">Motorista</dt>
            <dd>{romaneio.motorista ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-stone-500">Placa</dt>
            <dd>{romaneio.placa ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-stone-500">Data prevista</dt>
            <dd>{romaneio.dataPrevista ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-stone-500">Expedição</dt>
            <dd>
              {romaneio.dataExpedicao
                ? formatarDataHoraPainel(romaneio.dataExpedicao)
                : "Ainda não expedido"}
            </dd>
          </div>
        </dl>
        {romaneio.observacao ? (
          <p className="mt-3 text-sm text-stone-800">Observação: {romaneio.observacao}</p>
        ) : null}
      </header>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-lg font-semibold">Resumo consolidado por produto</h2>
        <p className="text-sm text-stone-600">Conferência de carregamento da carga.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-stone-500">
              <tr>
                <th className="py-2 pr-3">Código</th>
                <th className="py-2 pr-3">Produto</th>
                <th className="py-2 pr-3">Qtd. separada</th>
                <th className="py-2">Un.</th>
              </tr>
            </thead>
            <tbody>
              {romaneio.resumoProdutos.map((item) => (
                <tr key={item.produtoId} className="border-t border-stone-100">
                  <td className="py-2 pr-3 font-semibold">{item.referencia}</td>
                  <td className="py-2 pr-3">{item.nomeComercial}</td>
                  <td className="py-2 pr-3">{item.quantidadeSeparada}</td>
                  <td className="py-2">{item.unidade}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm font-semibold">Total de volumes da carga: {romaneio.totalVolumes}</p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Clientes e pedidos da carga</h2>
        {romaneio.pedidos.map((pedido) => (
          <article key={pedido.id} className="rounded-2xl bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-semibold">{pedido.numero}</h3>
                <p className="text-sm text-stone-700">{pedido.clienteNome}</p>
              </div>
              <p className="text-sm font-semibold">{pedido.volumesPreparados ?? 0} volumes</p>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wide text-stone-500">
                  <tr>
                    <th className="py-1 pr-3">Código</th>
                    <th className="py-1 pr-3">Produto</th>
                    <th className="py-1 pr-3">Qtd. separada</th>
                    <th className="py-1">Un.</th>
                  </tr>
                </thead>
                <tbody>
                  {pedido.itens.map((item) => (
                    <tr key={item.produtoId} className="border-t border-stone-100">
                      <td className="py-2 pr-3 font-semibold">{item.referencia}</td>
                      <td className="py-2 pr-3">{item.nomeComercial}</td>
                      <td className="py-2 pr-3">{item.quantidadeSeparada ?? 0}</td>
                      <td className="py-2">{item.unidade}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ))}
      </section>

      {aviso ? <p className="nao-imprimir text-sm text-teal-900">{aviso}</p> : null}

      <div className="nao-imprimir flex flex-wrap gap-2">
        <button type="button" className="botao-secundario" onClick={() => window.print()}>
          Imprimir romaneio
        </button>
        {podeOperar && montando ? (
          <button
            type="button"
            className="botao-principal"
            disabled={ocupado}
            onClick={expedir}
          >
            Expedir carga para transporte
          </button>
        ) : null}
      </div>
    </main>
  );
}
