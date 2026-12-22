"use client";

import { useEffect, useMemo, useState } from "react";
import { formatarMoedaPainel } from "@/components/painel/formato";
import { ROTULO_PLANO, planoDaCondicao } from "@/lib/financeiro/regras";
import type {
  PainelFinanceiro,
  PlanoParcela,
  TituloReceber,
} from "@/lib/financeiro/tipos";
import { PLANOS_PARCELA } from "@/lib/financeiro/tipos";

const FORMAS = [
  { valor: "boleto", rotulo: "Boleto" },
  { valor: "pix", rotulo: "PIX" },
  { valor: "transferencia", rotulo: "Transferência" },
  { valor: "dinheiro", rotulo: "Dinheiro" },
  { valor: "cheque", rotulo: "Cheque" },
] as const;

function rotuloSituacao(valor: string) {
  if (valor === "atencao") return "Atenção";
  if (valor === "bloqueado") return "Bloqueado";
  return "Regular";
}

function rotuloTitulo(titulo: TituloReceber) {
  if (titulo.vencido) return "Vencido";
  if (titulo.status === "pago") return "Pago";
  if (titulo.status === "cancelado") return "Cancelado";
  return "Em aberto";
}

export default function PaginaFinanceiroPainel() {
  const [painel, setPainel] = useState<PainelFinanceiro | null>(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [periodo, setPeriodo] = useState("30");
  const [clienteId, setClienteId] = useState("");
  const [statusTitulo, setStatusTitulo] = useState("todos");
  const [planos, setPlanos] = useState<Record<string, PlanoParcela>>({});
  const [baixas, setBaixas] = useState<
    Record<string, { dataPagamento: string; formaPagamento: string; observacao: string }>
  >({});
  const [retencoes, setRetencoes] = useState<Record<string, string>>({});

  const consulta = useMemo(() => {
    const params = new URLSearchParams();
    params.set("periodo", periodo);
    if (clienteId) params.set("clienteId", clienteId);
    params.set("statusTitulo", statusTitulo);
    return params.toString();
  }, [periodo, clienteId, statusTitulo]);

  async function carregar() {
    const res = await fetch(`/api/painel/financeiro?${consulta}`);
    const dados = (await res.json()) as PainelFinanceiro & { mensagem?: string };
    if (!res.ok) {
      setErro(dados.mensagem ?? "Não foi possível carregar o financeiro.");
      setPainel(null);
      return;
    }
    setErro("");
    setPainel(dados);
  }

  useEffect(() => {
    fetch(`/api/painel/financeiro?${consulta}`)
      .then(async (res) => {
        const dados = (await res.json()) as PainelFinanceiro & { mensagem?: string };
        if (!res.ok) {
          setErro(dados.mensagem ?? "Não foi possível carregar o financeiro.");
          setPainel(null);
          return;
        }
        setErro("");
        setPainel(dados);
      })
      .catch(() => setErro("Não foi possível carregar o financeiro."));
  }, [consulta]);

  async function acao(url: string, corpo: unknown, sucesso: string) {
    setAviso("");
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corpo),
    });
    const dados = (await res.json()) as { mensagem?: string };
    if (!res.ok) {
      setAviso(dados.mensagem ?? "Não foi possível concluir a ação.");
      return;
    }
    setAviso(sucesso);
    await carregar();
  }

  if (erro) {
    return (
      <main className="space-y-3">
        <h1 className="text-2xl font-semibold">Financeiro</h1>
        <p className="text-sm text-red-700">{erro}</p>
      </main>
    );
  }

  if (!painel) return <p>Carregando financeiro...</p>;

  const kpis = painel.kpis;

  return (
    <main className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Painel financeiro</h1>
          <p className="text-sm text-stone-600">
            Indicadores, liberação de pedidos e contas a receber. Dados fictícios no modo de teste.
          </p>
        </div>
        <a
          className="botao-secundario"
          href={`/api/painel/financeiro/export.csv?${consulta}`}
        >
          Exportar CSV financeiro
        </a>
      </div>

      <section className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm md:grid-cols-3">
        <label className="text-sm font-medium">
          Período
          <select
            className="campo mt-1"
            value={periodo}
            onChange={(e) => setPeriodo(e.target.value)}
          >
            <option value="7">7 dias</option>
            <option value="30">30 dias</option>
            <option value="90">90 dias</option>
            <option value="todos">Todos</option>
          </select>
        </label>
        <label className="text-sm font-medium">
          Cliente
          <select
            className="campo mt-1"
            value={clienteId}
            onChange={(e) => setClienteId(e.target.value)}
          >
            <option value="">Todos</option>
            {painel.clientes.map((cliente) => (
              <option key={cliente.id} value={cliente.id}>
                {cliente.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-medium">
          Status do título
          <select
            className="campo mt-1"
            value={statusTitulo}
            onChange={(e) => setStatusTitulo(e.target.value)}
          >
            <option value="todos">Todos</option>
            <option value="em_aberto">Em aberto</option>
            <option value="vencido">Vencido</option>
            <option value="pago">Pago</option>
          </select>
        </label>
      </section>

      <section className="grid gap-3 md:grid-cols-3">
        <article className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
            Faturamento aprovado
          </p>
          <p className="mt-1 text-2xl font-semibold">
            {formatarMoedaPainel(kpis.faturamentoAprovado)}
          </p>
          <p className="text-sm text-stone-600">
            {kpis.quantidadePedidosAprovados} pedidos · ticket médio{" "}
            {formatarMoedaPainel(kpis.ticketMedio)}
          </p>
        </article>
        <article className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
            Aguardando liberação
          </p>
          <p className="mt-1 text-2xl font-semibold">{kpis.aguardandoQuantidade}</p>
          <p className="text-sm text-stone-600">
            {formatarMoedaPainel(kpis.aguardandoValor)}
          </p>
        </article>
        <article className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
            A receber em aberto
          </p>
          <p className="mt-1 text-2xl font-semibold">
            {formatarMoedaPainel(kpis.totalAberto)}
          </p>
          <p className="text-sm text-amber-800">
            A vencer em 7 dias: {formatarMoedaPainel(kpis.totalAVencer7Dias)}
          </p>
        </article>
        <article className="rounded-2xl border border-rose-200 bg-rose-50 p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-800">
            Vencido / em atraso
          </p>
          <p className="mt-1 text-2xl font-semibold text-rose-900">
            {formatarMoedaPainel(kpis.totalVencido)}
          </p>
          <p className="text-sm text-rose-800">
            {kpis.quantidadeVencidos} títulos vencidos
          </p>
        </article>
        <article className="rounded-2xl bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
            Recebido no período
          </p>
          <p className="mt-1 text-2xl font-semibold">
            {formatarMoedaPainel(kpis.totalRecebido)}
          </p>
        </article>
      </section>

      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="font-semibold">Ranking de clientes</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-stone-100 text-stone-600">
              <tr>
                <th className="px-3 py-2">Cliente</th>
                <th className="px-3 py-2">Faturamento aprovado</th>
                <th className="px-3 py-2">Saldo em aberto</th>
              </tr>
            </thead>
            <tbody>
              {kpis.ranking.length === 0 ? (
                <tr>
                  <td className="px-3 py-4 text-stone-500" colSpan={3}>
                    Sem movimento no filtro atual.
                  </td>
                </tr>
              ) : null}
              {kpis.ranking.map((item) => (
                <tr key={item.clienteId} className="border-t border-stone-100">
                  <td className="px-3 py-2">{item.clienteNome}</td>
                  <td className="px-3 py-2">
                    {formatarMoedaPainel(item.faturamentoAprovado)}
                  </td>
                  <td className="px-3 py-2">{formatarMoedaPainel(item.saldoAberto)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Fila de liberação financeira</h2>
        {painel.filaLiberacao.length === 0 ? (
          <p className="rounded-2xl bg-white p-4 text-sm text-stone-600 shadow-sm">
            Nenhum pedido aguardando liberação financeira.
          </p>
        ) : null}
        {painel.filaLiberacao.map((pedido) => (
          <article
            key={pedido.id}
            data-liberacao={pedido.numero}
            className="space-y-3 rounded-2xl bg-white p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">
                  {pedido.numero} · {pedido.clienteNome}
                </p>
                <p className="text-sm text-stone-600">
                  {formatarMoedaPainel(pedido.valorTotal)} · Aguardando liberação financeira
                </p>
              </div>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-950">
                {pedido.liberacaoFinanceira === "retido" ? "Retido" : "Pendente"}
              </span>
            </div>
            <div className="grid gap-2 rounded-xl bg-stone-50 p-3 text-sm md:grid-cols-2">
              <p>Limite: {formatarMoedaPainel(pedido.resumoCliente.limiteCredito ?? 0)}</p>
              <p>Saldo em aberto: {formatarMoedaPainel(pedido.resumoCliente.saldoAberto)}</p>
              <p>
                Títulos vencidos: {pedido.resumoCliente.titulosVencidos} ·{" "}
                {formatarMoedaPainel(pedido.resumoCliente.valorVencido)}
              </p>
              <p>
                Condição padrão: {pedido.resumoCliente.condicaoPagamentoPadrao ?? "não definida"}
              </p>
              <p>Situação: {rotuloSituacao(pedido.resumoCliente.situacaoFinanceira)}</p>
            </div>
            {pedido.resumoCliente.alerta ? (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-950">
                Atenção: {pedido.resumoCliente.alerta}.
              </p>
            ) : null}
            {pedido.observacaoRetencao ? (
              <p className="text-sm text-stone-600">
                Retenção interna: {pedido.observacaoRetencao}
              </p>
            ) : null}
            <div className="grid gap-2 md:grid-cols-[1fr_auto_auto]">
              <input
                className="campo"
                placeholder="Observação interna de retenção"
                value={retencoes[pedido.id] ?? ""}
                onChange={(e) =>
                  setRetencoes({ ...retencoes, [pedido.id]: e.target.value })
                }
              />
              <button
                type="button"
                className="botao-secundario"
                onClick={() =>
                  acao(
                    `/api/painel/financeiro/pedidos/${pedido.id}/reter`,
                    { observacao: retencoes[pedido.id] ?? "" },
                    "Retenção registrada. O cliente não vê o motivo interno.",
                  )
                }
              >
                Registrar retenção
              </button>
              <button
                type="button"
                className="botao-principal"
                onClick={() =>
                  acao(
                    `/api/painel/financeiro/pedidos/${pedido.id}/liberar`,
                    {},
                    "Pedido liberado para produção.",
                  )
                }
              >
                Liberar para produção
              </button>
            </div>
          </article>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Gerar parcelas de pedidos aprovados</h2>
        {painel.pedidosParaParcelar.length === 0 ? (
          <p className="rounded-2xl bg-white p-4 text-sm text-stone-600 shadow-sm">
            Não há pedido aprovado sem parcelas.
          </p>
        ) : null}
        {painel.pedidosParaParcelar.map((pedido) => {
          const plano =
            planos[pedido.id] ?? planoDaCondicao(pedido.condicaoPagamentoPadrao);
          return (
            <article
              key={pedido.id}
              className="flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4 shadow-sm"
            >
              <div className="min-w-48 flex-1">
                <p className="font-semibold">
                  {pedido.numero} · {pedido.clienteNome}
                </p>
                <p className="text-sm text-stone-600">
                  {formatarMoedaPainel(pedido.valorTotal)}
                </p>
              </div>
              <label className="text-sm">
                Plano
                <select
                  className="campo mt-1"
                  value={plano}
                  onChange={(e) =>
                    setPlanos({
                      ...planos,
                      [pedido.id]: e.target.value as PlanoParcela,
                    })
                  }
                >
                  {PLANOS_PARCELA.map((item) => (
                    <option key={item} value={item}>
                      {ROTULO_PLANO[item]}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="botao-principal"
                onClick={() =>
                  acao(
                    "/api/painel/financeiro/parcelas",
                    { pedidoId: pedido.id, plano },
                    "Parcelas geradas.",
                  )
                }
              >
                Gerar parcelas
              </button>
            </article>
          );
        })}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Contas a receber</h2>
          <a
            className="botao-secundario"
            href={`/api/painel/financeiro/export.csv?${consulta}`}
          >
            Exportar CSV financeiro
          </a>
        </div>
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-stone-100 text-stone-600">
              <tr>
                <th className="px-3 py-2">Pedido</th>
                <th className="px-3 py-2">Cliente</th>
                <th className="px-3 py-2">Parcela</th>
                <th className="px-3 py-2">Valor</th>
                <th className="px-3 py-2">Vencimento</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Baixa</th>
              </tr>
            </thead>
            <tbody>
              {painel.titulos.length === 0 ? (
                <tr>
                  <td className="px-3 py-4 text-stone-500" colSpan={7}>
                    Nenhum título neste filtro.
                  </td>
                </tr>
              ) : null}
              {painel.titulos.map((titulo) => {
                const baixa = baixas[titulo.id] ?? {
                  dataPagamento: new Date().toISOString().slice(0, 10),
                  formaPagamento: "pix",
                  observacao: "",
                };
                return (
                  <tr
                    key={titulo.id}
                    className={`border-t border-stone-100 ${
                      titulo.vencido ? "bg-rose-50" : ""
                    }`}
                  >
                    <td className="px-3 py-3 font-semibold">{titulo.pedidoNumero}</td>
                    <td className="px-3 py-3">{titulo.clienteNome}</td>
                    <td className="px-3 py-3">
                      {titulo.numeroParcela}/{titulo.totalParcelas}
                    </td>
                    <td className="px-3 py-3">{formatarMoedaPainel(titulo.valor)}</td>
                    <td className="px-3 py-3">{titulo.dataVencimento}</td>
                    <td className="px-3 py-3">
                      <span
                        className={
                          titulo.vencido
                            ? "font-semibold text-rose-800"
                            : titulo.status === "pago"
                              ? "font-semibold text-teal-800"
                              : ""
                        }
                      >
                        {rotuloTitulo(titulo)}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      {titulo.status === "em_aberto" ? (
                        <div className="flex min-w-72 flex-col gap-2">
                          <input
                            type="date"
                            className="campo"
                            value={baixa.dataPagamento}
                            onChange={(e) =>
                              setBaixas({
                                ...baixas,
                                [titulo.id]: { ...baixa, dataPagamento: e.target.value },
                              })
                            }
                          />
                          <select
                            className="campo"
                            value={baixa.formaPagamento}
                            onChange={(e) =>
                              setBaixas({
                                ...baixas,
                                [titulo.id]: { ...baixa, formaPagamento: e.target.value },
                              })
                            }
                          >
                            {FORMAS.map((forma) => (
                              <option key={forma.valor} value={forma.valor}>
                                {forma.rotulo}
                              </option>
                            ))}
                          </select>
                          <input
                            className="campo"
                            placeholder="Observação da baixa"
                            value={baixa.observacao}
                            onChange={(e) =>
                              setBaixas({
                                ...baixas,
                                [titulo.id]: { ...baixa, observacao: e.target.value },
                              })
                            }
                          />
                          <button
                            type="button"
                            className="botao-secundario"
                            onClick={() =>
                              acao(
                                `/api/painel/financeiro/titulos/${titulo.id}/baixa`,
                                baixa,
                                "Pagamento registrado.",
                              )
                            }
                          >
                            Registrar baixa
                          </button>
                        </div>
                      ) : (
                        <span className="text-stone-500">
                          {titulo.dataPagamento ?? "—"}
                          {titulo.formaPagamento ? ` · ${titulo.formaPagamento}` : ""}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {aviso ? <p className="text-sm text-teal-900">{aviso}</p> : null}
    </main>
  );
}
