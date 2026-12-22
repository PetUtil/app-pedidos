"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import {
  classePrioridadePainel,
  formatarDataHoraPainel,
  rotuloPrioridadePainel,
  TEXTO_STATUS_PAINEL,
} from "@/components/painel/formato";

type Item = {
  produtoId: string;
  referencia: string;
  nomeComercial: string;
  unidade: string;
  quantidade: number;
  observacao: string | null;
  separado: boolean;
  quantidadeSeparada: number | null;
};

type Pedido = {
  id: string;
  numero: string;
  clienteNome: string;
  status: string;
  prioridadeEntrega: string | null;
  aprovadoEm: string | null;
  observacaoGeral: string | null;
  observacaoInterna: string | null;
  volumesPreparados: number | null;
  itens: Item[];
};

type LinhaSeparacao = {
  produtoId: string;
  separado: boolean;
  quantidadeSeparada: number;
};

export default function PaginaOrdemProducao({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [linhas, setLinhas] = useState<LinhaSeparacao[]>([]);
  const [volumes, setVolumes] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  function aplicarPedido(proximo: Pedido) {
    setPedido(proximo);
    setLinhas(
      proximo.itens.map((item) => ({
        produtoId: item.produtoId,
        separado: item.separado,
        quantidadeSeparada: item.quantidadeSeparada ?? item.quantidade,
      })),
    );
    setVolumes(proximo.volumesPreparados ? String(proximo.volumesPreparados) : "");
  }

  useEffect(() => {
    fetch(`/api/painel/producao/${id}`)
      .then(async (res) => {
        const dados = (await res.json()) as { pedido?: Pedido; mensagem?: string };
        if (!res.ok || !dados.pedido) {
          setErro(dados.mensagem ?? "Pedido não encontrado.");
          return;
        }
        aplicarPedido(dados.pedido);
      })
      .catch(() => setErro("Pedido não encontrado."));
  }, [id]);

  async function acao(url: string, metodo: "POST" | "PUT", corpo?: unknown) {
    setAviso("");
    setOcupado(true);
    const res = await fetch(url, {
      method: metodo,
      headers: corpo ? { "Content-Type": "application/json" } : undefined,
      body: corpo ? JSON.stringify(corpo) : undefined,
    });
    const dados = (await res.json()) as { pedido?: Pedido; mensagem?: string };
    setOcupado(false);
    if (!res.ok || !dados.pedido) {
      setAviso(dados.mensagem ?? "Não foi possível concluir a ação.");
      return;
    }
    aplicarPedido(dados.pedido);
    setAviso(
      metodo === "PUT"
        ? "Separação registrada. Os volumes ficam prontos para o romaneio."
        : "Etapa atualizada. O cliente já vê o novo status no portal.",
    );
  }

  if (erro) return <p className="text-red-700">{erro}</p>;
  if (!pedido) return <p>Carregando ordem...</p>;

  const emSeparacao = pedido.status === "em_producao_separacao";

  return (
    <main className="ordem-producao space-y-4">
      <div className="nao-imprimir">
        <Link href="/painel/producao" className="text-sm text-teal-900 underline">
          Voltar para a fila
        </Link>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
            Ordem de produção e separação
          </p>
          <h1 className="text-2xl font-semibold">{pedido.numero}</h1>
          <p className="text-sm text-stone-700">{pedido.clienteNome}</p>
          <p className="text-xs text-stone-500">
            {TEXTO_STATUS_PAINEL[pedido.status] ?? pedido.status}
            {pedido.aprovadoEm ? ` · aprovado em ${formatarDataHoraPainel(pedido.aprovadoEm)}` : ""}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-sm font-semibold ${classePrioridadePainel(pedido.prioridadeEntrega)}`}
        >
          Prioridade {rotuloPrioridadePainel(pedido.prioridadeEntrega)}
        </span>
      </header>

      {pedido.observacaoGeral ? (
        <p className="rounded-2xl bg-white p-4 text-sm shadow-sm">
          Observação do pedido: {pedido.observacaoGeral}
        </p>
      ) : null}
      {pedido.observacaoInterna ? (
        <p className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-950">
          Observação interna da aprovação: {pedido.observacaoInterna}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-2xl bg-white p-4 shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wide text-stone-500">
            <tr>
              <th className="py-2 pr-3">Código ERP</th>
              <th className="py-2 pr-3">Nome comercial</th>
              <th className="py-2 pr-3">Qtd.</th>
              <th className="py-2 pr-3">Un.</th>
              <th className="py-2 pr-3">Observação</th>
              {emSeparacao ? <th className="py-2">Separação</th> : null}
            </tr>
          </thead>
          <tbody>
            {pedido.itens.map((item) => {
              const linha = linhas.find((atual) => atual.produtoId === item.produtoId);
              return (
                <tr key={item.produtoId} className="border-t border-stone-100">
                  <td className="py-3 pr-3 font-semibold">{item.referencia}</td>
                  <td className="py-3 pr-3">{item.nomeComercial}</td>
                  <td className="py-3 pr-3">{item.quantidade}</td>
                  <td className="py-3 pr-3">{item.unidade}</td>
                  <td className="py-3 pr-3 text-stone-600">{item.observacao ?? "—"}</td>
                  {emSeparacao ? (
                    <td className="py-3">
                      <label className="flex items-center gap-2 text-sm font-medium">
                        <input
                          type="checkbox"
                          checked={linha?.separado ?? false}
                          onChange={(evento) => {
                            const marcado = evento.target.checked;
                            setLinhas((atual) =>
                              atual.map((itemLinha) =>
                                itemLinha.produtoId === item.produtoId
                                  ? {
                                      ...itemLinha,
                                      separado: marcado,
                                      quantidadeSeparada:
                                        marcado && itemLinha.quantidadeSeparada < 1
                                          ? item.quantidade
                                          : itemLinha.quantidadeSeparada,
                                    }
                                  : itemLinha,
                              ),
                            );
                          }}
                        />
                        Separado
                      </label>
                      <label className="mt-2 block text-xs text-stone-600">
                        Qtd. separada
                        <input
                          className="campo-qtd mt-1"
                          type="number"
                          min={0}
                          max={item.quantidade}
                          value={linha?.quantidadeSeparada ?? 0}
                          onChange={(evento) => {
                            const quantidadeSeparada = Number(evento.target.value);
                            setLinhas((atual) =>
                              atual.map((itemLinha) =>
                                itemLinha.produtoId === item.produtoId
                                  ? { ...itemLinha, quantidadeSeparada }
                                  : itemLinha,
                              ),
                            );
                          }}
                        />
                      </label>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {emSeparacao ? (
        <label className="block rounded-2xl bg-white p-4 text-sm font-medium shadow-sm">
          Volumes preparados
          <input
            className="campo mt-1 max-w-xs"
            type="number"
            min={1}
            value={volumes}
            placeholder="Ex.: 2"
            onChange={(evento) => setVolumes(evento.target.value)}
          />
          <span className="mt-1 block text-xs font-normal text-stone-500">
            Estes volumes entram no romaneio na próxima etapa.
          </span>
        </label>
      ) : null}

      {aviso ? <p className="text-sm text-teal-900">{aviso}</p> : null}

      <div className="nao-imprimir flex flex-wrap gap-2">
        {pedido.status === "aprovado" ? (
          <button
            type="button"
            className="botao-principal"
            disabled={ocupado}
            onClick={() => acao(`/api/painel/producao/${id}/expedir`, "POST")}
          >
            Expedir para produção
          </button>
        ) : null}
        {pedido.status === "expedido_producao" ? (
          <button
            type="button"
            className="botao-principal"
            disabled={ocupado}
            onClick={() => acao(`/api/painel/producao/${id}/iniciar`, "POST")}
          >
            Iniciar produção e separação
          </button>
        ) : null}
        {emSeparacao ? (
          <button
            type="button"
            className="botao-principal"
            disabled={ocupado}
            onClick={() =>
              acao(`/api/painel/producao/${id}/separacao`, "PUT", {
                volumes: Number(volumes),
                itens: linhas,
              })
            }
          >
            Salvar checklist e volumes
          </button>
        ) : null}
        <button type="button" className="botao-secundario" onClick={() => window.print()}>
          Imprimir ordem de produção
        </button>
      </div>
    </main>
  );
}
