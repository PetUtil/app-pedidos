import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import {
  CLIENTE_ALFA_ID,
  CLIENTE_BETA_ID,
  PERFIL_DONO_ID,
  PERFIL_FINANCEIRO_ID,
  PERFIL_PRODUCAO_ID,
} from "@/lib/demo/ids";
import {
  atualizarItemCarrinhoDemo,
  enviarPedidoDemo,
  listarCatalogoDemo,
  listarPedidosDemo,
  obterPedidoDemo,
  reiniciarLojaDemo,
} from "@/lib/demo/loja";
import { aprovarPedidoDemo, obterPedidoPainelDemo } from "@/lib/demo/painel";
import {
  expedirParaProducaoDemo,
  iniciarProducaoSeparacaoDemo,
  salvarSeparacaoDemo,
} from "@/lib/demo/producao";
import {
  criarRomaneioDemo,
  expedirRomaneioDemo,
  listarPedidosProntosEmbarqueDemo,
  listarRomaneiosDemo,
  obterRomaneioDemo,
} from "@/lib/demo/romaneio";
import { chavesInternasPresentes } from "@/lib/portal/andamento";
import { montarResumoProdutos, somarVolumes } from "@/lib/romaneio/regras";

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

const CARGA = {
  nomeCarga: "Carga fictícia Sul",
  motorista: "Motorista Teste",
  placa: "TST1A23",
  dataPrevista: "2026-12-23",
  observacao: "conferir volumes na doca fictícia",
};

function produtoDoCliente(clienteId: string, referencia: string) {
  return listarCatalogoDemo({ clienteId, busca: referencia }).find(
    (item) => item.referencia === referencia,
  )!;
}

function enviarAprovarSeparar(params: {
  clienteId: string;
  chave: string;
  referencia: string;
  quantidade: number;
  volumes: number;
}) {
  const produto = produtoDoCliente(params.clienteId, params.referencia);
  atualizarItemCarrinhoDemo({
    clienteId: params.clienteId,
    produtoId: produto.id,
    quantidade: params.quantidade,
  });
  const enviado = enviarPedidoDemo({
    clienteId: params.clienteId,
    chaveIdempotencia: params.chave,
    observacaoGeral: "pedido fictício do romaneio",
  });
  obterPedidoPainelDemo(dono, enviado.id, true);
  const aprovado = aprovarPedidoDemo(dono, enviado.id, { prioridadeEntrega: "normal" });
  expedirParaProducaoDemo(producao, aprovado.id);
  iniciarProducaoSeparacaoDemo(producao, aprovado.id);
  return salvarSeparacaoDemo(producao, aprovado.id, {
    volumes: params.volumes,
    itens: aprovado.itens.map((item) => ({
      produtoId: item.produtoId,
      separado: true,
      quantidadeSeparada: item.quantidade,
    })),
  });
}

describe("romaneio por carga", () => {
  beforeEach(() => {
    reiniciarLojaDemo();
  });

  it("agrupa vários pedidos, soma volumes e monta o resumo por produto", () => {
    const alfa = enviarAprovarSeparar({
      clienteId: CLIENTE_ALFA_ID,
      chave: "chave-rom-alfa",
      referencia: "324",
      quantidade: 2,
      volumes: 3,
    });
    const beta = enviarAprovarSeparar({
      clienteId: CLIENTE_BETA_ID,
      chave: "chave-rom-beta",
      referencia: "342",
      quantidade: 4,
      volumes: 2,
    });

    const prontos = listarPedidosProntosEmbarqueDemo(producao);
    expect(prontos.map((pedido) => pedido.id).sort()).toEqual([alfa.id, beta.id].sort());
    expect(prontos.find((pedido) => pedido.id === alfa.id)?.volumesPreparados).toBe(3);

    const romaneio = criarRomaneioDemo(producao, {
      ...CARGA,
      pedidoIds: [alfa.id, beta.id],
    });

    expect(romaneio.numero).toBe("ROM-0001");
    expect(romaneio.status).toBe("montando");
    expect(romaneio.quantidadePedidos).toBe(2);
    expect(romaneio.totalVolumes).toBe(5);
    expect(somarVolumes(romaneio.pedidos)).toBe(5);
    expect(romaneio.pedidos.map((pedido) => pedido.clienteNome).sort()).toEqual([
      "Cliente Fictício Alfa Ltda",
      "Cliente Fictício Beta ME",
    ]);
    expect(montarResumoProdutos(romaneio.pedidos)).toEqual(romaneio.resumoProdutos);
    expect(romaneio.resumoProdutos.map((item) => item.referencia).sort()).toEqual(["324", "342"]);
    expect(listarPedidosProntosEmbarqueDemo(dono)).toEqual([]);
  });

  it("expede a carga em lote para expedido_transporte e grava o evento", () => {
    const alfa = enviarAprovarSeparar({
      clienteId: CLIENTE_ALFA_ID,
      chave: "chave-rom-exp-alfa",
      referencia: "324",
      quantidade: 2,
      volumes: 2,
    });
    const beta = enviarAprovarSeparar({
      clienteId: CLIENTE_BETA_ID,
      chave: "chave-rom-exp-beta",
      referencia: "329",
      quantidade: 1,
      volumes: 1,
    });
    const romaneio = criarRomaneioDemo(dono, {
      ...CARGA,
      pedidoIds: [alfa.id, beta.id],
    });

    const expedido = expedirRomaneioDemo(producao, romaneio.id);
    expect(expedido.status).toBe("expedido");
    expect(expedido.dataExpedicao).toBeTruthy();
    expect(expedido.pedidos.every((pedido) => pedido.status === "expedido_transporte")).toBe(
      true,
    );

    expect(obterPedidoDemo(CLIENTE_ALFA_ID, alfa.id)?.status).toBe("expedido_transporte");
    expect(obterPedidoDemo(CLIENTE_BETA_ID, beta.id)?.status).toBe("expedido_transporte");

    const noPainel = obterPedidoPainelDemo(producao, alfa.id);
    const evento = noPainel.eventos.find((item) => item.paraStatus === "expedido_transporte");
    expect(evento?.visivelCliente).toBe(true);
    expect(evento?.criadoEm).toBeTruthy();
    expect(evento?.autorPapel).toBe("producao");

    expect(() => expedirRomaneioDemo(producao, romaneio.id)).toThrow(/já foi expedida/);
  });

  it("financeiro consulta e imprime, mas não monta nem expede; cliente fica de fora", () => {
    const pedido = enviarAprovarSeparar({
      clienteId: CLIENTE_ALFA_ID,
      chave: "chave-rom-perm",
      referencia: "324",
      quantidade: 2,
      volumes: 2,
    });

    expect(listarPedidosProntosEmbarqueDemo(financeiro)).toHaveLength(1);
    expect(() =>
      criarRomaneioDemo(financeiro, { ...CARGA, pedidoIds: [pedido.id] }),
    ).toThrow(/permissão/);

    const romaneio = criarRomaneioDemo(dono, { ...CARGA, pedidoIds: [pedido.id] });
    expect(listarRomaneiosDemo(financeiro)[0]?.numero).toBe("ROM-0001");
    expect(obterRomaneioDemo(financeiro, romaneio.id).totalVolumes).toBe(2);
    expect(() => expedirRomaneioDemo(financeiro, romaneio.id)).toThrow(/permissão/);
  });

  it("o cliente vê Expedido para transporte sem dados da carga nem de outro cliente", () => {
    const alfa = enviarAprovarSeparar({
      clienteId: CLIENTE_ALFA_ID,
      chave: "chave-rom-cli-alfa",
      referencia: "324",
      quantidade: 2,
      volumes: 4,
    });
    const beta = enviarAprovarSeparar({
      clienteId: CLIENTE_BETA_ID,
      chave: "chave-rom-cli-beta",
      referencia: "342",
      quantidade: 4,
      volumes: 1,
    });
    const romaneio = criarRomaneioDemo(producao, {
      ...CARGA,
      pedidoIds: [alfa.id, beta.id],
    });
    expedirRomaneioDemo(producao, romaneio.id);

    const visaoAlfa = obterPedidoDemo(CLIENTE_ALFA_ID, alfa.id);
    const visaoBetaNoAlfa = obterPedidoDemo(CLIENTE_ALFA_ID, beta.id);
    expect(visaoBetaNoAlfa).toBeNull();
    expect(listarPedidosDemo(CLIENTE_ALFA_ID).map((pedido) => pedido.id)).toEqual([alfa.id]);

    const texto = JSON.stringify(visaoAlfa);
    expect(chavesInternasPresentes(visaoAlfa)).toEqual([]);
    expect(texto).not.toContain("Carga fictícia Sul");
    expect(texto).not.toContain("Motorista Teste");
    expect(texto).not.toContain("TST1A23");
    expect(texto).not.toContain("ROM-0001");
    expect(texto).not.toContain("Cliente Fictício Beta");
    expect(texto).not.toContain("volumesPreparados");
    expect(texto).not.toContain("doca fictícia");

    const transporte = visaoAlfa?.linhaDoTempo.find((etapa) => etapa.id === "transporte");
    expect(transporte?.rotulo).toBe("Expedido para transporte");
    expect(transporte?.estado).toBe("concluida");
    expect(transporte?.em).toBeTruthy();
    expect(visaoAlfa?.status).toBe("expedido_transporte");
  });

  it("recusa pedido sem volumes ou fora da separação", () => {
    const produto = produtoDoCliente(CLIENTE_ALFA_ID, "324");
    atualizarItemCarrinhoDemo({
      clienteId: CLIENTE_ALFA_ID,
      produtoId: produto.id,
      quantidade: 2,
    });
    const enviado = enviarPedidoDemo({
      clienteId: CLIENTE_ALFA_ID,
      chaveIdempotencia: "chave-rom-incompleto",
    });
    obterPedidoPainelDemo(dono, enviado.id, true);
    aprovarPedidoDemo(dono, enviado.id, { prioridadeEntrega: "normal" });
    expedirParaProducaoDemo(producao, enviado.id);
    iniciarProducaoSeparacaoDemo(producao, enviado.id);

    expect(listarPedidosProntosEmbarqueDemo(producao)).toEqual([]);
    expect(() =>
      criarRomaneioDemo(producao, { ...CARGA, pedidoIds: [enviado.id] }),
    ).toThrow(/volumes preparados/);
  });
});

describe("migração dos romaneios", () => {
  const sql = readFileSync(
    path.resolve(__dirname, "../supabase/migrations/20261222120000_romaneios_parte5.sql"),
    "utf8",
  );

  it("cria romaneios, vínculo de pedidos, RLS e funções da carga", () => {
    expect(sql).toContain("create table public.romaneios");
    expect(sql).toContain("create table public.romaneio_pedidos");
    expect(sql).toContain("ROM-");
    expect(sql).toContain("'montando', 'expedido'");
    expect(sql).toContain("alter table public.romaneios enable row level security");
    expect(sql).toContain("alter table public.romaneio_pedidos enable row level security");
    expect(sql).toContain("romaneios_ler_interno");
    expect(sql).toContain("tem_papel(array['dono', 'producao', 'financeiro'])");
    expect(sql).toContain("tem_papel(array['dono', 'producao'])");
    expect(sql).toContain("criar_romaneio");
    expect(sql).toContain("expedir_romaneio");
    expect(sql).toContain("expedido_transporte");
    expect(sql.toLowerCase()).not.toContain("whatsapp");
    expect(sql.toLowerCase()).not.toContain("nfe");
  });

  it("não abre romaneio para o cliente", () => {
    expect(sql).not.toContain("romaneios_cliente");
    expect(sql).not.toContain("papel_atual() = 'cliente'");
    const leitura = sql.slice(
      sql.indexOf("create policy romaneios_ler_interno"),
      sql.indexOf("create policy romaneios_inserir_operacao"),
    );
    expect(leitura).not.toContain("cliente");
  });
});
