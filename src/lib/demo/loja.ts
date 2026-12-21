import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { carregarCatalogoDemo, type ProdutoDemo } from "@/lib/demo/catalogo";
import {
  CLIENTE_ALFA_ID,
  CLIENTE_BETA_ID,
  CLIENTES_DEMO,
  clientePorId,
} from "@/lib/demo/ids";
import type { StatusPedido } from "@/lib/pedidos/status";
import {
  calcularSubtotal,
  calcularTotal,
  resolverPrecoDoCliente,
  type OrigemPreco,
  type PrecoNegociado,
} from "@/lib/precos/resolver";
import { contemBusca } from "@/lib/texto";
import { quantidadeEhMultiplo } from "@/lib/validacoes/quantidade";
import type {
  CarrinhoPortal,
  ItemCarrinhoPortal,
  PedidoPortal,
  ProdutoPortal,
} from "@/lib/portal/tipos";

type ItemCarrinhoLoja = {
  produtoId: string;
  quantidade: number;
  observacao: string;
};

type PedidoLoja = PedidoPortal & {
  clienteId: string;
  chaveIdempotencia: string;
};

type ConviteLoja = {
  token: string;
  clienteId: string;
  email: string;
  expiraEm: string;
  usadoEm: string | null;
};

type LojaDemo = {
  carrinhos: Record<string, { itens: ItemCarrinhoLoja[]; observacaoGeral: string }>;
  pedidos: PedidoLoja[];
  convites: ConviteLoja[];
  sequencia: number;
};

const CAMINHO_LOJA = path.join(process.cwd(), ".data", "demo-loja.json");

function precosNegociados(): PrecoNegociado[] {
  const catalogo = carregarCatalogoDemo();
  const porRef = (referencia: string) =>
    catalogo.find((item) => item.referencia === referencia)?.id;

  const id324 = porRef("324");
  const id342 = porRef("342");
  const id343 = porRef("343");
  const id329 = porRef("329");
  const id334 = porRef("334");

  const lista: PrecoNegociado[] = [];
  if (id324) {
    lista.push(
      {
        clienteId: CLIENTE_ALFA_ID,
        produtoId: id324,
        precoNegociado: 169.9,
        ativo: true,
      },
      {
        clienteId: CLIENTE_BETA_ID,
        produtoId: id324,
        precoNegociado: 179.9,
        ativo: true,
      },
    );
  }
  if (id342) {
    lista.push({
      clienteId: CLIENTE_ALFA_ID,
      produtoId: id342,
      precoNegociado: 42.5,
      ativo: true,
    });
  }
  if (id343) {
    lista.push({
      clienteId: CLIENTE_BETA_ID,
      produtoId: id343,
      precoNegociado: 47,
      ativo: true,
    });
  }
  if (id329) {
    lista.push({
      clienteId: CLIENTE_ALFA_ID,
      produtoId: id329,
      precoNegociado: 155,
      ativo: true,
    });
  }
  if (id334) {
    lista.push({
      clienteId: CLIENTE_BETA_ID,
      produtoId: id334,
      precoNegociado: 162.4,
      ativo: true,
    });
  }
  return lista;
}

function lojaVazia(): LojaDemo {
  return {
    carrinhos: {},
    pedidos: [],
    convites: [
      {
        token: "demo-convite-valido",
        clienteId: CLIENTE_ALFA_ID,
        email: "novo.contato.alfa@exemplo.teste",
        expiraEm: "2027-12-31T23:59:59.000Z",
        usadoEm: null,
      },
      {
        token: "demo-convite-expirado",
        clienteId: CLIENTE_BETA_ID,
        email: "contato.beta@exemplo.teste",
        expiraEm: "2020-01-01T00:00:00.000Z",
        usadoEm: null,
      },
      {
        token: "demo-convite-usado",
        clienteId: CLIENTE_ALFA_ID,
        email: "contato.alfa@exemplo.teste",
        expiraEm: "2027-12-31T23:59:59.000Z",
        usadoEm: "2026-12-01T12:00:00.000Z",
      },
    ],
    sequencia: 1,
  };
}

type GlobalLoja = typeof globalThis & { __petUtilLojaDemo?: LojaDemo };

function lerDisco(): LojaDemo | null {
  try {
    const bruto = readFileSync(CAMINHO_LOJA, "utf8");
    return JSON.parse(bruto) as LojaDemo;
  } catch {
    return null;
  }
}

function gravarDisco(loja: LojaDemo) {
  mkdirSync(path.dirname(CAMINHO_LOJA), { recursive: true });
  writeFileSync(CAMINHO_LOJA, JSON.stringify(loja, null, 2));
}

export function obterLojaDemo(): LojaDemo {
  const globalLoja = globalThis as GlobalLoja;
  if (!globalLoja.__petUtilLojaDemo) {
    globalLoja.__petUtilLojaDemo = lerDisco() ?? lojaVazia();
  }
  return globalLoja.__petUtilLojaDemo;
}

function persistir() {
  gravarDisco(obterLojaDemo());
}

export function reiniciarLojaDemo() {
  const globalLoja = globalThis as GlobalLoja;
  globalLoja.__petUtilLojaDemo = lojaVazia();
  persistir();
}

function produtoPorId(produtoId: string): ProdutoDemo | undefined {
  return carregarCatalogoDemo().find((item) => item.id === produtoId);
}

function paraPortal(produto: ProdutoDemo, clienteId: string): ProdutoPortal {
  const preco = resolverPrecoDoCliente({
    clienteId,
    produtoId: produto.id,
    precoBalcao: produto.precoBalcao,
    precosNegociados: precosNegociados(),
  });

  return {
    id: produto.id,
    referencia: produto.referencia,
    nomeComercial: produto.nomeComercial,
    descricaoCliente: produto.descricaoCliente,
    categoria: produto.categoria,
    cor: produto.cor,
    unidade: produto.unidade,
    multiploMinimo: produto.multiploMinimo,
    fotoPath: produto.fotoPath,
    precoAplicado: preco.precoAplicado,
    origemPreco: preco.origemPreco,
    precoBalcao: preco.precoBalcao,
  };
}

export function listarCatalogoDemo(params: {
  clienteId: string;
  busca?: string;
  categoria?: string;
}): ProdutoPortal[] {
  return carregarCatalogoDemo()
    .filter((item) => item.publicado)
    .filter((item) =>
      params.categoria ? item.categoria === params.categoria : true,
    )
    .filter((item) => {
      if (!params.busca) return true;
      return (
        contemBusca(item.nomeComercial, params.busca) ||
        contemBusca(item.referencia, params.busca) ||
        contemBusca(item.descricaoErp, params.busca)
      );
    })
    .map((item) => paraPortal(item, params.clienteId));
}

export function listarPrecosNegociadosDemo(clienteId: string): PrecoNegociado[] {
  return precosNegociados().filter((item) => item.clienteId === clienteId);
}

function carrinhoDoCliente(clienteId: string) {
  const loja = obterLojaDemo();
  if (!loja.carrinhos[clienteId]) {
    loja.carrinhos[clienteId] = { itens: [], observacaoGeral: "" };
  }
  return loja.carrinhos[clienteId]!;
}

function montarCarrinho(clienteId: string): CarrinhoPortal {
  const atual = carrinhoDoCliente(clienteId);
  const itens: ItemCarrinhoPortal[] = [];

  for (const item of atual.itens) {
    const produto = produtoPorId(item.produtoId);
    if (!produto || !produto.publicado) {
      continue;
    }
    const portal = paraPortal(produto, clienteId);
    itens.push({
      produtoId: produto.id,
      referencia: produto.referencia,
      nomeComercial: produto.nomeComercial,
      unidade: produto.unidade,
      quantidade: item.quantidade,
      observacao: item.observacao,
      multiploMinimo: produto.multiploMinimo,
      precoUnitario: portal.precoAplicado,
      origemPreco: portal.origemPreco,
      subtotal: calcularSubtotal(portal.precoAplicado, item.quantidade),
      fotoPath: produto.fotoPath,
    });
  }

  return {
    itens,
    observacaoGeral: atual.observacaoGeral,
    total: calcularTotal(itens),
    quantidadeLinhas: itens.length,
  };
}

export function obterCarrinhoDemo(clienteId: string): CarrinhoPortal {
  return montarCarrinho(clienteId);
}

export function definirObservacaoCarrinhoDemo(
  clienteId: string,
  observacaoGeral: string,
) {
  carrinhoDoCliente(clienteId).observacaoGeral = observacaoGeral;
  persistir();
}

export function atualizarItemCarrinhoDemo(params: {
  clienteId: string;
  produtoId: string;
  quantidade: number;
  observacao?: string;
}): CarrinhoPortal {
  const produto = produtoPorId(params.produtoId);
  if (!produto || !produto.publicado) {
    throw new Error("Produto indisponível.");
  }
  if (!Number.isInteger(params.quantidade) || params.quantidade <= 0) {
    throw new Error("A quantidade deve ser um número inteiro maior que zero.");
  }
  if (!quantidadeEhMultiplo(params.quantidade, produto.multiploMinimo)) {
    throw new Error(
      `A quantidade precisa ser múltiplo de ${produto.multiploMinimo}.`,
    );
  }

  const carrinho = carrinhoDoCliente(params.clienteId);
  const existente = carrinho.itens.find((item) => item.produtoId === params.produtoId);
  if (existente) {
    existente.quantidade = params.quantidade;
    if (params.observacao != null) {
      existente.observacao = params.observacao;
    }
  } else {
    carrinho.itens.push({
      produtoId: params.produtoId,
      quantidade: params.quantidade,
      observacao: params.observacao ?? "",
    });
  }
  persistir();
  return montarCarrinho(params.clienteId);
}

export function removerItemCarrinhoDemo(clienteId: string, produtoId: string) {
  const carrinho = carrinhoDoCliente(clienteId);
  carrinho.itens = carrinho.itens.filter((item) => item.produtoId !== produtoId);
  persistir();
  return montarCarrinho(clienteId);
}

export function enviarPedidoDemo(params: {
  clienteId: string;
  chaveIdempotencia: string;
  observacaoGeral?: string;
}): PedidoPortal {
  const loja = obterLojaDemo();
  const existente = loja.pedidos.find(
    (pedido) => pedido.chaveIdempotencia === params.chaveIdempotencia,
  );
  if (existente) {
    if (existente.clienteId !== params.clienteId) {
      throw new Error("Pedido não encontrado.");
    }
    return existente;
  }

  const carrinho = montarCarrinho(params.clienteId);
  if (carrinho.itens.length === 0) {
    throw new Error("O carrinho está vazio.");
  }

  const numero = `PED-${String(loja.sequencia).padStart(4, "0")}`;
  loja.sequencia += 1;

  const pedido: PedidoLoja = {
    id: crypto.randomUUID(),
    numero,
    clienteId: params.clienteId,
    chaveIdempotencia: params.chaveIdempotencia,
    status: "enviado",
    enviadoEm: new Date().toISOString(),
    observacaoGeral: params.observacaoGeral?.trim() || carrinho.observacaoGeral || null,
    valorTotal: carrinho.total,
    itens: carrinho.itens.map((item) => ({
      produtoId: item.produtoId,
      referencia: item.referencia,
      nomeComercial: item.nomeComercial,
      unidade: item.unidade,
      quantidade: item.quantidade,
      observacao: item.observacao || null,
      precoUnitarioAplicado: item.precoUnitario,
      origemPreco: item.origemPreco,
      subtotal: item.subtotal,
    })),
  };

  loja.pedidos.unshift(pedido);
  loja.carrinhos[params.clienteId] = { itens: [], observacaoGeral: "" };
  persistir();
  return pedido;
}

export function listarPedidosDemo(clienteId: string): PedidoPortal[] {
  return obterLojaDemo()
    .pedidos.filter((pedido) => pedido.clienteId === clienteId)
    .map((pedido) => ({
      id: pedido.id,
      numero: pedido.numero,
      status: pedido.status,
      enviadoEm: pedido.enviadoEm,
      observacaoGeral: pedido.observacaoGeral,
      valorTotal: pedido.valorTotal,
      itens: pedido.itens,
    }));
}

export function obterPedidoDemo(
  clienteId: string,
  pedidoId: string,
): PedidoPortal | null {
  const pedido = obterLojaDemo().pedidos.find((item) => item.id === pedidoId);
  if (!pedido || pedido.clienteId !== clienteId) {
    return null;
  }
  return pedido;
}

export function repetirPedidoDemo(params: {
  clienteId: string;
  pedidoId: string;
  modo: "substituir" | "juntar";
}): { carrinho: CarrinhoPortal; indisponiveis: string[] } {
  const pedido = obterPedidoDemo(params.clienteId, params.pedidoId);
  if (!pedido) {
    throw new Error("Pedido não encontrado.");
  }

  const carrinho = carrinhoDoCliente(params.clienteId);
  if (params.modo === "substituir") {
    carrinho.itens = [];
  }

  const indisponiveis: string[] = [];
  for (const item of pedido.itens) {
    const produto = produtoPorId(item.produtoId);
    if (!produto || !produto.publicado) {
      indisponiveis.push(item.nomeComercial);
      continue;
    }
    const existente = carrinho.itens.find((linha) => linha.produtoId === item.produtoId);
    if (existente && params.modo === "juntar") {
      existente.quantidade += item.quantidade;
    } else if (existente) {
      existente.quantidade = item.quantidade;
    } else {
      carrinho.itens.push({
        produtoId: item.produtoId,
        quantidade: item.quantidade,
        observacao: item.observacao ?? "",
      });
    }
  }

  persistir();
  return { carrinho: montarCarrinho(params.clienteId), indisponiveis };
}

export function obterConviteDemo(token: string) {
  const convite = obterLojaDemo().convites.find((item) => item.token === token);
  if (!convite) {
    return null;
  }
  const cliente = clientePorId(convite.clienteId);
  return {
    token: convite.token,
    clienteNome: cliente?.nome ?? "Cliente",
    email: convite.email,
    expirado: new Date(convite.expiraEm).getTime() < Date.now(),
    usado: Boolean(convite.usadoEm),
    clienteId: convite.clienteId,
  };
}

export function ativarConviteDemo(params: {
  token: string;
  senha: string;
  aceitouTermos: boolean;
}) {
  if (!params.aceitouTermos) {
    throw new Error("É preciso aceitar os termos de uso e a política de privacidade.");
  }
  if (params.senha.length < 8) {
    throw new Error("A senha deve ter pelo menos 8 caracteres.");
  }
  const convite = obterLojaDemo().convites.find((item) => item.token === params.token);
  if (!convite) {
    throw new Error("Convite inválido.");
  }
  if (convite.usadoEm) {
    throw new Error("Este convite já foi usado. Peça um novo à Pet Util.");
  }
  if (new Date(convite.expiraEm).getTime() < Date.now()) {
    throw new Error("Convite expirado. Peça um novo à Pet Util.");
  }
  convite.usadoEm = new Date().toISOString();
  persistir();
  const cliente = clientePorId(convite.clienteId);
  if (!cliente) {
    throw new Error("Cliente do convite não encontrado.");
  }
  return cliente;
}

export function autenticarDemo(email: string, senha: string) {
  const cliente = Object.values(CLIENTES_DEMO).find(
    (item) => item.email === email.trim().toLowerCase() && item.senha === senha,
  );
  if (!cliente) {
    throw new Error("E-mail ou senha inválidos.");
  }
  return cliente;
}

export type { OrigemPreco, StatusPedido };
