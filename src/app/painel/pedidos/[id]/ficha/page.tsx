"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import {
  formatarDataHoraPainel,
  formatarMoedaPainel,
  rotuloPrioridadePainel,
} from "@/components/painel/formato";

type Ficha = {
  numero: string;
  data: string;
  clienteNome: string;
  clienteCodigoErp: string | null;
  prioridadeEntrega: string | null;
  observacaoInterna: string | null;
  erpLancado: boolean;
  erpReferencia: string | null;
  erpLancadoEm: string | null;
  erpLancadoPor: string | null;
  valorTotal: number;
  itens: {
    referencia: string;
    descricaoErp: string;
    quantidade: number;
    unidade: string;
    precoUnitarioAplicado: number;
    subtotal: number;
  }[];
};

export default function PaginaFichaErp({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [erro, setErro] = useState("");
  const [referenciaErp, setReferenciaErp] = useState("");
  const [aviso, setAviso] = useState("");
  const [papel, setPapel] = useState("dono");

  async function carregar() {
    const [fichaRes, sessaoRes] = await Promise.all([
      fetch(`/api/painel/pedidos/${id}/ficha`),
      fetch("/api/painel/sessao"),
    ]);
    const sessao = (await sessaoRes.json()) as { sessao?: { papel: string } };
    setPapel(sessao.sessao?.papel ?? "dono");
    const dados = (await fichaRes.json()) as { ficha?: Ficha; mensagem?: string };
    if (!fichaRes.ok) {
      setErro(dados.mensagem ?? "Ficha indisponível.");
      return;
    }
    setFicha(dados.ficha ?? null);
  }

  useEffect(() => {
    Promise.all([
      fetch(`/api/painel/pedidos/${id}/ficha`),
      fetch("/api/painel/sessao"),
    ])
      .then(async ([fichaRes, sessaoRes]) => {
        const sessao = (await sessaoRes.json()) as { sessao?: { papel: string } };
        setPapel(sessao.sessao?.papel ?? "dono");
        const dados = (await fichaRes.json()) as { ficha?: Ficha; mensagem?: string };
        if (!fichaRes.ok) {
          setErro(dados.mensagem ?? "Ficha indisponível.");
          return;
        }
        setFicha(dados.ficha ?? null);
      })
      .catch(() => setErro("Ficha indisponível."));
  }, [id]);

  async function marcarLancado() {
    setAviso("");
    const res = await fetch(`/api/painel/pedidos/${id}/lancar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ referenciaErp }),
    });
    const dados = (await res.json()) as { mensagem?: string };
    if (!res.ok) {
      setAviso(dados.mensagem ?? "Não foi possível marcar o lançamento.");
      return;
    }
    await carregar();
    setAviso("Lançamento manual registrado.");
  }

  if (erro) return <p className="text-red-700">{erro}</p>;
  if (!ficha) return <p>Carregando ficha...</p>;

  const podeMarcar = (papel === "dono" || papel === "financeiro") && !ficha.erpLancado;

  return (
    <main className="space-y-4">
      <div className="nao-imprimir flex flex-wrap gap-2">
        <Link href={`/painel/pedidos/${id}`} className="botao-secundario">
          Voltar à conferência
        </Link>
        <button type="button" className="botao-principal" onClick={() => window.print()}>
          Imprimir ficha
        </button>
        <a className="botao-secundario" href={`/api/painel/pedidos/${id}/export.csv`}>
          Exportar CSV
        </a>
      </div>

      <article className="ficha-erp space-y-4 rounded-2xl bg-white p-6 shadow-sm">
        <header>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
            Ficha para lançamento manual no ERP Ferrari
          </p>
          <h1 className="text-2xl font-semibold">Pedido {ficha.numero}</h1>
          <p className="text-sm text-stone-600">
            Esta ficha apoia o lançamento feito à mão. O app não se conecta ao ERP.
          </p>
        </header>

        <dl className="grid gap-2 text-sm md:grid-cols-2">
          <div>
            <dt className="text-stone-500">Data</dt>
            <dd>{formatarDataHoraPainel(ficha.data)}</dd>
          </div>
          <div>
            <dt className="text-stone-500">Cliente</dt>
            <dd>
              {ficha.clienteNome}
              {ficha.clienteCodigoErp ? ` · código ERP ${ficha.clienteCodigoErp}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-stone-500">Prioridade de entrega</dt>
            <dd>{rotuloPrioridadePainel(ficha.prioridadeEntrega)}</dd>
          </div>
          <div>
            <dt className="text-stone-500">Observação interna</dt>
            <dd>{ficha.observacaoInterna || "—"}</dd>
          </div>
        </dl>

        <table className="min-w-full text-left text-sm">
          <thead className="bg-stone-100">
            <tr>
              <th className="px-2 py-2">Código ERP</th>
              <th className="px-2 py-2">Descrição ERP</th>
              <th className="px-2 py-2">Qtd</th>
              <th className="px-2 py-2">Unidade</th>
              <th className="px-2 py-2">Preço unitário</th>
              <th className="px-2 py-2">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {ficha.itens.map((item) => (
              <tr key={item.referencia} className="border-t border-stone-100">
                <td className="px-2 py-2 font-semibold">{item.referencia}</td>
                <td className="px-2 py-2">{item.descricaoErp}</td>
                <td className="px-2 py-2">{item.quantidade}</td>
                <td className="px-2 py-2">{item.unidade}</td>
                <td className="px-2 py-2">{formatarMoedaPainel(item.precoUnitarioAplicado)}</td>
                <td className="px-2 py-2">{formatarMoedaPainel(item.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <p className="text-lg font-semibold">
          Total geral: {formatarMoedaPainel(ficha.valorTotal)}
        </p>

        {ficha.erpLancado ? (
          <p className="rounded-xl bg-teal-50 p-3 text-sm">
            Lançado no ERP
            {ficha.erpReferencia ? ` · nº ${ficha.erpReferencia}` : ""}
            {ficha.erpLancadoPor ? ` · ${ficha.erpLancadoPor}` : ""}
            {ficha.erpLancadoEm ? ` · ${formatarDataHoraPainel(ficha.erpLancadoEm)}` : ""}
          </p>
        ) : null}
      </article>

      {podeMarcar ? (
        <section className="nao-imprimir space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-semibold">Marcar como lançado no ERP</h2>
          <label className="block text-sm">
            Número do pedido no ERP (opcional)
            <input
              className="campo mt-1"
              value={referenciaErp}
              onChange={(e) => setReferenciaErp(e.target.value)}
            />
          </label>
          <button type="button" className="botao-principal" onClick={marcarLancado}>
            Marcar lançado no ERP
          </button>
        </section>
      ) : null}

      {aviso ? <p className="nao-imprimir text-sm text-teal-900">{aviso}</p> : null}
    </main>
  );
}
