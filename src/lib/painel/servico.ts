import { modoDemoAtivo } from "@/lib/ambiente";
import {
  aprovarPedidoDemo,
  atualizarProdutoPainelDemo,
  gerarConvitePainelDemo,
  importarCatalogoPainelDemo,
  listarCatalogoPainelDemo,
  listarClientesPainelDemo,
  listarConvitesPainelDemo,
  listarFilaDemo,
  listarPrecosClientePainelDemo,
  marcarLancadoErpDemo,
  obterFichaErpDemo,
  obterPedidoPainelDemo,
  pedirAjustePedidoDemo,
  recusarPedidoDemo,
  salvarPrecoClientePainelDemo,
} from "@/lib/demo/painel";
import type { StatusSaneamento } from "@/lib/demo/catalogo";
import type { SessaoPainel } from "@/lib/painel/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { podeMarcarLancamentoErp } from "@/lib/pedidos/transicoes";
import type { StatusPedido } from "@/lib/pedidos/status";

function autor(sessao: SessaoPainel) {
  return { id: sessao.perfilId, nome: sessao.nome, papel: sessao.papel };
}

function usarDemo(sessao: SessaoPainel) {
  return sessao.modo === "demo" || modoDemoAtivo();
}

export async function listarFila(
  sessao: SessaoPainel,
  filtros: { status?: string; busca?: string },
) {
  if (usarDemo(sessao)) {
    return listarFilaDemo(autor(sessao), filtros);
  }

  const supabase = await criarClienteServidor();
  let consulta = supabase
    .from("pedidos")
    .select(
      "id, numero, cliente_id, status, enviado_em, valor_total, prioridade_entrega, erp_lancado, clientes(nome, codigo_erp)",
    )
    .neq("status", "rascunho")
    .order("enviado_em", { ascending: false });

  if (filtros.status) {
    consulta = consulta.eq("status", filtros.status);
  }

  const { data, error } = await consulta;
  if (error) {
    throw new Error("Não foi possível carregar a fila de pedidos.");
  }

  const lista = [];
  for (const pedido of data ?? []) {
    const cliente = pedido.clientes as { nome?: string; codigo_erp?: string } | null;
    const { data: itens } = await supabase
      .from("pedido_itens")
      .select("quantidade")
      .eq("pedido_id", pedido.id);
    const busca = filtros.busca?.trim().toLowerCase() ?? "";
    const numero = String(pedido.numero ?? "");
    const nome = cliente?.nome ?? "";
    if (busca && !numero.toLowerCase().includes(busca) && !nome.toLowerCase().includes(busca)) {
      continue;
    }
    lista.push({
      id: pedido.id,
      numero,
      clienteId: pedido.cliente_id,
      clienteNome: nome || "Cliente",
      clienteCodigoErp: cliente?.codigo_erp ?? null,
      status: pedido.status as StatusPedido,
      enviadoEm: pedido.enviado_em ?? "",
      quantidadeLinhas: itens?.length ?? 0,
      quantidadeItens: (itens ?? []).reduce((s, i) => s + Number(i.quantidade), 0),
      valorTotal: Number(pedido.valor_total ?? 0),
      prioridadeEntrega: pedido.prioridade_entrega,
      erpLancado: Boolean(pedido.erp_lancado),
    });
  }
  return lista;
}

export async function obterPedidoPainel(
  sessao: SessaoPainel,
  pedidoId: string,
  iniciarValidacao = false,
) {
  if (usarDemo(sessao)) {
    return obterPedidoPainelDemo(autor(sessao), pedidoId, iniciarValidacao);
  }

  const supabase = await criarClienteServidor();
  if (iniciarValidacao && (sessao.papel === "dono" || sessao.papel === "equipe")) {
    const { data: atual } = await supabase
      .from("pedidos")
      .select("status")
      .eq("id", pedidoId)
      .maybeSingle();
    if (atual?.status === "enviado") {
      await supabase.from("pedidos").update({ status: "em_validacao" }).eq("id", pedidoId);
    }
  }

  const { data: pedido } = await supabase
    .from("pedidos")
    .select(
      "id, numero, cliente_id, status, enviado_em, observacao_geral, valor_total, prioridade_entrega, motivo_ajuste, motivo_recusa, observacao_interna, aprovado_por, aprovado_em, liberacao_financeira, erp_lancado, erp_referencia, erp_lancado_por, erp_lancado_em, clientes(nome, codigo_erp)",
    )
    .eq("id", pedidoId)
    .maybeSingle();

  if (!pedido) {
    throw new Error("Pedido não encontrado.");
  }

  const { data: itens } = await supabase
    .from("pedido_itens")
    .select(
      "produto_id, referencia_copia, descricao_erp_copia, nome_comercial_copia, unidade_copia, quantidade, observacao, preco_unitario_aplicado, origem_preco, subtotal",
    )
    .eq("pedido_id", pedidoId)
    .order("ordem");

  const { data: eventos } = await supabase
    .from("pedido_eventos")
    .select("id, tipo, de_status, para_status, motivo, criado_em, autor_papel, visivel_cliente")
    .eq("pedido_id", pedidoId)
    .order("criado_em");

  const cliente = pedido.clientes as { nome?: string; codigo_erp?: string } | null;

  return {
    id: pedido.id,
    numero: pedido.numero ?? "",
    clienteId: pedido.cliente_id,
    clienteNome: cliente?.nome ?? "Cliente",
    clienteCodigoErp: cliente?.codigo_erp ?? null,
    status: pedido.status as StatusPedido,
    enviadoEm: pedido.enviado_em ?? "",
    quantidadeLinhas: itens?.length ?? 0,
    quantidadeItens: (itens ?? []).reduce((s, i) => s + Number(i.quantidade), 0),
    valorTotal: Number(pedido.valor_total ?? 0),
    prioridadeEntrega: pedido.prioridade_entrega,
    erpLancado: Boolean(pedido.erp_lancado),
    observacaoGeral: pedido.observacao_geral,
    motivoAjuste: pedido.motivo_ajuste,
    motivoRecusa: pedido.motivo_recusa,
    observacaoInterna: pedido.observacao_interna ?? null,
    aprovadoPor: pedido.aprovado_por,
    aprovadoEm: pedido.aprovado_em,
    liberacaoFinanceira: pedido.liberacao_financeira,
    erpReferencia: pedido.erp_referencia,
    erpLancadoPor: pedido.erp_lancado_por,
    erpLancadoEm: pedido.erp_lancado_em,
    itens: (itens ?? []).map((item) => ({
      produtoId: item.produto_id,
      referencia: item.referencia_copia,
      descricaoErp: item.descricao_erp_copia,
      nomeComercial: item.nome_comercial_copia,
      unidade: item.unidade_copia,
      quantidade: item.quantidade,
      observacao: item.observacao,
      precoUnitarioAplicado: Number(item.preco_unitario_aplicado ?? 0),
      origemPreco: (item.origem_preco === "negociado" ? "negociado" : "balcao") as
        | "negociado"
        | "balcao",
      subtotal: Number(item.subtotal ?? 0),
    })),
    eventos: (eventos ?? []).map((evento) => ({
      id: evento.id,
      tipo: evento.tipo,
      deStatus: evento.de_status,
      paraStatus: evento.para_status,
      motivo: evento.motivo,
      criadoEm: evento.criado_em,
      autorNome: evento.autor_papel ?? "equipe",
      autorPapel: evento.autor_papel ?? "equipe",
      visivelCliente: Boolean(evento.visivel_cliente),
    })),
  };
}

export async function aprovarPedido(
  sessao: SessaoPainel,
  pedidoId: string,
  params: {
    prioridadeEntrega: "normal" | "alta" | "urgente";
    observacaoInterna?: string;
    aguardarLiberacaoFinanceira?: boolean;
  },
) {
  if (usarDemo(sessao)) {
    return aprovarPedidoDemo(autor(sessao), pedidoId, params);
  }
  if (sessao.papel !== "dono") {
    const erro = new Error("Somente o dono pode aprovar o pedido.") as Error & { status: number };
    erro.status = 403;
    throw erro;
  }
  const supabase = await criarClienteServidor();
  const destino = params.aguardarLiberacaoFinanceira
    ? "aguardando_liberacao_financeira"
    : "aprovado";
  const { error } = await supabase
    .from("pedidos")
    .update({
      status: destino,
      prioridade_entrega: params.prioridadeEntrega,
      observacao_interna: params.observacaoInterna?.trim() || null,
      aprovado_por: sessao.perfilId,
      aprovado_em: new Date().toISOString(),
      liberacao_financeira: params.aguardarLiberacaoFinanceira ? "pendente" : "nao_aplicavel",
    })
    .eq("id", pedidoId);
  if (error) {
    throw new Error(error.message);
  }
  return obterPedidoPainel(sessao, pedidoId);
}

export async function pedirAjustePedido(
  sessao: SessaoPainel,
  pedidoId: string,
  motivo: string,
) {
  if (usarDemo(sessao)) {
    return pedirAjustePedidoDemo(autor(sessao), pedidoId, motivo);
  }
  if (sessao.papel !== "dono") {
    const erro = new Error("Somente o dono pode pedir ajuste.") as Error & { status: number };
    erro.status = 403;
    throw erro;
  }
  if (motivo.trim().length < 3) {
    throw new Error("Informe o que o cliente precisa ajustar.");
  }
  const supabase = await criarClienteServidor();
  const { error } = await supabase
    .from("pedidos")
    .update({ status: "ajuste_solicitado", motivo_ajuste: motivo.trim() })
    .eq("id", pedidoId);
  if (error) throw new Error(error.message);
  return obterPedidoPainel(sessao, pedidoId);
}

export async function recusarPedido(
  sessao: SessaoPainel,
  pedidoId: string,
  motivo: string,
) {
  if (usarDemo(sessao)) {
    return recusarPedidoDemo(autor(sessao), pedidoId, motivo);
  }
  if (sessao.papel !== "dono") {
    const erro = new Error("Somente o dono pode recusar o pedido.") as Error & { status: number };
    erro.status = 403;
    throw erro;
  }
  if (motivo.trim().length < 3) {
    throw new Error("Informe o motivo da recusa.");
  }
  const supabase = await criarClienteServidor();
  const { error } = await supabase
    .from("pedidos")
    .update({ status: "recusado", motivo_recusa: motivo.trim() })
    .eq("id", pedidoId);
  if (error) throw new Error(error.message);
  return obterPedidoPainel(sessao, pedidoId);
}

export async function obterFichaErp(sessao: SessaoPainel, pedidoId: string) {
  if (usarDemo(sessao)) {
    return obterFichaErpDemo(autor(sessao), pedidoId);
  }
  const pedido = await obterPedidoPainel(sessao, pedidoId);
  if (!podeMarcarLancamentoErp(pedido.status)) {
    throw new Error("A ficha só fica disponível depois da aprovação.");
  }
  return {
    numero: pedido.numero,
    data: pedido.aprovadoEm ?? pedido.enviadoEm,
    clienteNome: pedido.clienteNome,
    clienteCodigoErp: pedido.clienteCodigoErp,
    prioridadeEntrega: pedido.prioridadeEntrega,
    observacaoInterna: pedido.observacaoInterna,
    status: pedido.status,
    erpLancado: pedido.erpLancado,
    erpReferencia: pedido.erpReferencia,
    erpLancadoEm: pedido.erpLancadoEm,
    erpLancadoPor: pedido.erpLancadoPor,
    valorTotal: pedido.valorTotal,
    itens: pedido.itens,
  };
}

export async function marcarLancadoErp(
  sessao: SessaoPainel,
  pedidoId: string,
  referenciaErp?: string,
) {
  if (usarDemo(sessao)) {
    return marcarLancadoErpDemo(autor(sessao), pedidoId, referenciaErp);
  }
  if (sessao.papel !== "dono" && sessao.papel !== "financeiro") {
    const erro = new Error(
      "Somente o financeiro ou o dono pode marcar o lançamento no ERP.",
    ) as Error & { status: number };
    erro.status = 403;
    throw erro;
  }
  const pedido = await obterPedidoPainel(sessao, pedidoId);
  if (!podeMarcarLancamentoErp(pedido.status)) {
    throw new Error("Só é possível marcar lançamento depois da aprovação.");
  }
  const supabase = await criarClienteServidor();
  const { error } = await supabase
    .from("pedidos")
    .update({
      erp_lancado: true,
      erp_referencia: referenciaErp?.trim() || null,
      erp_lancado_por: sessao.perfilId,
      erp_lancado_em: new Date().toISOString(),
    })
    .eq("id", pedidoId);
  if (error) throw new Error(error.message);
  return obterPedidoPainel(sessao, pedidoId);
}

export async function listarCatalogoPainel(sessao: SessaoPainel, busca?: string) {
  if (usarDemo(sessao)) {
    return listarCatalogoPainelDemo(autor(sessao), busca);
  }
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("produtos")
    .select(
      "id, referencia, descricao_erp, nome_comercial, unidade, multiplo_minimo, preco_balcao, publicado, vendavel, status_saneamento, categorias(nome)",
    )
    .order("referencia");
  return (data ?? [])
    .filter((item) => {
      if (!busca?.trim()) return true;
      const alvo = `${item.referencia} ${item.nome_comercial ?? ""} ${item.descricao_erp}`.toLowerCase();
      return alvo.includes(busca.toLowerCase());
    })
    .map((item) => ({
      id: item.id,
      referencia: item.referencia,
      descricaoErp: item.descricao_erp,
      nomeComercial: item.nome_comercial ?? "",
      categoria: (item.categorias as { nome?: string } | null)?.nome ?? "",
      unidade: item.unidade,
      multiploMinimo: item.multiplo_minimo,
      precoBalcao: Number(item.preco_balcao ?? 0),
      publicado: Boolean(item.publicado),
      vendavel: Boolean(item.vendavel),
      statusSaneamento: item.status_saneamento as StatusSaneamento,
    }));
}

export async function atualizarProdutoPainel(
  sessao: SessaoPainel,
  produtoId: string,
  dados: {
    nomeComercial?: string;
    categoria?: string;
    multiploMinimo?: number;
    precoBalcao?: number;
    statusSaneamento?: StatusSaneamento;
    publicado?: boolean;
  },
) {
  if (usarDemo(sessao)) {
    return atualizarProdutoPainelDemo(autor(sessao), produtoId, dados);
  }
  if (sessao.papel !== "dono" && sessao.papel !== "equipe") {
    const erro = new Error("Sem permissão para editar o catálogo.") as Error & { status: number };
    erro.status = 403;
    throw erro;
  }
  const supabase = await criarClienteServidor();
  const patch: Record<string, unknown> = {};
  if (dados.nomeComercial != null) patch.nome_comercial = dados.nomeComercial;
  if (dados.multiploMinimo != null) patch.multiplo_minimo = dados.multiploMinimo;
  if (dados.precoBalcao != null) patch.preco_balcao = dados.precoBalcao;
  if (dados.statusSaneamento) {
    patch.status_saneamento = dados.statusSaneamento;
    patch.vendavel = dados.statusSaneamento !== "nao_vendavel";
  }
  if (dados.publicado != null) patch.publicado = dados.publicado;
  const { error } = await supabase.from("produtos").update(patch).eq("id", produtoId);
  if (error) throw new Error(error.message);
  const lista = await listarCatalogoPainel(sessao);
  return lista.find((item) => item.id === produtoId);
}

export async function importarCatalogoPainel(
  sessao: SessaoPainel,
  bytes: Uint8Array,
  nomeArquivo: string,
) {
  if (usarDemo(sessao)) {
    return importarCatalogoPainelDemo(autor(sessao), bytes, nomeArquivo);
  }
  throw new Error(
    "A importação com Supabase usa o mesmo importador; configure as chaves e aplique pelo painel de demonstração local enquanto o banco real não estiver ligado.",
  );
}

export async function listarClientesPainel(sessao: SessaoPainel) {
  if (usarDemo(sessao)) {
    return listarClientesPainelDemo(autor(sessao));
  }
  const supabase = await criarClienteServidor();
  const { data } = await supabase
    .from("clientes")
    .select("id, nome, codigo_erp, email_contato, status_acesso")
    .order("nome");
  const lista = (data ?? []).map((item) => ({
    id: item.id,
    nome: item.nome,
    codigoErp: item.codigo_erp,
    email: item.email_contato,
    statusAcesso: item.status_acesso,
  }));

  if (sessao.papel !== "dono" && sessao.papel !== "financeiro") {
    return lista;
  }

  const { data: financeiro } = await supabase
    .from("clientes_financeiro")
    .select("id, limite_credito, condicao_pagamento_padrao, situacao_financeira");

  return lista.map((item) => {
    const extra = (financeiro ?? []).find((linha) => linha.id === item.id);
    return {
      ...item,
      limiteCredito: extra?.limite_credito == null ? null : Number(extra.limite_credito),
      condicaoPagamentoPadrao: extra?.condicao_pagamento_padrao ?? null,
      situacaoFinanceira: extra?.situacao_financeira ?? "regular",
    };
  });
}

export async function listarPrecosClientePainel(sessao: SessaoPainel, clienteId: string) {
  if (usarDemo(sessao)) {
    return listarPrecosClientePainelDemo(autor(sessao), clienteId);
  }
  const supabase = await criarClienteServidor();
  const { data: produtos } = await supabase
    .from("produtos")
    .select("id, referencia, nome_comercial, preco_balcao, vendavel")
    .eq("vendavel", true);
  const { data: precos } = await supabase
    .from("precos_cliente")
    .select("produto_id, preco_negociado, ativo")
    .eq("cliente_id", clienteId);
  return (produtos ?? []).map((produto) => {
    const negociado = (precos ?? []).find(
      (item) => item.produto_id === produto.id && item.ativo,
    );
    return {
      produtoId: produto.id,
      referencia: produto.referencia,
      nomeComercial: produto.nome_comercial ?? produto.referencia,
      precoBalcao: Number(produto.preco_balcao ?? 0),
      precoNegociado: negociado ? Number(negociado.preco_negociado) : null,
      ativo: Boolean(negociado),
    };
  });
}

export async function salvarPrecoClientePainel(
  sessao: SessaoPainel,
  clienteId: string,
  produtoId: string,
  precoNegociado: number | null,
) {
  if (usarDemo(sessao)) {
    return salvarPrecoClientePainelDemo(autor(sessao), clienteId, produtoId, precoNegociado);
  }
  if (sessao.papel !== "dono" && sessao.papel !== "equipe") {
    const erro = new Error("Sem permissão para editar preços negociados.") as Error & {
      status: number;
    };
    erro.status = 403;
    throw erro;
  }
  const supabase = await criarClienteServidor();
  if (precoNegociado == null) {
    await supabase
      .from("precos_cliente")
      .update({ ativo: false })
      .eq("cliente_id", clienteId)
      .eq("produto_id", produtoId);
  } else {
    await supabase.from("precos_cliente").upsert(
      {
        cliente_id: clienteId,
        produto_id: produtoId,
        preco_negociado: precoNegociado,
        ativo: true,
      },
      { onConflict: "cliente_id,produto_id" },
    );
  }
  const lista = await listarPrecosClientePainel(sessao, clienteId);
  return lista.find((item) => item.produtoId === produtoId);
}

export async function gerarConvitePainel(
  sessao: SessaoPainel,
  clienteId: string,
  email: string,
  origem: string,
) {
  if (usarDemo(sessao)) {
    return gerarConvitePainelDemo(autor(sessao), clienteId, email, origem);
  }
  throw new Error(
    "A geração de convite com Supabase Auth será concluída quando as chaves reais estiverem configuradas. Use o modo de demonstração para testar o link.",
  );
}

export async function listarConvitesPainel(
  sessao: SessaoPainel,
  clienteId: string,
  origem: string,
) {
  if (usarDemo(sessao)) {
    return listarConvitesPainelDemo(autor(sessao), clienteId, origem);
  }
  return [];
}
