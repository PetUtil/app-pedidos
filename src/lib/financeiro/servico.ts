import { modoDemoAtivo } from "@/lib/ambiente";
import {
  atualizarFinanceiroClienteDemo,
  baixarTituloDemo,
  exportarCsvFinanceiroDemo,
  gerarParcelasPedidoDemo,
  liberarPedidoFinanceiroDemo,
  listarPainelFinanceiroDemo,
  obterResumoClienteFinanceiroDemo,
  reterPedidoFinanceiroDemo,
} from "@/lib/demo/financeiro";
import { gerarCsvFinanceiro } from "@/lib/financeiro/csv";
import {
  calcularKpis,
  filtrarPeriodoValido,
  filtrarStatusTituloValido,
  filtrarTitulos,
  hojeIso,
  montarResumoCliente,
  tituloEstaVencido,
} from "@/lib/financeiro/regras";
import type {
  ClienteFinanceiro,
  FormaPagamento,
  PainelFinanceiro,
  PlanoParcela,
  ResumoClienteFinanceiro,
  SituacaoFinanceira,
  TituloReceber,
} from "@/lib/financeiro/tipos";
import {
  exigirPermissao,
  podeGerirFinanceiro,
  podeVerFinanceiro,
} from "@/lib/painel/permissoes";
import type { SessaoPainel } from "@/lib/painel/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";

function autor(sessao: SessaoPainel) {
  return { id: sessao.perfilId, nome: sessao.nome, papel: sessao.papel };
}

function usarDemo(sessao: SessaoPainel) {
  return sessao.modo === "demo" || modoDemoAtivo();
}

export async function listarPainelFinanceiro(
  sessao: SessaoPainel,
  filtros: { periodo?: string; clienteId?: string; statusTitulo?: string },
): Promise<PainelFinanceiro> {
  if (usarDemo(sessao)) {
    return listarPainelFinanceiroDemo(autor(sessao), filtros);
  }

  exigirPermissao(
    podeVerFinanceiro(sessao.papel),
    "Sem permissão para ver o painel financeiro.",
  );

  const supabase = await criarClienteServidor();
  const hoje = hojeIso();
  const { data: clientesDb } = await supabase
    .from("clientes_financeiro")
    .select("id, nome, codigo_erp, limite_credito, condicao_pagamento_padrao, situacao_financeira")
    .order("nome");

  const clientes: ClienteFinanceiro[] = (clientesDb ?? []).map((item) => ({
    id: item.id,
    nome: item.nome,
    codigoErp: item.codigo_erp,
    limiteCredito: item.limite_credito == null ? null : Number(item.limite_credito),
    condicaoPagamentoPadrao: item.condicao_pagamento_padrao,
    situacaoFinanceira: (item.situacao_financeira ?? "regular") as SituacaoFinanceira,
  }));

  const { data: pedidosDb } = await supabase
    .from("pedidos")
    .select("id, numero, cliente_id, status, valor_total, aprovado_em, enviado_em, liberacao_financeira, prioridade_entrega")
    .neq("status", "rascunho");

  const { data: titulosDb } = await supabase
    .from("titulos_receber")
    .select(
      "id, pedido_id, cliente_id, numero_parcela, total_parcelas, valor, data_vencimento, data_pagamento, forma_pagamento, status, observacao, criado_por, criado_em, atualizado_em",
    )
    .order("data_vencimento");

  const pedidos = (pedidosDb ?? []).map((pedido) => {
    const cliente = clientes.find((item) => item.id === pedido.cliente_id);
    return {
      id: pedido.id,
      numero: pedido.numero ?? "",
      clienteId: pedido.cliente_id,
      clienteNome: cliente?.nome ?? "Cliente",
      status: pedido.status,
      valorTotal: Number(pedido.valor_total ?? 0),
      aprovadoEm: pedido.aprovado_em,
      enviadoEm: pedido.enviado_em ?? "",
      liberacaoFinanceira: pedido.liberacao_financeira,
    };
  });

  const titulos: TituloReceber[] = (titulosDb ?? []).map((titulo) => {
    const pedido = pedidos.find((item) => item.id === titulo.pedido_id);
    const cliente = clientes.find((item) => item.id === titulo.cliente_id);
    return {
      id: titulo.id,
      pedidoId: titulo.pedido_id,
      pedidoNumero: pedido?.numero ?? "",
      clienteId: titulo.cliente_id,
      clienteNome: cliente?.nome ?? "Cliente",
      clienteCodigoErp: cliente?.codigoErp ?? null,
      numeroParcela: titulo.numero_parcela,
      totalParcelas: titulo.total_parcelas,
      valor: Number(titulo.valor),
      dataVencimento: titulo.data_vencimento,
      dataPagamento: titulo.data_pagamento,
      formaPagamento: titulo.forma_pagamento as FormaPagamento | null,
      status: titulo.status,
      observacao: titulo.observacao,
      criadoPor: titulo.criado_por,
      criadoEm: titulo.criado_em,
      atualizadoEm: titulo.atualizado_em,
      vencido: tituloEstaVencido(
        { status: titulo.status, dataVencimento: titulo.data_vencimento },
        hoje,
      ),
    };
  });

  const filtrosOk = {
    periodo: filtrarPeriodoValido(filtros.periodo ?? "30"),
    clienteId: filtros.clienteId || undefined,
    statusTitulo: filtrarStatusTituloValido(filtros.statusTitulo ?? "todos"),
  };

  const pedidosComTitulo = new Set(
    titulos.filter((titulo) => titulo.status !== "cancelado").map((titulo) => titulo.pedidoId),
  );

  return {
    kpis: calcularKpis({ pedidos, titulos, clientes, filtros: filtrosOk, hoje }),
    titulos: filtrarTitulos(titulos, filtrosOk, hoje),
    filaLiberacao: (pedidosDb ?? [])
      .filter((pedido) => pedido.status === "aguardando_liberacao_financeira")
      .filter((pedido) =>
        filtrosOk.clienteId ? pedido.cliente_id === filtrosOk.clienteId : true,
      )
      .map((pedido) => {
        const cliente =
          clientes.find((item) => item.id === pedido.cliente_id) ?? {
            id: pedido.cliente_id,
            nome: "Cliente",
            codigoErp: null,
            limiteCredito: null,
            condicaoPagamentoPadrao: null,
            situacaoFinanceira: "regular" as const,
          };
        return {
          id: pedido.id,
          numero: pedido.numero ?? "",
          clienteId: pedido.cliente_id,
          clienteNome: cliente.nome,
          valorTotal: Number(pedido.valor_total ?? 0),
          aprovadoEm: pedido.aprovado_em,
          prioridadeEntrega: pedido.prioridade_entrega,
          liberacaoFinanceira: pedido.liberacao_financeira,
          observacaoRetencao: null,
          resumoCliente: montarResumoCliente({
            cliente,
            titulos,
            valorPedido: Number(pedido.valor_total ?? 0),
            hoje,
          }),
        };
      }),
    pedidosParaParcelar: pedidos
      .filter((pedido) =>
        ["aprovado", "expedido_producao", "em_producao_separacao", "expedido_transporte"].includes(
          pedido.status,
        ),
      )
      .filter((pedido) => !pedidosComTitulo.has(pedido.id))
      .filter((pedido) =>
        filtrosOk.clienteId ? pedido.clienteId === filtrosOk.clienteId : true,
      )
      .map((pedido) => ({
        id: pedido.id,
        numero: pedido.numero,
        clienteId: pedido.clienteId,
        clienteNome: pedido.clienteNome,
        valorTotal: pedido.valorTotal,
        status: pedido.status,
        condicaoPagamentoPadrao:
          clientes.find((item) => item.id === pedido.clienteId)?.condicaoPagamentoPadrao ??
          null,
      })),
    clientes,
  };
}

export async function obterResumoClienteFinanceiro(
  sessao: SessaoPainel,
  clienteId: string,
  valorPedido = 0,
): Promise<ResumoClienteFinanceiro> {
  if (usarDemo(sessao)) {
    return obterResumoClienteFinanceiroDemo(autor(sessao), clienteId, valorPedido);
  }
  exigirPermissao(
    podeVerFinanceiro(sessao.papel),
    "Sem permissão para ver o resumo financeiro do cliente.",
  );
  const painel = await listarPainelFinanceiro(sessao, { periodo: "todos" });
  const cliente = painel.clientes.find((item) => item.id === clienteId);
  if (!cliente) {
    throw new Error("Cliente não encontrado.");
  }
  return montarResumoCliente({
    cliente,
    titulos: painel.titulos,
    valorPedido,
    hoje: hojeIso(),
  });
}

export async function atualizarFinanceiroCliente(
  sessao: SessaoPainel,
  clienteId: string,
  dados: {
    limiteCredito: number | null;
    condicaoPagamentoPadrao: string | null;
    situacaoFinanceira: SituacaoFinanceira;
  },
) {
  if (usarDemo(sessao)) {
    return atualizarFinanceiroClienteDemo(autor(sessao), clienteId, dados);
  }
  exigirPermissao(
    podeGerirFinanceiro(sessao.papel),
    "Somente o dono ou o financeiro pode editar a condição financeira.",
  );
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("atualizar_financeiro_cliente", {
    p_cliente_id: clienteId,
    p_limite_credito: dados.limiteCredito,
    p_condicao_pagamento: dados.condicaoPagamentoPadrao,
    p_situacao_financeira: dados.situacaoFinanceira,
  });
  if (error) throw new Error(error.message);
  return obterResumoClienteFinanceiro(sessao, clienteId);
}

export async function liberarPedidoFinanceiro(
  sessao: SessaoPainel,
  pedidoId: string,
  observacao?: string,
) {
  if (usarDemo(sessao)) {
    return liberarPedidoFinanceiroDemo(autor(sessao), pedidoId, observacao);
  }
  exigirPermissao(
    podeGerirFinanceiro(sessao.papel),
    "Somente o dono ou o financeiro pode liberar o pedido.",
  );
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("liberar_pedido_financeiro", {
    p_pedido_id: pedidoId,
    p_observacao: observacao ?? null,
  });
  if (error) throw new Error(error.message);
  return { id: pedidoId, status: "aprovado" };
}

export async function reterPedidoFinanceiro(
  sessao: SessaoPainel,
  pedidoId: string,
  observacao: string,
) {
  if (usarDemo(sessao)) {
    return reterPedidoFinanceiroDemo(autor(sessao), pedidoId, observacao);
  }
  exigirPermissao(
    podeGerirFinanceiro(sessao.papel),
    "Somente o dono ou o financeiro pode reter o pedido.",
  );
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("reter_pedido_financeiro", {
    p_pedido_id: pedidoId,
    p_observacao: observacao,
  });
  if (error) throw new Error(error.message);
  return { id: pedidoId, status: "aguardando_liberacao_financeira" };
}

export async function gerarParcelasPedido(
  sessao: SessaoPainel,
  pedidoId: string,
  plano: PlanoParcela,
) {
  if (usarDemo(sessao)) {
    return gerarParcelasPedidoDemo(autor(sessao), pedidoId, plano);
  }
  exigirPermissao(
    podeGerirFinanceiro(sessao.papel),
    "Somente o dono ou o financeiro pode gerar parcelas.",
  );
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("gerar_parcelas_pedido", {
    p_pedido_id: pedidoId,
    p_plano: plano,
  });
  if (error) throw new Error(error.message);
  const painel = await listarPainelFinanceiro(sessao, { periodo: "todos" });
  return painel.titulos.filter((titulo) => titulo.pedidoId === pedidoId);
}

export async function baixarTitulo(
  sessao: SessaoPainel,
  tituloId: string,
  dados: {
    dataPagamento: string;
    formaPagamento: FormaPagamento;
    observacao?: string;
  },
) {
  if (usarDemo(sessao)) {
    return baixarTituloDemo(autor(sessao), tituloId, dados);
  }
  exigirPermissao(
    podeGerirFinanceiro(sessao.papel),
    "Somente o dono ou o financeiro pode baixar o título.",
  );
  const supabase = await criarClienteServidor();
  const { error } = await supabase.rpc("baixar_titulo_receber", {
    p_titulo_id: tituloId,
    p_data_pagamento: dados.dataPagamento,
    p_forma_pagamento: dados.formaPagamento,
    p_observacao: dados.observacao ?? null,
  });
  if (error) throw new Error(error.message);
  const painel = await listarPainelFinanceiro(sessao, { periodo: "todos", statusTitulo: "pago" });
  return painel.titulos.find((titulo) => titulo.id === tituloId);
}

export async function exportarCsvFinanceiro(
  sessao: SessaoPainel,
  filtros: { periodo?: string; clienteId?: string; statusTitulo?: string },
) {
  if (usarDemo(sessao)) {
    return exportarCsvFinanceiroDemo(autor(sessao), filtros);
  }
  const painel = await listarPainelFinanceiro(sessao, filtros);
  return gerarCsvFinanceiro(painel.titulos);
}
