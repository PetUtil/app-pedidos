import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { CLIENTE_ALFA_ID, PERFIL_DONO_ID, PERFIL_FINANCEIRO_ID, PERFIL_PRODUCAO_ID } from "@/lib/demo/ids";
import {
  atualizarItemCarrinhoDemo,
  enviarPedidoDemo,
  listarCatalogoDemo,
  obterPedidoDemo,
  reiniciarLojaDemo,
} from "@/lib/demo/loja";
import { aprovarPedidoDemo, obterPedidoPainelDemo } from "@/lib/demo/painel";
import {
  expedirParaProducaoDemo,
  iniciarProducaoSeparacaoDemo,
  listarFilaProducaoDemo,
  salvarSeparacaoDemo,
} from "@/lib/demo/producao";
import { chavesInternasPresentes, montarLinhaDoTempo } from "@/lib/portal/andamento";
import { compararFilaProducao } from "@/lib/producao/regras";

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

const NOTA_INTERNA = "NOTA-INTERNA-FABRICA-77";

function enviarEAprovar(chave: string, prioridade: "normal" | "alta" | "urgente", nota?: string) {
  const produto = listarCatalogoDemo({
    clienteId: CLIENTE_ALFA_ID,
    busca: "324",
  }).find((item) => item.referencia === "324")!;
  atualizarItemCarrinhoDemo({
    clienteId: CLIENTE_ALFA_ID,
    produtoId: produto.id,
    quantidade: 2,
    observacao: "entregar na doca fictícia",
  });
  const pedido = enviarPedidoDemo({
    clienteId: CLIENTE_ALFA_ID,
    chaveIdempotencia: chave,
    observacaoGeral: "pedido fictício da produção",
  });
  obterPedidoPainelDemo(dono, pedido.id, true);
  return aprovarPedidoDemo(dono, pedido.id, {
    prioridadeEntrega: prioridade,
    observacaoInterna: nota,
  });
}

describe("fila de produção", () => {
  beforeEach(() => {
    reiniciarLojaDemo();
  });

  it("ordena urgente, alta e normal e, na mesma prioridade, o mais antigo aprovado", () => {
    expect(
      compararFilaProducao(
        { prioridadeEntrega: "normal", aprovadoEm: "2026-12-21T10:00:00.000Z", numero: "PED-0002" },
        { prioridadeEntrega: "urgente", aprovadoEm: "2026-12-21T18:00:00.000Z", numero: "PED-0009" },
      ),
    ).toBeGreaterThan(0);
    expect(
      compararFilaProducao(
        { prioridadeEntrega: "alta", aprovadoEm: "2026-12-21T08:00:00.000Z", numero: "PED-0001" },
        { prioridadeEntrega: "alta", aprovadoEm: "2026-12-21T09:00:00.000Z", numero: "PED-0003" },
      ),
    ).toBeLessThan(0);

    const normal = enviarEAprovar("chave-prod-normal", "normal");
    const urgente = enviarEAprovar("chave-prod-urgente", "urgente");
    const alta = enviarEAprovar("chave-prod-alta", "alta");

    const fila = listarFilaProducaoDemo(producao);
    expect(fila.map((pedido) => pedido.id)).toEqual([urgente.id, alta.id, normal.id]);
    expect(fila.map((pedido) => pedido.prioridadeEntrega)).toEqual(["urgente", "alta", "normal"]);
    expect(fila[0]?.itens[0]?.referencia).toBe("324");
    expect(fila[0]).not.toHaveProperty("valorTotal");
    expect(fila[0]?.itens[0]).not.toHaveProperty("precoUnitarioAplicado");
    expect(fila[0]?.itens[0]).not.toHaveProperty("descricaoErp");
  });

  it("financeiro não opera a produção e o papel produção não aprova", () => {
    const pedido = enviarEAprovar("chave-prod-perm", "alta");
    expect(() => listarFilaProducaoDemo(financeiro)).toThrow(/permissão/);
    expect(() => expedirParaProducaoDemo(financeiro, pedido.id)).toThrow(/permissão/);
    expect(() =>
      aprovarPedidoDemo(producao, pedido.id, { prioridadeEntrega: "normal" }),
    ).toThrow(/dono/);
  });

  it("avança aprovado → expedido para produção → em produção e registra o evento", () => {
    const pedido = enviarEAprovar("chave-prod-fluxo", "urgente", NOTA_INTERNA);

    const expedido = expedirParaProducaoDemo(producao, pedido.id);
    expect(expedido.status).toBe("expedido_producao");
    expect(obterPedidoDemo(CLIENTE_ALFA_ID, pedido.id)?.status).toBe("expedido_producao");

    const iniciado = iniciarProducaoSeparacaoDemo(dono, pedido.id);
    expect(iniciado.status).toBe("em_producao_separacao");

    const noPainel = obterPedidoPainelDemo(producao, pedido.id);
    const transicoes = noPainel.eventos.filter((evento) =>
      ["expedido_producao", "em_producao_separacao"].includes(evento.paraStatus ?? ""),
    );
    expect(transicoes).toHaveLength(2);
    expect(transicoes.every((evento) => evento.visivelCliente)).toBe(true);

    expect(() => iniciarProducaoSeparacaoDemo(producao, pedido.id)).toThrow(/expedido/);
  });

  it("grava checklist, quantidade separada e volumes para o romaneio", () => {
    const pedido = enviarEAprovar("chave-prod-check", "alta");
    expedirParaProducaoDemo(producao, pedido.id);
    expect(() =>
      salvarSeparacaoDemo(producao, pedido.id, {
        volumes: 2,
        itens: [
          {
            produtoId: pedido.itens[0]!.produtoId,
            separado: true,
            quantidadeSeparada: 2,
          },
        ],
      }),
    ).toThrow(/checklist/);

    iniciarProducaoSeparacaoDemo(producao, pedido.id);
    expect(() =>
      salvarSeparacaoDemo(producao, pedido.id, {
        volumes: 1,
        itens: [
          {
            produtoId: pedido.itens[0]!.produtoId,
            separado: true,
            quantidadeSeparada: 9,
          },
        ],
      }),
    ).toThrow(/quantidade separada/);

    const salvo = salvarSeparacaoDemo(producao, pedido.id, {
      volumes: 3,
      itens: [
        {
          produtoId: pedido.itens[0]!.produtoId,
          separado: true,
          quantidadeSeparada: 2,
        },
      ],
    });
    expect(salvo.volumesPreparados).toBe(3);
    expect(salvo.itens[0]?.separado).toBe(true);
    expect(salvo.itens[0]?.quantidadeSeparada).toBe(2);

    const noPainel = obterPedidoPainelDemo(producao, pedido.id);
    const separacao = noPainel.eventos.find((evento) => evento.tipo === "separacao");
    expect(separacao?.visivelCliente).toBe(false);
    expect(separacao?.autorPapel).toBe("producao");
  });

  it("o cliente vê a etapa e a hora, e não vê prioridade, nota interna nem checklist", () => {
    const pedido = enviarEAprovar("chave-prod-cliente", "urgente", NOTA_INTERNA);
    expedirParaProducaoDemo(producao, pedido.id);
    const iniciado = iniciarProducaoSeparacaoDemo(producao, pedido.id);
    salvarSeparacaoDemo(producao, pedido.id, {
      volumes: 2,
      itens: [
        {
          produtoId: iniciado.itens[0]!.produtoId,
          separado: true,
          quantidadeSeparada: 2,
        },
      ],
    });

    const visao = obterPedidoDemo(CLIENTE_ALFA_ID, pedido.id);
    expect(visao).not.toBeNull();
    const texto = JSON.stringify(visao);
    expect(chavesInternasPresentes(visao)).toEqual([]);
    expect(texto).not.toContain(NOTA_INTERNA);
    expect(texto).not.toContain("urgente");
    expect(texto).not.toContain("descricaoErp");
    expect(texto).not.toContain("volumesPreparados");

    const producaoEtapa = visao?.linhaDoTempo.find((etapa) => etapa.id === "producao");
    expect(producaoEtapa?.rotulo).toBe("Em produção e separação");
    expect(producaoEtapa?.estado).toBe("atual");
    expect(producaoEtapa?.em).toBeTruthy();
    expect(visao?.linhaDoTempo.map((etapa) => etapa.id)).toEqual([
      "enviado",
      "validacao",
      "aprovado",
      "producao",
      "transporte",
    ]);
    expect(visao?.linhaDoTempo.find((etapa) => etapa.id === "aprovado")?.estado).toBe("concluida");
    expect(visao?.linhaDoTempo.find((etapa) => etapa.id === "transporte")?.estado).toBe("futura");
    expect(visao?.observacaoGeral).toBe("pedido fictício da produção");
    expect(visao?.itens[0]?.observacao).toBe("entregar na doca fictícia");
  });
});

describe("linha do tempo do cliente", () => {
  it("troca o rótulo da validação quando há ajuste ou recusa", () => {
    const ajuste = montarLinhaDoTempo({
      status: "ajuste_solicitado",
      enviadoEm: "2026-12-21T12:00:00.000Z",
      eventos: [
        {
          id: "1",
          tipo: "ajuste",
          deStatus: "em_validacao",
          paraStatus: "ajuste_solicitado",
          motivo: "Confirme a quantidade.",
          criadoEm: "2026-12-21T13:00:00.000Z",
          visivelCliente: true,
        },
      ],
    });
    expect(ajuste.find((etapa) => etapa.estado === "atual")?.rotulo).toBe("Ajuste solicitado");
    expect(ajuste.find((etapa) => etapa.id === "validacao")?.em).toBe("2026-12-21T13:00:00.000Z");

    const recusa = montarLinhaDoTempo({
      status: "recusado",
      enviadoEm: "2026-12-21T12:00:00.000Z",
      eventos: [],
    });
    expect(recusa.find((etapa) => etapa.estado === "atual")?.rotulo).toBe("Recusado");
    expect(recusa.filter((etapa) => etapa.estado === "concluida").map((etapa) => etapa.id)).toEqual([
      "enviado",
    ]);
  });
});

describe("migração da produção", () => {
  const sql = readFileSync(
    path.resolve(__dirname, "../supabase/migrations/20261221210000_producao_parte4.sql"),
    "utf8",
  );

  it("a visão do cliente não seleciona campos internos de produção nem do ERP", () => {
    const pedido = sql.slice(
      sql.indexOf("create or replace view public.pedido_portal"),
      sql.indexOf("comment on view public.pedido_portal"),
    );
    const item = sql.slice(
      sql.indexOf("create or replace view public.pedido_item_portal"),
      sql.indexOf("comment on view public.pedido_item_portal"),
    );
    for (const trecho of [pedido, item]) {
      expect(trecho.toLowerCase()).not.toContain("prioridade_entrega");
      expect(trecho.toLowerCase()).not.toContain("observacao_interna");
      expect(trecho.toLowerCase()).not.toContain("volumes_preparados");
      expect(trecho.toLowerCase()).not.toContain("descricao_erp");
      expect(trecho.toLowerCase()).not.toContain("quantidade_separada");
      expect(trecho.toLowerCase()).not.toContain("erp_lancado");
    }
    expect(item.toLowerCase()).not.toContain("separado");
  });
});
