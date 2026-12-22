import { beforeEach, describe, expect, it } from "vitest";
import {
  CLIENTE_ALFA_ID,
  PERFIL_DONO_ID,
  PERFIL_FINANCEIRO_ID,
  PERFIL_PRODUCAO_ID,
} from "@/lib/demo/ids";
import {
  atualizarItemCarrinhoDemo,
  enviarPedidoDemo,
  listarCatalogoDemo,
  obterPedidoDemo,
  reiniciarLojaDemo,
} from "@/lib/demo/loja";
import { aprovarPedidoDemo, obterPedidoPainelDemo } from "@/lib/demo/painel";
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
  gerarParcelas,
  hojeIso,
  tituloEstaVencido,
} from "@/lib/financeiro/regras";
import type { TituloReceber } from "@/lib/financeiro/tipos";
import { podeVerFinanceiro } from "@/lib/painel/permissoes";
import { chavesInternasPresentes } from "@/lib/portal/andamento";

const dono = { id: PERFIL_DONO_ID, nome: "Karlen (teste)", papel: "dono" as const };
const financeiro = {
  id: PERFIL_FINANCEIRO_ID,
  nome: "Remerson (teste)",
  papel: "financeiro" as const,
};
const producao = {
  id: PERFIL_PRODUCAO_ID,
  nome: "Carlos e Dú (teste)",
  papel: "producao" as const,
};

function enviarPedidoAlfa(chave: string) {
  const produto = listarCatalogoDemo({
    clienteId: CLIENTE_ALFA_ID,
    busca: "324",
  }).find((item) => item.referencia === "324")!;
  atualizarItemCarrinhoDemo({
    clienteId: CLIENTE_ALFA_ID,
    produtoId: produto.id,
    quantidade: 2,
  });
  return enviarPedidoDemo({
    clienteId: CLIENTE_ALFA_ID,
    chaveIdempotencia: chave,
  });
}

describe("regras financeiras", () => {
  it("gera parcelas com ajuste exato de centavos na última", () => {
    const parcelas = gerarParcelas(100, "30_60_90", "2026-12-22");
    expect(parcelas).toHaveLength(3);
    expect(parcelas.map((item) => item.valor)).toEqual([33.33, 33.33, 33.34]);
    expect(parcelas.reduce((soma, item) => soma + item.valor, 0)).toBe(100);
    expect(parcelas[0]?.dataVencimento).toBe("2027-01-21");
    expect(parcelas[2]?.dataVencimento).toBe("2027-03-22");
  });

  it("identifica título vencido só quando está em aberto e a data já passou", () => {
    expect(
      tituloEstaVencido(
        { status: "em_aberto", dataVencimento: "2026-12-20" },
        "2026-12-22",
      ),
    ).toBe(true);
    expect(
      tituloEstaVencido(
        { status: "em_aberto", dataVencimento: "2026-12-22" },
        "2026-12-22",
      ),
    ).toBe(false);
    expect(
      tituloEstaVencido(
        { status: "pago", dataVencimento: "2026-12-01" },
        "2026-12-22",
      ),
    ).toBe(false);
  });

  it("calcula KPIs de faturamento, atraso e recebido", () => {
    const hoje = "2026-12-22";
    const kpis = calcularKpis({
      hoje,
      filtros: { periodo: "30", statusTitulo: "todos" },
      clientes: [
        {
          id: "c1",
          nome: "Cliente Fictício Alfa Ltda",
          codigoErp: "TESTE-A",
          limiteCredito: 2500,
          condicaoPagamentoPadrao: "30/60 dias",
          situacaoFinanceira: "atencao",
        },
      ],
      pedidos: [
        {
          id: "p1",
          numero: "PED-0001",
          clienteId: "c1",
          clienteNome: "Cliente Fictício Alfa Ltda",
          status: "aprovado",
          valorTotal: 1800,
          aprovadoEm: "2026-12-10T10:00:00.000Z",
          enviadoEm: "2026-12-09T10:00:00.000Z",
          liberacaoFinanceira: "nao_aplicavel",
        },
        {
          id: "p2",
          numero: "PED-0002",
          clienteId: "c1",
          clienteNome: "Cliente Fictício Alfa Ltda",
          status: "aguardando_liberacao_financeira",
          valorTotal: 2100,
          aprovadoEm: "2026-12-21T10:00:00.000Z",
          enviadoEm: "2026-12-21T09:00:00.000Z",
          liberacaoFinanceira: "pendente",
        },
      ],
      titulos: [
        {
          id: "t1",
          pedidoId: "p1",
          pedidoNumero: "PED-0001",
          clienteId: "c1",
          clienteNome: "Cliente Fictício Alfa Ltda",
          clienteCodigoErp: "TESTE-A",
          numeroParcela: 1,
          totalParcelas: 2,
          valor: 900,
          dataVencimento: "2026-12-14",
          dataPagamento: null,
          formaPagamento: null,
          status: "em_aberto",
          observacao: null,
          criadoPor: null,
          criadoEm: "2026-12-10T10:00:00.000Z",
          atualizadoEm: "2026-12-10T10:00:00.000Z",
          vencido: true,
        },
        {
          id: "t2",
          pedidoId: "p1",
          pedidoNumero: "PED-0001",
          clienteId: "c1",
          clienteNome: "Cliente Fictício Alfa Ltda",
          clienteCodigoErp: "TESTE-A",
          numeroParcela: 2,
          totalParcelas: 2,
          valor: 900,
          dataVencimento: "2026-12-27",
          dataPagamento: null,
          formaPagamento: null,
          status: "em_aberto",
          observacao: null,
          criadoPor: null,
          criadoEm: "2026-12-10T10:00:00.000Z",
          atualizadoEm: "2026-12-10T10:00:00.000Z",
          vencido: false,
        },
        {
          id: "t3",
          pedidoId: "p1",
          pedidoNumero: "PED-0001",
          clienteId: "c1",
          clienteNome: "Cliente Fictício Alfa Ltda",
          clienteCodigoErp: "TESTE-A",
          numeroParcela: 1,
          totalParcelas: 1,
          valor: 200,
          dataVencimento: "2026-12-01",
          dataPagamento: "2026-12-18",
          formaPagamento: "pix",
          status: "pago",
          observacao: null,
          criadoPor: null,
          criadoEm: "2026-12-01T10:00:00.000Z",
          atualizadoEm: "2026-12-18T10:00:00.000Z",
          vencido: false,
        },
      ],
    });

    expect(kpis.faturamentoAprovado).toBe(3900);
    expect(kpis.quantidadePedidosAprovados).toBe(2);
    expect(kpis.ticketMedio).toBe(1950);
    expect(kpis.aguardandoQuantidade).toBe(1);
    expect(kpis.aguardandoValor).toBe(2100);
    expect(kpis.totalAberto).toBe(1800);
    expect(kpis.totalVencido).toBe(900);
    expect(kpis.totalAVencer7Dias).toBe(900);
    expect(kpis.totalRecebido).toBe(200);
    expect(kpis.ranking[0]?.clienteNome).toContain("Alfa");
  });
});

describe("painel financeiro demo", () => {
  beforeEach(() => {
    reiniciarLojaDemo();
  });

  it("bloqueia cliente e produção no painel financeiro", () => {
    expect(podeVerFinanceiro("dono")).toBe(true);
    expect(podeVerFinanceiro("financeiro")).toBe(true);
    expect(podeVerFinanceiro("producao")).toBe(false);
    expect(podeVerFinanceiro("equipe")).toBe(false);
    expect(() => listarPainelFinanceiroDemo(producao, {})).toThrow(/permissão/);
    expect(() =>
      obterResumoClienteFinanceiroDemo(producao, CLIENTE_ALFA_ID),
    ).toThrow(/permissão/);
  });

  it("lista KPIs, fila de liberação e títulos fictícios", () => {
    const painel = listarPainelFinanceiroDemo(dono, { periodo: "todos" });
    expect(painel.kpis.faturamentoAprovado).toBeGreaterThan(0);
    expect(painel.kpis.ranking.length).toBeGreaterThan(0);
    expect(painel.filaLiberacao.length).toBeGreaterThan(0);
    expect(painel.filaLiberacao[0]?.resumoCliente.titulosVencidos).toBeGreaterThan(0);
    expect(painel.titulos.some((titulo) => titulo.vencido)).toBe(true);
    expect(painel.titulos.some((titulo) => titulo.status === "pago")).toBe(true);
    expect(painel.titulos.some((titulo) => titulo.status === "em_aberto")).toBe(true);
  });

  it("dono envia para liberação e o financeiro libera para aprovado", () => {
    const pedido = enviarPedidoAlfa("chave-fin-lib-001");
    obterPedidoPainelDemo(dono, pedido.id, true);
    const espera = aprovarPedidoDemo(dono, pedido.id, {
      prioridadeEntrega: "alta",
      aguardarLiberacaoFinanceira: true,
    });
    expect(espera.status).toBe("aguardando_liberacao_financeira");
    expect(obterPedidoDemo(CLIENTE_ALFA_ID, pedido.id)?.status).toBe(
      "aguardando_liberacao_financeira",
    );

    expect(() => liberarPedidoFinanceiroDemo(producao, pedido.id)).toThrow(/financeiro/);

    reterPedidoFinanceiroDemo(
      financeiro,
      pedido.id,
      "Aguardando conferência fictícia de crédito.",
    );
    const visaoCliente = obterPedidoDemo(CLIENTE_ALFA_ID, pedido.id);
    expect(JSON.stringify(visaoCliente)).not.toContain("conferência fictícia");
    expect(chavesInternasPresentes(visaoCliente)).toEqual([]);

    const liberado = liberarPedidoFinanceiroDemo(financeiro, pedido.id);
    expect(liberado.status).toBe("aprovado");
    const detalhe = obterPedidoPainelDemo(dono, pedido.id);
    expect(detalhe.status).toBe("aprovado");
    expect(detalhe.liberacaoFinanceira).toBe("liberado");
    const eventoInterno = detalhe.eventos.find(
      (evento) => evento.tipo === "retencao_financeira",
    );
    expect(eventoInterno?.visivelCliente).toBe(false);
    expect(obterPedidoDemo(CLIENTE_ALFA_ID, pedido.id)?.status).toBe("aprovado");
  });

  it("gera parcelas, baixa pagamento e exporta CSV", () => {
    const painel = listarPainelFinanceiroDemo(financeiro, { periodo: "todos" });
    const pedido = painel.pedidosParaParcelar.find((item) => item.valorTotal === 100);
    expect(pedido).toBeTruthy();

    const titulos = gerarParcelasPedidoDemo(financeiro, pedido!.id, "30_60_90");
    expect(titulos.map((item) => item.valor)).toEqual([33.33, 33.33, 33.34]);

    const aberto = titulos[0]!;
    const pago = baixarTituloDemo(financeiro, aberto.id, {
      dataPagamento: hojeIso(),
      formaPagamento: "pix",
      observacao: "Baixa fictícia",
    });
    expect(pago.status).toBe("pago");
    expect(pago.formaPagamento).toBe("pix");

    const csv = exportarCsvFinanceiroDemo(financeiro, {
      periodo: "todos",
      statusTitulo: "todos",
    });
    expect(csv).toContain("Pedido");
    expect(csv).toContain("Cliente Fictício");
    expect(csv).toContain(pedido!.numero);
    expect(gerarCsvFinanceiro(titulos as TituloReceber[])).toContain("33,34");
  });

  it("dono e financeiro editam a condição financeira do cliente", () => {
    const atualizado = atualizarFinanceiroClienteDemo(financeiro, CLIENTE_ALFA_ID, {
      limiteCredito: 3000,
      condicaoPagamentoPadrao: "30 dias",
      situacaoFinanceira: "regular",
    });
    expect(atualizado.limiteCredito).toBe(3000);
    expect(atualizado.situacaoFinanceira).toBe("regular");
    expect(() =>
      atualizarFinanceiroClienteDemo(producao, CLIENTE_ALFA_ID, {
        limiteCredito: 1,
        condicaoPagamentoPadrao: "30 dias",
        situacaoFinanceira: "regular",
      }),
    ).toThrow(/financeiro/);
  });
});
