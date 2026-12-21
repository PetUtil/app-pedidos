import { beforeEach, describe, expect, it } from "vitest";
import { CLIENTE_ALFA_ID, PERFIL_DONO_ID, PERFIL_FINANCEIRO_ID } from "@/lib/demo/ids";
import {
  atualizarItemCarrinhoDemo,
  enviarPedidoDemo,
  listarCatalogoDemo,
  obterPedidoDemo,
  reenviarPedidoAjustadoDemo,
  reiniciarLojaDemo,
} from "@/lib/demo/loja";
import {
  aprovarPedidoDemo,
  gerarConvitePainelDemo,
  listarFilaDemo,
  listarPrecosClientePainelDemo,
  marcarLancadoErpDemo,
  obterFichaErpDemo,
  obterPedidoPainelDemo,
  pedirAjustePedidoDemo,
  recusarPedidoDemo,
  salvarPrecoClientePainelDemo,
} from "@/lib/demo/painel";
import { gerarCsvFichaErp } from "@/lib/painel/ficha";

const dono = { id: PERFIL_DONO_ID, nome: "Karlen (teste)", papel: "dono" as const };
const financeiro = {
  id: PERFIL_FINANCEIRO_ID,
  nome: "Remerson (teste)",
  papel: "financeiro" as const,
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
    observacao: "entregar na doca 2",
  });
  return enviarPedidoDemo({
    clienteId: CLIENTE_ALFA_ID,
    chaveIdempotencia: chave,
    observacaoGeral: "pedido de teste fictício",
  });
}

describe("painel demo: validação, ficha, preços e papéis", () => {
  beforeEach(() => {
    reiniciarLojaDemo();
  });

  it("pedido enviado no portal aparece na fila do painel", () => {
    const pedido = enviarPedidoAlfa("chave-fila-001");
    const fila = listarFilaDemo(dono, {});
    expect(fila.some((item) => item.id === pedido.id)).toBe(true);
    expect(fila[0]?.clienteNome).toContain("Alfa");
  });

  it("dono aprova com prioridade e o financeiro não aprova", () => {
    const pedido = enviarPedidoAlfa("chave-aprovar-001");
    obterPedidoPainelDemo(dono, pedido.id, true);

    expect(() =>
      aprovarPedidoDemo(financeiro, pedido.id, { prioridadeEntrega: "alta" }),
    ).toThrow(/dono/);

    const aprovado = aprovarPedidoDemo(dono, pedido.id, {
      prioridadeEntrega: "urgente",
      observacaoInterna: "separar primeiro",
    });
    expect(aprovado.status).toBe("aprovado");
    expect(aprovado.prioridadeEntrega).toBe("urgente");
    expect(aprovado.aprovadoPor).toContain("Karlen");
    expect(obterPedidoDemo(CLIENTE_ALFA_ID, pedido.id)?.status).toBe("aprovado");
  });

  it("pedido de ajuste exige motivo, aparece no portal e o cliente reenvia", () => {
    const pedido = enviarPedidoAlfa("chave-ajuste-001");
    obterPedidoPainelDemo(dono, pedido.id, true);

    expect(() => pedirAjustePedidoDemo(dono, pedido.id, "  ")).toThrow(/ajustar/);

    const ajustado = pedirAjustePedidoDemo(
      dono,
      pedido.id,
      "Confirme a quantidade do expansivo.",
    );
    expect(ajustado.status).toBe("ajuste_solicitado");

    const noPortal = obterPedidoDemo(CLIENTE_ALFA_ID, pedido.id);
    expect(noPortal?.motivoAjuste).toBe("Confirme a quantidade do expansivo.");

    const reenviado = reenviarPedidoAjustadoDemo({
      clienteId: CLIENTE_ALFA_ID,
      pedidoId: pedido.id,
      observacaoGeral: "quantidade confirmada",
      itens: pedido.itens.map((item) => ({
        produtoId: item.produtoId,
        quantidade: 3,
        observacao: item.observacao,
      })),
    });
    expect(reenviado.status).toBe("enviado");
    expect(reenviado.itens[0]?.quantidade).toBe(3);
    expect(obterPedidoDemo(CLIENTE_ALFA_ID, pedido.id)?.status).toBe("enviado");
    expect(listarFilaDemo(dono, { status: "enviado" }).some((item) => item.id === pedido.id)).toBe(
      true,
    );
  });

  it("recusa exige motivo obrigatório", () => {
    const pedido = enviarPedidoAlfa("chave-recusa-001");
    obterPedidoPainelDemo(dono, pedido.id, true);
    expect(() => recusarPedidoDemo(dono, pedido.id, "")).toThrow(/motivo/);
    const recusado = recusarPedidoDemo(dono, pedido.id, "Item fora de linha neste mês.");
    expect(recusado.status).toBe("recusado");
    expect(obterPedidoDemo(CLIENTE_ALFA_ID, pedido.id)?.motivoRecusa).toContain("fora de linha");
  });

  it("gera ficha ERP com descrição do ERP, CSV e marca lançamento manual", () => {
    const pedido = enviarPedidoAlfa("chave-ficha-001");
    obterPedidoPainelDemo(dono, pedido.id, true);
    aprovarPedidoDemo(dono, pedido.id, { prioridadeEntrega: "normal" });

    const ficha = obterFichaErpDemo(financeiro, pedido.id);
    expect(ficha.itens[0]?.referencia).toBe("324");
    expect(ficha.itens[0]?.descricaoErp.length).toBeGreaterThan(3);
    expect(ficha.clienteCodigoErp).toBe("TESTE-A");

    const csv = gerarCsvFichaErp(ficha);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain("Descricao_ERP");
    expect(csv).toContain("324");
    expect(csv).toContain(";");

    expect(() => marcarLancadoErpDemo(dono, pedido.id, "ERP-88")).not.toThrow();
    const marcado = obterPedidoPainelDemo(financeiro, pedido.id);
    expect(marcado.erpLancado).toBe(true);
    expect(marcado.erpReferencia).toBe("ERP-88");
    expect(marcado.erpLancadoPor).toContain("Karlen");
    expect(marcado.eventos.some((evento) => evento.tipo === "lancamento_erp")).toBe(true);
  });

  it("não marca lançamento de pedido ainda não aprovado", () => {
    const pedido = enviarPedidoAlfa("chave-ficha-002");
    expect(() => marcarLancadoErpDemo(financeiro, pedido.id)).toThrow(/aprovação/);
  });

  it("dono edita preço negociado e o portal do cliente passa a usar o novo valor", () => {
    const produto = listarCatalogoDemo({
      clienteId: CLIENTE_ALFA_ID,
      busca: "324",
    }).find((item) => item.referencia === "324")!;

    expect(() =>
      salvarPrecoClientePainelDemo(financeiro, CLIENTE_ALFA_ID, produto.id, 150),
    ).toThrow(/permissão/);

    salvarPrecoClientePainelDemo(dono, CLIENTE_ALFA_ID, produto.id, 150);
    const atualizado = listarCatalogoDemo({
      clienteId: CLIENTE_ALFA_ID,
      busca: "324",
    }).find((item) => item.referencia === "324");
    expect(atualizado?.precoAplicado).toBe(150);
    expect(atualizado?.origemPreco).toBe("negociado");

    const lista = listarPrecosClientePainelDemo(dono, CLIENTE_ALFA_ID);
    expect(lista.find((item) => item.referencia === "324")?.precoNegociado).toBe(150);
  });

  it("gera convite de uso único com link do portal", () => {
    const convite = gerarConvitePainelDemo(
      dono,
      CLIENTE_ALFA_ID,
      "novo.contato.teste@exemplo.teste",
      "http://localhost:3000",
    );
    expect(convite.link).toContain("/portal/convite/");
    expect(convite.usadoEm).toBeNull();
  });
});
