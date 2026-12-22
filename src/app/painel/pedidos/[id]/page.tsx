"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import {
  formatarDataHoraPainel,
  formatarMoedaPainel,
  rotuloPrioridadePainel,
  TEXTO_STATUS_PAINEL,
} from "@/components/painel/formato";

type Pedido = {
  id: string;
  numero: string;
  clienteId: string;
  clienteNome: string;
  clienteCodigoErp: string | null;
  status: string;
  enviadoEm: string;
  observacaoGeral: string | null;
  valorTotal: number;
  prioridadeEntrega: string | null;
  observacaoInterna: string | null;
  motivoAjuste: string | null;
  motivoRecusa: string | null;
  erpLancado: boolean;
  itens: {
    referencia: string;
    descricaoErp: string;
    nomeComercial: string;
    quantidade: number;
    unidade: string;
    observacao: string | null;
    precoUnitarioAplicado: number;
    origemPreco: string;
    subtotal: number;
  }[];
  eventos: {
    id: string;
    tipo: string;
    deStatus: string | null;
    paraStatus: string | null;
    motivo: string | null;
    criadoEm: string;
    autorNome: string;
  }[];
};

export default function PaginaValidacaoPedido({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [papel, setPapel] = useState("dono");
  const [erro, setErro] = useState("");
  const [prioridade, setPrioridade] = useState<"normal" | "alta" | "urgente">("normal");
  const [observacaoInterna, setObservacaoInterna] = useState("");
  const [motivoAjuste, setMotivoAjuste] = useState("");
  const [motivoRecusa, setMotivoRecusa] = useState("");
  const [aviso, setAviso] = useState("");
  const [alertaFinanceiro, setAlertaFinanceiro] = useState("");

  useEffect(() => {
    Promise.all([
      fetch(`/api/painel/pedidos/${id}?iniciar=1`),
      fetch("/api/painel/sessao"),
    ])
      .then(async ([pedidoRes, sessaoRes]) => {
        const sessao = (await sessaoRes.json()) as { sessao?: { papel: string } };
        setPapel(sessao.sessao?.papel ?? "dono");
        const dados = (await pedidoRes.json()) as { pedido?: Pedido; mensagem?: string };
        if (!pedidoRes.ok) {
          setErro(dados.mensagem ?? "Pedido não encontrado.");
          return;
        }
        setPedido(dados.pedido ?? null);
        const atual = dados.pedido;
        if (
          atual &&
          (sessao.sessao?.papel === "dono" || sessao.sessao?.papel === "financeiro")
        ) {
          const clienteId = (atual as Pedido & { clienteId?: string }).clienteId;
          if (clienteId) {
            fetch(
              `/api/painel/financeiro/clientes/${clienteId}?valorPedido=${atual.valorTotal}`,
            )
              .then(async (resumoRes) => {
                if (!resumoRes.ok) return;
                const resumoDados = (await resumoRes.json()) as {
                  resumo?: { alerta: string | null };
                };
                setAlertaFinanceiro(resumoDados.resumo?.alerta ?? "");
              })
              .catch(() => setAlertaFinanceiro(""));
          }
        }
      })
      .catch(() => setErro("Pedido não encontrado."));
  }, [id]);

  async function acao(url: string, corpo: unknown) {
    setAviso("");
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    });
    const dados = (await res.json()) as { pedido?: Pedido; mensagem?: string };
    if (!res.ok) {
      setAviso(dados.mensagem ?? "Não foi possível concluir a ação.");
      return;
    }
    setPedido(dados.pedido ?? null);
    setAviso("Ação registrada.");
  }

  if (erro) return <p className="text-red-700">{erro}</p>;
  if (!pedido) return <p>Carregando pedido...</p>;

  const podeValidar =
    papel === "dono" &&
    (pedido.status === "enviado" || pedido.status === "em_validacao");
  const podeFicha =
    pedido.status === "aprovado" ||
    pedido.status === "aguardando_liberacao_financeira";

  return (
    <main className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-stone-500">
            <Link href="/painel" className="underline">
              Fila
            </Link>
          </p>
          <h1 className="text-2xl font-semibold">
            Conferência do pedido {pedido.numero}
          </h1>
          <p className="text-sm text-stone-600">
            {pedido.clienteNome}
            {pedido.clienteCodigoErp ? ` · ERP ${pedido.clienteCodigoErp}` : ""} ·{" "}
            {formatarDataHoraPainel(pedido.enviadoEm)}
          </p>
        </div>
        <p className="rounded-full bg-teal-50 px-3 py-1 text-sm font-semibold text-teal-900">
          {TEXTO_STATUS_PAINEL[pedido.status] ?? pedido.status}
        </p>
      </div>

      {pedido.observacaoGeral ? (
        <p className="rounded-2xl bg-white p-4 text-sm shadow-sm">
          Observação geral: {pedido.observacaoGeral}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-stone-100 text-stone-600">
            <tr>
              <th className="px-3 py-2">Código ERP</th>
              <th className="px-3 py-2">Nome comercial</th>
              <th className="px-3 py-2">Qtd</th>
              <th className="px-3 py-2">Preço aplicado</th>
              <th className="px-3 py-2">Subtotal</th>
              <th className="px-3 py-2">Observação</th>
            </tr>
          </thead>
          <tbody>
            {pedido.itens.map((item) => (
              <tr key={`${item.referencia}-${item.nomeComercial}`} className="border-t border-stone-100">
                <td className="px-3 py-3 font-semibold">{item.referencia}</td>
                <td className="px-3 py-3">
                  <p>{item.nomeComercial}</p>
                  <p className="text-xs text-stone-500">{item.descricaoErp}</p>
                </td>
                <td className="px-3 py-3">
                  {item.quantidade} {item.unidade}
                </td>
                <td className="px-3 py-3">
                  {formatarMoedaPainel(item.precoUnitarioAplicado)}
                  <span className="ml-1 text-xs text-stone-500">
                    ({item.origemPreco === "negociado" ? "negociado" : "balcão"})
                  </span>
                </td>
                <td className="px-3 py-3">{formatarMoedaPainel(item.subtotal)}</td>
                <td className="px-3 py-3">{item.observacao || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-lg font-semibold">
        Valor total: {formatarMoedaPainel(pedido.valorTotal)}
      </p>

      {pedido.prioridadeEntrega ? (
        <p className="text-sm">
          Prioridade: {rotuloPrioridadePainel(pedido.prioridadeEntrega)}
          {pedido.observacaoInterna ? ` · ${pedido.observacaoInterna}` : ""}
        </p>
      ) : null}

      {podeValidar ? (
        <section className="grid gap-4 md:grid-cols-3">
          <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="font-semibold">Aprovar pedido</h2>
            <label className="block text-sm">
              Prioridade de entrega
              <select
                className="campo mt-1"
                value={prioridade}
                onChange={(e) =>
                  setPrioridade(e.target.value as "normal" | "alta" | "urgente")
                }
              >
                <option value="normal">Normal</option>
                <option value="alta">Alta</option>
                <option value="urgente">Urgente</option>
              </select>
            </label>
            <label className="block text-sm">
              Observação interna (opcional)
              <textarea
                className="campo mt-1 min-h-20"
                value={observacaoInterna}
                onChange={(e) => setObservacaoInterna(e.target.value)}
              />
            </label>
            {alertaFinanceiro ? (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950">
                Atenção financeira: {alertaFinanceiro}.
              </p>
            ) : null}
            <button
              type="button"
              className="botao-principal w-full"
              onClick={() =>
                acao(`/api/painel/pedidos/${id}/aprovar`, {
                  prioridadeEntrega: prioridade,
                  observacaoInterna,
                  aguardarLiberacaoFinanceira: false,
                })
              }
            >
              Aprovar direto para produção
            </button>
            <button
              type="button"
              className="botao-secundario w-full"
              onClick={() =>
                acao(`/api/painel/pedidos/${id}/aprovar`, {
                  prioridadeEntrega: prioridade,
                  observacaoInterna,
                  aguardarLiberacaoFinanceira: true,
                })
              }
            >
              Enviar para liberação financeira
            </button>
          </div>

          <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="font-semibold">Pedir ajuste ao cliente</h2>
            <textarea
              className="campo min-h-28"
              placeholder="Motivo e orientação obrigatórios"
              value={motivoAjuste}
              onChange={(e) => setMotivoAjuste(e.target.value)}
            />
            <button
              type="button"
              className="botao-secundario w-full"
              onClick={() =>
                acao(`/api/painel/pedidos/${id}/pedir-ajuste`, { motivo: motivoAjuste })
              }
            >
              Pedir ajuste
            </button>
          </div>

          <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
            <h2 className="font-semibold">Recusar pedido</h2>
            <textarea
              className="campo min-h-28"
              placeholder="Motivo obrigatório"
              value={motivoRecusa}
              onChange={(e) => setMotivoRecusa(e.target.value)}
            />
            <button
              type="button"
              className="botao-secundario w-full"
              onClick={() =>
                acao(`/api/painel/pedidos/${id}/recusar`, { motivo: motivoRecusa })
              }
            >
              Recusar pedido
            </button>
          </div>
        </section>
      ) : (
        <p className="text-sm text-stone-600">
          {papel === "financeiro"
            ? "O financeiro acompanha o pedido. Aprovação, ajuste e recusa ficam com o dono."
            : "Este pedido não está aberto para nova validação."}
        </p>
      )}

      {podeFicha ? (
        <Link href={`/painel/pedidos/${id}/ficha`} className="botao-principal">
          Abrir ficha para o ERP
        </Link>
      ) : null}

      {aviso ? <p className="text-sm text-teal-900">{aviso}</p> : null}

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="font-semibold">Linha do tempo</h2>
        <ol className="mt-3 space-y-2 text-sm">
          {pedido.eventos.map((evento) => (
            <li key={evento.id} className="border-l-2 border-teal-800 pl-3">
              <p className="font-medium">
                {evento.tipo} · {formatarDataHoraPainel(evento.criadoEm)}
              </p>
              <p className="text-stone-600">
                {evento.autorNome}
                {evento.deStatus || evento.paraStatus
                  ? ` · ${evento.deStatus ?? "—"} → ${evento.paraStatus ?? "—"}`
                  : ""}
              </p>
              {evento.motivo ? <p>{evento.motivo}</p> : null}
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
