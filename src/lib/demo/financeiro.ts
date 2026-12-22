import type { PapelInterno } from "@/lib/papeis";
import {
  exigirPermissao,
  podeGerirFinanceiro,
  podeVerFinanceiro,
} from "@/lib/painel/permissoes";
import { transicaoPermitida } from "@/lib/pedidos/transicoes";
import {
  calcularKpis,
  filtrarPeriodoValido,
  filtrarStatusTituloValido,
  filtrarTitulos,
  gerarParcelas,
  hojeIso,
  montarResumoCliente,
  planoDaCondicao,
  somarDiasIso,
  tituloEstaVencido,
} from "@/lib/financeiro/regras";
import type {
  ClienteFinanceiro,
  FiltrosFinanceiro,
  FormaPagamento,
  PainelFinanceiro,
  PedidoFinanceiroResumo,
  PedidoLiberacaoFinanceira,
  PedidoParaParcelar,
  PlanoParcela,
  ResumoClienteFinanceiro,
  SituacaoFinanceira,
  TituloReceber,
} from "@/lib/financeiro/tipos";
import { gerarCsvFinanceiro } from "@/lib/financeiro/csv";
import {
  CLIENTE_ALFA_ID,
  CLIENTE_BETA_ID,
} from "@/lib/demo/ids";
import {
  catalogoDemoAtual,
  novoEvento,
  obterLojaDemo,
  obterPedidoLoja,
  persistirLojaDemo,
  type ClienteLoja,
  type PedidoLoja,
  type TituloLoja,
} from "@/lib/demo/loja";

type AutorPainel = {
  id: string;
  nome: string;
  papel: PapelInterno;
};

function clienteDaLoja(clienteId: string): ClienteLoja | undefined {
  return obterLojaDemo().clientes.find((item) => item.id === clienteId);
}

function paraClienteFinanceiro(cliente: ClienteLoja): ClienteFinanceiro {
  return {
    id: cliente.id,
    nome: cliente.nome,
    codigoErp: cliente.codigoErp,
    limiteCredito: cliente.limiteCredito,
    condicaoPagamentoPadrao: cliente.condicaoPagamentoPadrao,
    situacaoFinanceira: cliente.situacaoFinanceira,
  };
}

function paraTitulo(titulo: TituloLoja, hoje: string): TituloReceber {
  const pedido = obterPedidoLoja(titulo.pedidoId);
  const cliente = clienteDaLoja(titulo.clienteId);
  return {
    id: titulo.id,
    pedidoId: titulo.pedidoId,
    pedidoNumero: pedido?.numero ?? "",
    clienteId: titulo.clienteId,
    clienteNome: cliente?.nome ?? "Cliente",
    clienteCodigoErp: cliente?.codigoErp ?? null,
    numeroParcela: titulo.numeroParcela,
    totalParcelas: titulo.totalParcelas,
    valor: titulo.valor,
    dataVencimento: titulo.dataVencimento,
    dataPagamento: titulo.dataPagamento,
    formaPagamento: titulo.formaPagamento,
    status: titulo.status,
    observacao: titulo.observacao,
    criadoPor: titulo.criadoPor,
    criadoEm: titulo.criadoEm,
    atualizadoEm: titulo.atualizadoEm,
    vencido: tituloEstaVencido(titulo, hoje),
  };
}

function pedidosResumo(): PedidoFinanceiroResumo[] {
  return obterLojaDemo().pedidos.map((pedido) => {
    const cliente = clienteDaLoja(pedido.clienteId);
    return {
      id: pedido.id,
      numero: pedido.numero,
      clienteId: pedido.clienteId,
      clienteNome: cliente?.nome ?? "Cliente",
      status: pedido.status,
      valorTotal: pedido.valorTotal,
      aprovadoEm: pedido.aprovadoEm,
      enviadoEm: pedido.enviadoEm,
      liberacaoFinanceira: pedido.liberacaoFinanceira,
    };
  });
}

function criarPedidoHistorico(params: {
  clienteId: string;
  numero: string;
  status: PedidoLoja["status"];
  valorTotal: number;
  aprovadoEm: string;
  liberacaoFinanceira: PedidoLoja["liberacaoFinanceira"];
}): PedidoLoja {
  const produto = catalogoDemoAtual().find((item) => item.publicado && item.vendavel);
  const quantidade = 2;
  const preco = produto ? params.valorTotal / quantidade : params.valorTotal;
  return {
    id: crypto.randomUUID(),
    numero: params.numero,
    clienteId: params.clienteId,
    chaveIdempotencia: `fin-${params.numero}`,
    status: params.status,
    enviadoEm: params.aprovadoEm,
    observacaoGeral: "Pedido fictício do cenário financeiro.",
    valorTotal: params.valorTotal,
    itens: produto
      ? [
          {
            produtoId: produto.id,
            referencia: produto.referencia,
            nomeComercial: produto.nomeComercial,
            descricaoErp: produto.descricaoErp,
            unidade: produto.unidade,
            quantidade,
            observacao: null,
            precoUnitarioAplicado: preco,
            origemPreco: "balcao",
            subtotal: params.valorTotal,
            separado: false,
            quantidadeSeparada: null,
          },
        ]
      : [],
    motivoAjuste: null,
    motivoRecusa: null,
    prioridadeEntrega: "normal",
    observacaoInterna: null,
    aprovadoPor: "Karlen (teste)",
    aprovadoEm: params.aprovadoEm,
    liberacaoFinanceira: params.liberacaoFinanceira,
    erpLancado: false,
    erpReferencia: null,
    erpLancadoPor: null,
    erpLancadoEm: null,
    volumesPreparados: null,
    eventos: [
      novoEvento({
        tipo: "aprovacao",
        deStatus: "em_validacao",
        paraStatus: params.status,
        autorNome: "Karlen (teste)",
        autorPapel: "dono",
        visivelCliente: true,
      }),
    ],
  };
}

function criarTitulo(params: {
  pedido: PedidoLoja;
  numeroParcela: number;
  totalParcelas: number;
  valor: number;
  dataVencimento: string;
  status: TituloLoja["status"];
  dataPagamento?: string | null;
  formaPagamento?: TituloLoja["formaPagamento"];
  observacao?: string | null;
}): TituloLoja {
  const agora = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    pedidoId: params.pedido.id,
    clienteId: params.pedido.clienteId,
    numeroParcela: params.numeroParcela,
    totalParcelas: params.totalParcelas,
    valor: params.valor,
    dataVencimento: params.dataVencimento,
    dataPagamento: params.dataPagamento ?? null,
    formaPagamento: params.formaPagamento ?? null,
    status: params.status,
    observacao: params.observacao ?? null,
    criadoPor: "Remerson (teste)",
    criadoEm: agora,
    atualizadoEm: agora,
  };
}

/** Cenário fictício para o painel financeiro no modo de teste. */
export function garantirCenarioFinanceiroDemo() {
  const loja = obterLojaDemo();
  if (loja.cenarioFinanceiro) {
    return;
  }

  const hoje = hojeIso();
  const alfaAprovado = criarPedidoHistorico({
    clienteId: CLIENTE_ALFA_ID,
    numero: `PED-${String(loja.sequencia).padStart(4, "0")}`,
    status: "aprovado",
    valorTotal: 1800,
    aprovadoEm: `${somarDiasIso(hoje, -12)}T10:00:00.000Z`,
    liberacaoFinanceira: "nao_aplicavel",
  });
  loja.sequencia += 1;

  const betaAprovado = criarPedidoHistorico({
    clienteId: CLIENTE_BETA_ID,
    numero: `PED-${String(loja.sequencia).padStart(4, "0")}`,
    status: "expedido_transporte",
    valorTotal: 960,
    aprovadoEm: `${somarDiasIso(hoje, -20)}T11:00:00.000Z`,
    liberacaoFinanceira: "nao_aplicavel",
  });
  loja.sequencia += 1;

  const alfaEspera = criarPedidoHistorico({
    clienteId: CLIENTE_ALFA_ID,
    numero: `PED-${String(loja.sequencia).padStart(4, "0")}`,
    status: "aguardando_liberacao_financeira",
    valorTotal: 2100,
    aprovadoEm: `${somarDiasIso(hoje, -1)}T09:30:00.000Z`,
    liberacaoFinanceira: "pendente",
  });
  loja.sequencia += 1;

  const betaParcelar = criarPedidoHistorico({
    clienteId: CLIENTE_BETA_ID,
    numero: `PED-${String(loja.sequencia).padStart(4, "0")}`,
    status: "aprovado",
    valorTotal: 100,
    aprovadoEm: `${somarDiasIso(hoje, -3)}T14:00:00.000Z`,
    liberacaoFinanceira: "nao_aplicavel",
  });
  loja.sequencia += 1;

  loja.pedidos.unshift(betaParcelar, alfaEspera, betaAprovado, alfaAprovado);

  loja.titulos.push(
    criarTitulo({
      pedido: alfaAprovado,
      numeroParcela: 1,
      totalParcelas: 2,
      valor: 900,
      dataVencimento: somarDiasIso(hoje, -8),
      status: "em_aberto",
      observacao: "Parcela fictícia vencida.",
    }),
    criarTitulo({
      pedido: alfaAprovado,
      numeroParcela: 2,
      totalParcelas: 2,
      valor: 900,
      dataVencimento: somarDiasIso(hoje, 5),
      status: "em_aberto",
    }),
    criarTitulo({
      pedido: betaAprovado,
      numeroParcela: 1,
      totalParcelas: 1,
      valor: 960,
      dataVencimento: somarDiasIso(hoje, -18),
      status: "pago",
      dataPagamento: somarDiasIso(hoje, -15),
      formaPagamento: "pix",
      observacao: "Baixa fictícia de teste.",
    }),
  );

  loja.cenarioFinanceiro = true;
  persistirLojaDemo();
}

function titulosDemo(hoje: string): TituloReceber[] {
  return obterLojaDemo().titulos.map((titulo) => paraTitulo(titulo, hoje));
}

export function listarPainelFinanceiroDemo(
  autor: AutorPainel,
  filtrosBrutos: { periodo?: string; clienteId?: string; statusTitulo?: string },
): PainelFinanceiro {
  exigirPermissao(
    podeVerFinanceiro(autor.papel),
    "Sem permissão para ver o painel financeiro.",
  );
  garantirCenarioFinanceiroDemo();

  const hoje = hojeIso();
  const filtros: FiltrosFinanceiro = {
    periodo: filtrarPeriodoValido(filtrosBrutos.periodo ?? "30"),
    clienteId: filtrosBrutos.clienteId || undefined,
    statusTitulo: filtrarStatusTituloValido(filtrosBrutos.statusTitulo ?? "todos"),
  };

  const clientes = obterLojaDemo().clientes.map(paraClienteFinanceiro);
  const titulos = titulosDemo(hoje);
  const pedidos = pedidosResumo();
  const kpis = calcularKpis({ pedidos, titulos, clientes, filtros, hoje });

  const filaLiberacao: PedidoLiberacaoFinanceira[] = obterLojaDemo()
    .pedidos.filter((pedido) => pedido.status === "aguardando_liberacao_financeira")
    .filter((pedido) => (filtros.clienteId ? pedido.clienteId === filtros.clienteId : true))
    .map((pedido) => {
      const cliente = clienteDaLoja(pedido.clienteId);
      const financeiro = cliente
        ? paraClienteFinanceiro(cliente)
        : {
            id: pedido.clienteId,
            nome: "Cliente",
            codigoErp: null,
            limiteCredito: null,
            condicaoPagamentoPadrao: null,
            situacaoFinanceira: "regular" as const,
          };
      const retencao = [...pedido.eventos]
        .reverse()
        .find((evento) => evento.tipo === "retencao_financeira");
      return {
        id: pedido.id,
        numero: pedido.numero,
        clienteId: pedido.clienteId,
        clienteNome: financeiro.nome,
        valorTotal: pedido.valorTotal,
        aprovadoEm: pedido.aprovadoEm,
        prioridadeEntrega: pedido.prioridadeEntrega,
        liberacaoFinanceira: pedido.liberacaoFinanceira,
        observacaoRetencao: retencao?.motivo ?? null,
        resumoCliente: montarResumoCliente({
          cliente: financeiro,
          titulos,
          valorPedido: pedido.valorTotal,
          hoje,
        }),
      };
    });

  const pedidosComTitulo = new Set(
    obterLojaDemo()
      .titulos.filter((titulo) => titulo.status !== "cancelado")
      .map((titulo) => titulo.pedidoId),
  );

  const pedidosParaParcelar: PedidoParaParcelar[] = obterLojaDemo()
    .pedidos.filter((pedido) =>
      ["aprovado", "expedido_producao", "em_producao_separacao", "expedido_transporte"].includes(
        pedido.status,
      ),
    )
    .filter((pedido) => !pedidosComTitulo.has(pedido.id))
    .filter((pedido) => (filtros.clienteId ? pedido.clienteId === filtros.clienteId : true))
    .map((pedido) => {
      const cliente = clienteDaLoja(pedido.clienteId);
      return {
        id: pedido.id,
        numero: pedido.numero,
        clienteId: pedido.clienteId,
        clienteNome: cliente?.nome ?? "Cliente",
        valorTotal: pedido.valorTotal,
        status: pedido.status,
        condicaoPagamentoPadrao: cliente?.condicaoPagamentoPadrao ?? null,
      };
    });

  return {
    kpis,
    titulos: filtrarTitulos(titulos, filtros, hoje),
    filaLiberacao,
    pedidosParaParcelar,
    clientes,
  };
}

export function obterResumoClienteFinanceiroDemo(
  autor: AutorPainel,
  clienteId: string,
  valorPedido = 0,
): ResumoClienteFinanceiro {
  exigirPermissao(
    podeVerFinanceiro(autor.papel),
    "Sem permissão para ver o resumo financeiro do cliente.",
  );
  garantirCenarioFinanceiroDemo();
  const cliente = clienteDaLoja(clienteId);
  if (!cliente) {
    throw new Error("Cliente não encontrado.");
  }
  return montarResumoCliente({
    cliente: paraClienteFinanceiro(cliente),
    titulos: titulosDemo(hojeIso()),
    valorPedido,
    hoje: hojeIso(),
  });
}

export function atualizarFinanceiroClienteDemo(
  autor: AutorPainel,
  clienteId: string,
  dados: {
    limiteCredito: number | null;
    condicaoPagamentoPadrao: string | null;
    situacaoFinanceira: SituacaoFinanceira;
  },
): ClienteFinanceiro {
  exigirPermissao(
    podeGerirFinanceiro(autor.papel),
    "Somente o dono ou o financeiro pode editar a condição financeira.",
  );
  const cliente = clienteDaLoja(clienteId);
  if (!cliente) {
    throw new Error("Cliente não encontrado.");
  }
  if (dados.limiteCredito != null && dados.limiteCredito < 0) {
    throw new Error("O limite de crédito não pode ser negativo.");
  }
  cliente.limiteCredito = dados.limiteCredito;
  cliente.condicaoPagamentoPadrao = dados.condicaoPagamentoPadrao?.trim() || null;
  cliente.situacaoFinanceira = dados.situacaoFinanceira;
  persistirLojaDemo();
  return paraClienteFinanceiro(cliente);
}

export function liberarPedidoFinanceiroDemo(
  autor: AutorPainel,
  pedidoId: string,
  observacao?: string,
): { id: string; status: string } {
  exigirPermissao(
    podeGerirFinanceiro(autor.papel),
    "Somente o dono ou o financeiro pode liberar o pedido.",
  );
  const pedido = obterPedidoLoja(pedidoId);
  if (!pedido) {
    throw new Error("Pedido não encontrado.");
  }
  if (!transicaoPermitida(pedido.status, "aprovado", autor.papel)) {
    throw new Error("Só é possível liberar um pedido aguardando o financeiro.");
  }
  const deStatus = pedido.status;
  pedido.status = "aprovado";
  pedido.liberacaoFinanceira = "liberado";
  pedido.eventos.push(
    novoEvento({
      tipo: "liberacao_financeira",
      deStatus,
      paraStatus: "aprovado",
      autorNome: autor.nome,
      autorPapel: autor.papel,
      motivo: "Pedido confirmado.",
      visivelCliente: true,
    }),
  );
  if (observacao?.trim()) {
    pedido.eventos.push(
      novoEvento({
        tipo: "observacao_financeira",
        deStatus: "aprovado",
        paraStatus: "aprovado",
        autorNome: autor.nome,
        autorPapel: autor.papel,
        motivo: observacao.trim(),
        visivelCliente: false,
      }),
    );
  }
  persistirLojaDemo();
  return { id: pedido.id, status: pedido.status };
}

export function reterPedidoFinanceiroDemo(
  autor: AutorPainel,
  pedidoId: string,
  observacao: string,
) {
  exigirPermissao(
    podeGerirFinanceiro(autor.papel),
    "Somente o dono ou o financeiro pode reter o pedido.",
  );
  const texto = observacao.trim();
  if (texto.length < 3) {
    throw new Error("Informe a observação interna da retenção.");
  }
  const pedido = obterPedidoLoja(pedidoId);
  if (!pedido) {
    throw new Error("Pedido não encontrado.");
  }
  if (pedido.status !== "aguardando_liberacao_financeira") {
    throw new Error("Só é possível reter um pedido aguardando o financeiro.");
  }
  pedido.liberacaoFinanceira = "retido";
  pedido.eventos.push(
    novoEvento({
      tipo: "retencao_financeira",
      deStatus: pedido.status,
      paraStatus: pedido.status,
      autorNome: autor.nome,
      autorPapel: autor.papel,
      motivo: texto,
      visivelCliente: false,
    }),
  );
  persistirLojaDemo();
  return { id: pedido.id, status: pedido.status, liberacaoFinanceira: pedido.liberacaoFinanceira };
}

export function gerarParcelasPedidoDemo(
  autor: AutorPainel,
  pedidoId: string,
  plano: PlanoParcela,
): TituloReceber[] {
  exigirPermissao(
    podeGerirFinanceiro(autor.papel),
    "Somente o dono ou o financeiro pode gerar parcelas.",
  );
  const pedido = obterPedidoLoja(pedidoId);
  if (!pedido) {
    throw new Error("Pedido não encontrado.");
  }
  if (
    !["aprovado", "expedido_producao", "em_producao_separacao", "expedido_transporte"].includes(
      pedido.status,
    )
  ) {
    throw new Error("Só é possível gerar parcelas de pedido aprovado.");
  }
  const loja = obterLojaDemo();
  if (loja.titulos.some((titulo) => titulo.pedidoId === pedidoId && titulo.status !== "cancelado")) {
    throw new Error("Este pedido já tem parcelas geradas.");
  }

  const agora = new Date().toISOString();
  const parcelas = gerarParcelas(pedido.valorTotal, plano, hojeIso());
  for (const parcela of parcelas) {
    loja.titulos.push({
      id: crypto.randomUUID(),
      pedidoId: pedido.id,
      clienteId: pedido.clienteId,
      numeroParcela: parcela.numeroParcela,
      totalParcelas: parcela.totalParcelas,
      valor: parcela.valor,
      dataVencimento: parcela.dataVencimento,
      dataPagamento: null,
      formaPagamento: null,
      status: "em_aberto",
      observacao: null,
      criadoPor: autor.nome,
      criadoEm: agora,
      atualizadoEm: agora,
    });
  }
  persistirLojaDemo();
  return loja.titulos
    .filter((titulo) => titulo.pedidoId === pedidoId)
    .map((titulo) => paraTitulo(titulo, hojeIso()));
}

export function baixarTituloDemo(
  autor: AutorPainel,
  tituloId: string,
  dados: {
    dataPagamento: string;
    formaPagamento: FormaPagamento;
    observacao?: string;
  },
): TituloReceber {
  exigirPermissao(
    podeGerirFinanceiro(autor.papel),
    "Somente o dono ou o financeiro pode baixar o título.",
  );
  const titulo = obterLojaDemo().titulos.find((item) => item.id === tituloId);
  if (!titulo) {
    throw new Error("Título não encontrado.");
  }
  if (titulo.status !== "em_aberto") {
    throw new Error("Só é possível baixar um título em aberto.");
  }
  titulo.status = "pago";
  titulo.dataPagamento = dados.dataPagamento;
  titulo.formaPagamento = dados.formaPagamento;
  titulo.observacao = dados.observacao?.trim() || titulo.observacao;
  titulo.atualizadoEm = new Date().toISOString();
  persistirLojaDemo();
  return paraTitulo(titulo, hojeIso());
}

export function exportarCsvFinanceiroDemo(
  autor: AutorPainel,
  filtrosBrutos: { periodo?: string; clienteId?: string; statusTitulo?: string },
): string {
  const painel = listarPainelFinanceiroDemo(autor, filtrosBrutos);
  return gerarCsvFinanceiro(painel.titulos);
}

export function planoPadraoDoCliente(clienteId: string): PlanoParcela {
  return planoDaCondicao(clienteDaLoja(clienteId)?.condicaoPagamentoPadrao);
}
