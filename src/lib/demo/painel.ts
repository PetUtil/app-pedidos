import { randomBytes } from "node:crypto";
import type { ProdutoDemo, StatusSaneamento } from "@/lib/demo/catalogo";
import { idProdutoDaReferencia } from "@/lib/demo/ids";
import {
  catalogoDemoAtual,
  novoEvento,
  obterLojaDemo,
  obterPedidoLoja,
  persistirLojaDemo,
  type PedidoLoja,
} from "@/lib/demo/loja";
import { importarProdutosDePlanilha } from "@/lib/importacao";
import { precoBalcaoFicticio } from "@/lib/demo/catalogo";
import type { PapelInterno } from "@/lib/papeis";
import { podeMarcarLancamentoErp, transicaoPermitida } from "@/lib/pedidos/transicoes";
import type { StatusPedido } from "@/lib/pedidos/status";
import { type PrecoNegociado } from "@/lib/precos/resolver";
import { contemBusca } from "@/lib/texto";
import type {
  ClientePainel,
  ConvitePainel,
  FichaErp,
  PedidoFilaPainel,
  PedidoPainel,
  PrecoClientePainel,
  ProdutoPainel,
} from "@/lib/painel/tipos";
import {
  exigirPermissao,
  podeGerirCatalogo,
  podeGerirClientes,
  podeMarcarErp,
  podeValidarPedido,
  podeVerCatalogo,
  podeVerClientes,
  podeVerFila,
  podeVerFinanceiro,
} from "@/lib/painel/permissoes";

type AutorPainel = {
  id: string;
  nome: string;
  papel: PapelInterno;
};

function clienteDaLoja(clienteId: string) {
  return obterLojaDemo().clientes.find((item) => item.id === clienteId);
}

function paraFila(pedido: PedidoLoja): PedidoFilaPainel {
  const cliente = clienteDaLoja(pedido.clienteId);
  return {
    id: pedido.id,
    numero: pedido.numero,
    clienteId: pedido.clienteId,
    clienteNome: cliente?.nome ?? "Cliente",
    clienteCodigoErp: cliente?.codigoErp ?? null,
    status: pedido.status,
    enviadoEm: pedido.enviadoEm,
    quantidadeLinhas: pedido.itens.length,
    quantidadeItens: pedido.itens.reduce((soma, item) => soma + item.quantidade, 0),
    valorTotal: pedido.valorTotal,
    prioridadeEntrega: pedido.prioridadeEntrega,
    erpLancado: pedido.erpLancado,
  };
}

function paraPainel(pedido: PedidoLoja): PedidoPainel {
  return {
    ...paraFila(pedido),
    observacaoGeral: pedido.observacaoGeral,
    motivoAjuste: pedido.motivoAjuste,
    motivoRecusa: pedido.motivoRecusa,
    observacaoInterna: pedido.observacaoInterna,
    aprovadoPor: pedido.aprovadoPor,
    aprovadoEm: pedido.aprovadoEm,
    liberacaoFinanceira: pedido.liberacaoFinanceira,
    erpReferencia: pedido.erpReferencia,
    erpLancadoPor: pedido.erpLancadoPor,
    erpLancadoEm: pedido.erpLancadoEm,
    itens: pedido.itens.map((item) => ({
      produtoId: item.produtoId,
      referencia: item.referencia,
      descricaoErp: item.descricaoErp,
      nomeComercial: item.nomeComercial,
      unidade: item.unidade,
      quantidade: item.quantidade,
      observacao: item.observacao,
      precoUnitarioAplicado: item.precoUnitarioAplicado,
      origemPreco: item.origemPreco,
      subtotal: item.subtotal,
    })),
    eventos: pedido.eventos.map((evento) => ({
      id: evento.id,
      tipo: evento.tipo,
      deStatus: evento.deStatus,
      paraStatus: evento.paraStatus,
      motivo: evento.motivo,
      criadoEm: evento.criadoEm,
      autorNome: evento.autorNome,
      autorPapel: evento.autorPapel,
      visivelCliente: evento.visivelCliente,
    })),
  };
}

function exigirPedido(pedidoId: string): PedidoLoja {
  const pedido = obterPedidoLoja(pedidoId);
  if (!pedido) {
    throw new Error("Pedido não encontrado.");
  }
  return pedido;
}

export function listarFilaDemo(
  autor: AutorPainel,
  filtros: { status?: string; busca?: string },
): PedidoFilaPainel[] {
  exigirPermissao(podeVerFila(autor.papel), "Sem permissão para ver a fila de pedidos.");
  return obterLojaDemo()
    .pedidos.filter((pedido) => pedido.status !== "rascunho")
    .filter((pedido) => (filtros.status ? pedido.status === filtros.status : true))
    .filter((pedido) => {
      if (!filtros.busca?.trim()) return true;
      const cliente = clienteDaLoja(pedido.clienteId);
      return (
        contemBusca(pedido.numero, filtros.busca) ||
        contemBusca(cliente?.nome ?? "", filtros.busca)
      );
    })
    .map(paraFila);
}

export function obterPedidoPainelDemo(
  autor: AutorPainel,
  pedidoId: string,
  iniciarValidacao = false,
): PedidoPainel {
  exigirPermissao(podeVerFila(autor.papel), "Sem permissão para ver este pedido.");
  const pedido = exigirPedido(pedidoId);

  if (
    iniciarValidacao &&
    pedido.status === "enviado" &&
    (autor.papel === "dono" || autor.papel === "equipe")
  ) {
    if (!transicaoPermitida("enviado", "em_validacao", autor.papel)) {
      throw new Error("Não foi possível iniciar a validação.");
    }
    pedido.status = "em_validacao";
    pedido.eventos.push(
      novoEvento({
        tipo: "validacao",
        deStatus: "enviado",
        paraStatus: "em_validacao",
        autorNome: autor.nome,
        autorPapel: autor.papel,
        visivelCliente: true,
      }),
    );
    persistirLojaDemo();
  }

  return paraPainel(pedido);
}

export function aprovarPedidoDemo(
  autor: AutorPainel,
  pedidoId: string,
  params: {
    prioridadeEntrega: "normal" | "alta" | "urgente";
    observacaoInterna?: string;
    aguardarLiberacaoFinanceira?: boolean;
  },
): PedidoPainel {
  exigirPermissao(podeValidarPedido(autor.papel), "Somente o dono pode aprovar o pedido.");
  const pedido = exigirPedido(pedidoId);

  if (pedido.status === "enviado") {
    pedido.status = "em_validacao";
    pedido.eventos.push(
      novoEvento({
        tipo: "validacao",
        deStatus: "enviado",
        paraStatus: "em_validacao",
        autorNome: autor.nome,
        autorPapel: autor.papel,
        visivelCliente: true,
      }),
    );
  }

  const destino: StatusPedido = params.aguardarLiberacaoFinanceira
    ? "aguardando_liberacao_financeira"
    : "aprovado";

  if (pedido.status !== "em_validacao") {
    throw new Error("Só é possível aprovar um pedido em validação.");
  }
  if (!transicaoPermitida("em_validacao", destino, autor.papel)) {
    throw new Error("Transição de aprovação não permitida.");
  }

  pedido.status = destino;
  pedido.prioridadeEntrega = params.prioridadeEntrega;
  pedido.observacaoInterna = params.observacaoInterna?.trim() || null;
  pedido.aprovadoPor = autor.nome;
  pedido.aprovadoEm = new Date().toISOString();
  pedido.liberacaoFinanceira = params.aguardarLiberacaoFinanceira
    ? "pendente"
    : "nao_aplicavel";
  pedido.eventos.push(
    novoEvento({
      tipo: "aprovacao",
      deStatus: "em_validacao",
      paraStatus: destino,
      autorNome: autor.nome,
      autorPapel: autor.papel,
      visivelCliente: true,
      detalhes: {
        prioridadeEntrega: params.prioridadeEntrega,
        aguardarLiberacaoFinanceira: Boolean(params.aguardarLiberacaoFinanceira),
      },
    }),
  );
  persistirLojaDemo();
  return paraPainel(pedido);
}

export function pedirAjustePedidoDemo(
  autor: AutorPainel,
  pedidoId: string,
  motivo: string,
): PedidoPainel {
  exigirPermissao(podeValidarPedido(autor.papel), "Somente o dono pode pedir ajuste.");
  const texto = motivo.trim();
  if (texto.length < 3) {
    throw new Error("Informe o que o cliente precisa ajustar.");
  }
  const pedido = exigirPedido(pedidoId);
  if (pedido.status === "enviado") {
    pedido.status = "em_validacao";
  }
  if (pedido.status !== "em_validacao") {
    throw new Error("Só é possível pedir ajuste em um pedido em validação.");
  }
  pedido.status = "ajuste_solicitado";
  pedido.motivoAjuste = texto;
  pedido.eventos.push(
    novoEvento({
      tipo: "ajuste",
      deStatus: "em_validacao",
      paraStatus: "ajuste_solicitado",
      autorNome: autor.nome,
      autorPapel: autor.papel,
      motivo: texto,
      visivelCliente: true,
    }),
  );
  persistirLojaDemo();
  return paraPainel(pedido);
}

export function recusarPedidoDemo(
  autor: AutorPainel,
  pedidoId: string,
  motivo: string,
): PedidoPainel {
  exigirPermissao(podeValidarPedido(autor.papel), "Somente o dono pode recusar o pedido.");
  const texto = motivo.trim();
  if (texto.length < 3) {
    throw new Error("Informe o motivo da recusa.");
  }
  const pedido = exigirPedido(pedidoId);
  if (pedido.status === "enviado") {
    pedido.status = "em_validacao";
  }
  if (pedido.status !== "em_validacao") {
    throw new Error("Só é possível recusar um pedido em validação.");
  }
  pedido.status = "recusado";
  pedido.motivoRecusa = texto;
  pedido.eventos.push(
    novoEvento({
      tipo: "recusa",
      deStatus: "em_validacao",
      paraStatus: "recusado",
      autorNome: autor.nome,
      autorPapel: autor.papel,
      motivo: texto,
      visivelCliente: true,
    }),
  );
  persistirLojaDemo();
  return paraPainel(pedido);
}

export function obterFichaErpDemo(autor: AutorPainel, pedidoId: string): FichaErp {
  exigirPermissao(
    podeMarcarErp(autor.papel) || autor.papel === "equipe",
    "Sem permissão para abrir a ficha do ERP.",
  );
  const pedido = exigirPedido(pedidoId);
  if (
    pedido.status !== "aprovado" &&
    pedido.status !== "aguardando_liberacao_financeira" &&
    !podeMarcarLancamentoErp(pedido.status)
  ) {
    throw new Error("A ficha só fica disponível depois da aprovação.");
  }
  const cliente = clienteDaLoja(pedido.clienteId);
  return {
    numero: pedido.numero,
    data: pedido.aprovadoEm ?? pedido.enviadoEm,
    clienteNome: cliente?.nome ?? "Cliente",
    clienteCodigoErp: cliente?.codigoErp ?? null,
    prioridadeEntrega: pedido.prioridadeEntrega,
    observacaoInterna: pedido.observacaoInterna,
    status: pedido.status,
    erpLancado: pedido.erpLancado,
    erpReferencia: pedido.erpReferencia,
    erpLancadoEm: pedido.erpLancadoEm,
    erpLancadoPor: pedido.erpLancadoPor,
    valorTotal: pedido.valorTotal,
    itens: paraPainel(pedido).itens,
  };
}

export function marcarLancadoErpDemo(
  autor: AutorPainel,
  pedidoId: string,
  referenciaErp?: string,
): PedidoPainel {
  exigirPermissao(
    podeMarcarErp(autor.papel),
    "Somente o financeiro ou o dono pode marcar o lançamento no ERP.",
  );
  const pedido = exigirPedido(pedidoId);
  if (!podeMarcarLancamentoErp(pedido.status)) {
    throw new Error("Só é possível marcar lançamento depois da aprovação.");
  }
  if (pedido.erpLancado) {
    throw new Error("Este pedido já foi marcado como lançado no ERP.");
  }
  pedido.erpLancado = true;
  pedido.erpReferencia = referenciaErp?.trim() || null;
  pedido.erpLancadoPor = autor.nome;
  pedido.erpLancadoEm = new Date().toISOString();
  pedido.eventos.push(
    novoEvento({
      tipo: "lancamento_erp",
      deStatus: pedido.status,
      paraStatus: pedido.status,
      autorNome: autor.nome,
      autorPapel: autor.papel,
      motivo: pedido.erpReferencia
        ? `Lançado no ERP com a referência ${pedido.erpReferencia}.`
        : "Lançado no ERP.",
      visivelCliente: false,
      detalhes: {
        erpReferencia: pedido.erpReferencia,
        erpLancadoEm: pedido.erpLancadoEm,
      },
    }),
  );
  persistirLojaDemo();
  return paraPainel(pedido);
}

function paraProdutoPainel(produto: ProdutoDemo): ProdutoPainel {
  return {
    id: produto.id,
    referencia: produto.referencia,
    descricaoErp: produto.descricaoErp,
    nomeComercial: produto.nomeComercial,
    categoria: produto.categoria,
    unidade: produto.unidade,
    multiploMinimo: produto.multiploMinimo,
    precoBalcao: produto.precoBalcao,
    publicado: produto.publicado,
    vendavel: produto.vendavel,
    statusSaneamento: produto.statusSaneamento,
  };
}

export function listarCatalogoPainelDemo(
  autor: AutorPainel,
  busca?: string,
): ProdutoPainel[] {
  exigirPermissao(podeVerCatalogo(autor.papel), "Sem permissão para ver o catálogo.");
  return catalogoDemoAtual()
    .filter((item) => {
      if (!busca?.trim()) return true;
      return (
        contemBusca(item.referencia, busca) ||
        contemBusca(item.nomeComercial, busca) ||
        contemBusca(item.descricaoErp, busca)
      );
    })
    .map(paraProdutoPainel);
}

export function atualizarProdutoPainelDemo(
  autor: AutorPainel,
  produtoId: string,
  dados: {
    nomeComercial?: string;
    categoria?: string;
    multiploMinimo?: number;
    precoBalcao?: number;
    statusSaneamento?: StatusSaneamento;
    publicado?: boolean;
  },
): ProdutoPainel {
  exigirPermissao(podeGerirCatalogo(autor.papel), "Sem permissão para editar o catálogo.");
  const produto = catalogoDemoAtual().find((item) => item.id === produtoId);
  if (!produto) {
    throw new Error("Produto não encontrado.");
  }

  if (dados.nomeComercial != null) {
    produto.nomeComercial = dados.nomeComercial.trim();
  }
  if (dados.categoria != null) {
    produto.categoria = dados.categoria.trim() || produto.categoria;
  }
  if (dados.multiploMinimo != null) {
    if (!Number.isInteger(dados.multiploMinimo) || dados.multiploMinimo < 1) {
      throw new Error("O múltiplo mínimo deve ser um inteiro maior ou igual a 1.");
    }
    produto.multiploMinimo = dados.multiploMinimo;
  }
  if (dados.precoBalcao != null) {
    if (dados.precoBalcao < 0) {
      throw new Error("O preço de balcão não pode ser negativo.");
    }
    produto.precoBalcao = dados.precoBalcao;
  }
  if (dados.statusSaneamento) {
    produto.statusSaneamento = dados.statusSaneamento;
    produto.vendavel = dados.statusSaneamento !== "nao_vendavel";
  }
  if (dados.publicado != null) {
    if (dados.publicado) {
      if (!produto.nomeComercial.trim()) {
        throw new Error("Não é possível publicar produto sem nome comercial.");
      }
      if (produto.statusSaneamento !== "saneado" || !produto.vendavel) {
        throw new Error("O produto precisa estar saneado e ser de venda para publicar.");
      }
      const repetido = catalogoDemoAtual().find(
        (item) =>
          item.id !== produto.id &&
          item.publicado &&
          item.nomeComercial.trim().toLowerCase() ===
            produto.nomeComercial.trim().toLowerCase(),
      );
      if (repetido) {
        throw new Error("Já existe produto publicado com este nome comercial.");
      }
    }
    produto.publicado = dados.publicado;
  }

  persistirLojaDemo();
  return paraProdutoPainel(produto);
}

export function importarCatalogoPainelDemo(
  autor: AutorPainel,
  bytes: Uint8Array,
  nomeArquivo: string,
) {
  exigirPermissao(podeGerirCatalogo(autor.papel), "Sem permissão para importar o catálogo.");
  const resultado = importarProdutosDePlanilha(bytes, nomeArquivo);
  if (resultado.erros.length > 0 && resultado.itens.length === 0) {
    throw new Error(resultado.erros[0] ?? "Não foi possível ler a planilha.");
  }

  const loja = obterLojaDemo();
  let novos = 0;
  let atualizados = 0;

  for (const item of resultado.itens) {
    const existente = loja.produtos.find((produto) => produto.referencia === item.referencia);
    if (existente) {
      existente.descricaoErp = item.descricao;
      existente.unidade = item.unidade;
      if (item.precoVenda != null) {
        existente.precoBalcao = item.precoVenda;
      }
      atualizados += 1;
    } else {
      loja.produtos.push({
        id: idProdutoDaReferencia(item.referencia),
        referencia: item.referencia,
        descricaoErp: item.descricao,
        nomeComercial: item.descricao,
        descricaoCliente: item.descricao,
        categoria: "Outros",
        cor: null,
        unidade: item.unidade,
        multiploMinimo: 1,
        fotoPath: null,
        precoBalcao: item.precoVenda ?? precoBalcaoFicticio(item.referencia),
        publicado: false,
        vendavel: true,
        statusSaneamento: "pendente",
      });
      novos += 1;
    }
  }

  persistirLojaDemo();
  return {
    novos,
    atualizados,
    avisos: resultado.avisos,
    erros: resultado.erros,
  };
}

export function listarClientesPainelDemo(autor: AutorPainel): ClientePainel[] {
  exigirPermissao(podeVerClientes(autor.papel), "Sem permissão para ver os clientes.");
  const incluirFinanceiro = podeVerFinanceiro(autor.papel);
  return obterLojaDemo().clientes.map((cliente) => ({
    id: cliente.id,
    nome: cliente.nome,
    codigoErp: cliente.codigoErp,
    email: cliente.email,
    statusAcesso: cliente.statusAcesso,
    ...(incluirFinanceiro
      ? {
          limiteCredito: cliente.limiteCredito,
          condicaoPagamentoPadrao: cliente.condicaoPagamentoPadrao,
          situacaoFinanceira: cliente.situacaoFinanceira,
        }
      : {}),
  }));
}

export function listarPrecosClientePainelDemo(
  autor: AutorPainel,
  clienteId: string,
): PrecoClientePainel[] {
  exigirPermissao(podeVerClientes(autor.papel), "Sem permissão para ver os preços.");
  const loja = obterLojaDemo();
  return loja.produtos
    .filter((produto) => produto.vendavel)
    .map((produto) => {
      const negociado = loja.precosNegociados.find(
        (item) =>
          item.clienteId === clienteId &&
          item.produtoId === produto.id &&
          item.ativo,
      );
      return {
        produtoId: produto.id,
        referencia: produto.referencia,
        nomeComercial: produto.nomeComercial,
        precoBalcao: produto.precoBalcao,
        precoNegociado: negociado?.precoNegociado ?? null,
        ativo: Boolean(negociado),
      };
    });
}

export function salvarPrecoClientePainelDemo(
  autor: AutorPainel,
  clienteId: string,
  produtoId: string,
  precoNegociado: number | null,
): PrecoClientePainel {
  exigirPermissao(podeGerirClientes(autor.papel), "Sem permissão para editar preços negociados.");
  const loja = obterLojaDemo();
  const produto = loja.produtos.find((item) => item.id === produtoId);
  if (!produto) {
    throw new Error("Produto não encontrado.");
  }
  if (!loja.clientes.some((item) => item.id === clienteId)) {
    throw new Error("Cliente não encontrado.");
  }

  const existente = loja.precosNegociados.find(
    (item) => item.clienteId === clienteId && item.produtoId === produtoId,
  );

  if (precoNegociado == null) {
    if (existente) {
      existente.ativo = false;
    }
  } else {
    if (precoNegociado < 0) {
      throw new Error("O preço negociado não pode ser negativo.");
    }
    if (existente) {
      existente.precoNegociado = precoNegociado;
      existente.ativo = true;
    } else {
      const novo: PrecoNegociado = {
        clienteId,
        produtoId,
        precoNegociado,
        ativo: true,
      };
      loja.precosNegociados.push(novo);
    }
  }

  persistirLojaDemo();
  return listarPrecosClientePainelDemo(autor, clienteId).find(
    (item) => item.produtoId === produtoId,
  )!;
}

export function gerarConvitePainelDemo(
  autor: AutorPainel,
  clienteId: string,
  email: string,
  origem: string,
): ConvitePainel {
  exigirPermissao(podeGerirClientes(autor.papel), "Sem permissão para gerar convite.");
  const cliente = obterLojaDemo().clientes.find((item) => item.id === clienteId);
  if (!cliente) {
    throw new Error("Cliente não encontrado.");
  }
  const token = randomBytes(18).toString("hex");
  const expira = new Date();
  expira.setDate(expira.getDate() + 7);
  const convite = {
    token,
    clienteId,
    email: email.trim().toLowerCase() || cliente.email,
    expiraEm: expira.toISOString(),
    usadoEm: null,
  };
  obterLojaDemo().convites.push(convite);
  persistirLojaDemo();
  return {
    token,
    link: `${origem.replace(/\/$/, "")}/portal/convite/${token}`,
    email: convite.email,
    expiraEm: convite.expiraEm,
    usadoEm: null,
  };
}

export function listarConvitesPainelDemo(
  autor: AutorPainel,
  clienteId: string,
  origem: string,
): ConvitePainel[] {
  exigirPermissao(podeVerClientes(autor.papel), "Sem permissão para ver convites.");
  return obterLojaDemo()
    .convites.filter((item) => item.clienteId === clienteId)
    .map((item) => ({
      token: item.token,
      link: `${origem.replace(/\/$/, "")}/portal/convite/${item.token}`,
      email: item.email,
      expiraEm: item.expiraEm,
      usadoEm: item.usadoEm,
    }));
}

