import { modoDemoAtivo } from "@/lib/ambiente";
import { categoriasDemo } from "@/lib/demo/catalogo";
import {
  ativarConviteDemo,
  atualizarItemCarrinhoDemo,
  autenticarDemo,
  definirObservacaoCarrinhoDemo,
  enviarPedidoDemo,
  listarCatalogoDemo,
  listarPedidosDemo,
  obterCarrinhoDemo,
  obterConviteDemo,
  obterPedidoDemo,
  removerItemCarrinhoDemo,
  repetirPedidoDemo,
  reenviarPedidoAjustadoDemo,
} from "@/lib/demo/loja";
import { clientePorCodigo } from "@/lib/demo/ids";
import { visaoClientePedido } from "@/lib/portal/andamento";
import type {
  CarrinhoPortal,
  ConvitePortal,
  PedidoPortal,
  ProdutoPortal,
  SessaoPortal,
} from "@/lib/portal/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";
import { quantidadeEhMultiplo } from "@/lib/validacoes/quantidade";

function exigirSessao(sessao: SessaoPortal | null): SessaoPortal {
  if (!sessao) {
    throw new Error("É preciso entrar no portal.");
  }
  return sessao;
}

export async function listarCatalogo(
  sessao: SessaoPortal | null,
  filtros: { busca?: string; categoria?: string },
): Promise<ProdutoPortal[]> {
  const atual = exigirSessao(sessao);
  if (atual.modo === "demo" || modoDemoAtivo()) {
    return listarCatalogoDemo({
      clienteId: atual.clienteId,
      busca: filtros.busca,
      categoria: filtros.categoria,
    });
  }

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("catalogo_do_cliente");
  if (error) {
    throw new Error("Não foi possível carregar o catálogo.");
  }

  const produtos: ProdutoPortal[] = ((data ?? []) as Array<Record<string, unknown>>)
    .map((item) => ({
      id: String(item.id),
      referencia: String(item.referencia),
      nomeComercial: String(item.nome_comercial),
      descricaoCliente: (item.descricao_cliente as string | null) ?? null,
      categoria: (item.categoria as string | null) ?? null,
      cor: (item.cor as string | null) ?? null,
      unidade: String(item.unidade),
      multiploMinimo: Number(item.multiplo_minimo),
      fotoPath: (item.foto_path as string | null) ?? null,
      precoAplicado: Number(item.preco_aplicado),
      origemPreco: (item.origem_preco === "negociado" ? "negociado" : "balcao") as ProdutoPortal["origemPreco"],
      precoBalcao: item.preco_balcao == null ? null : Number(item.preco_balcao),
    }))
    .filter((item) =>
      filtros.categoria ? item.categoria === filtros.categoria : true,
    )
    .filter((item) => {
      if (!filtros.busca) return true;
      const busca = filtros.busca.toLowerCase();
      return (
        item.nomeComercial.toLowerCase().includes(busca) ||
        item.referencia.toLowerCase().includes(busca)
      );
    });

  return produtos;
}

export async function listarCategorias(sessao: SessaoPortal | null): Promise<string[]> {
  exigirSessao(sessao);
  if (modoDemoAtivo()) {
    return categoriasDemo();
  }
  const supabase = await criarClienteServidor();
  const { data } = await supabase.rpc("catalogo_do_cliente");
  const nomes = new Set<string>();
  for (const item of (data ?? []) as Array<{ categoria?: string | null }>) {
    if (item.categoria) nomes.add(item.categoria);
  }
  return [...nomes].sort();
}

export async function obterCarrinho(sessao: SessaoPortal | null): Promise<CarrinhoPortal> {
  const atual = exigirSessao(sessao);
  if (atual.modo === "demo" || modoDemoAtivo()) {
    return obterCarrinhoDemo(atual.clienteId);
  }
  return obterCarrinhoSupabase(atual);
}

async function obterCarrinhoSupabase(sessao: SessaoPortal): Promise<CarrinhoPortal> {
  const supabase = await criarClienteServidor();
  const catalogo = await listarCatalogo(sessao, {});
  const mapa = new Map(catalogo.map((item) => [item.id, item]));

  let { data: carrinho } = await supabase
    .from("carrinhos")
    .select("id")
    .eq("perfil_id", sessao.perfilId)
    .maybeSingle();

  if (!carrinho) {
    const criado = await supabase
      .from("carrinhos")
      .insert({ perfil_id: sessao.perfilId, cliente_id: sessao.clienteId })
      .select("id")
      .single();
    carrinho = criado.data;
  }

  if (!carrinho) {
    return { itens: [], observacaoGeral: "", total: 0, quantidadeLinhas: 0 };
  }

  const { data: itens } = await supabase
    .from("carrinho_itens")
    .select("produto_id, quantidade, observacao")
    .eq("carrinho_id", carrinho.id);

  const montados = (itens ?? []).flatMap((item) => {
    const produto = mapa.get(item.produto_id);
    if (!produto) return [];
    const subtotal = Math.round(produto.precoAplicado * item.quantidade * 100) / 100;
    return [
      {
        produtoId: produto.id,
        referencia: produto.referencia,
        nomeComercial: produto.nomeComercial,
        unidade: produto.unidade,
        quantidade: item.quantidade,
        observacao: item.observacao ?? "",
        multiploMinimo: produto.multiploMinimo,
        precoUnitario: produto.precoAplicado,
        origemPreco: produto.origemPreco,
        subtotal,
        fotoPath: produto.fotoPath,
      },
    ];
  });

  const total = Math.round(montados.reduce((s, i) => s + i.subtotal, 0) * 100) / 100;
  return {
    itens: montados,
    observacaoGeral: "",
    total,
    quantidadeLinhas: montados.length,
  };
}

export async function atualizarItemCarrinho(
  sessao: SessaoPortal | null,
  produtoId: string,
  quantidade: number,
  observacao?: string,
): Promise<CarrinhoPortal> {
  const atual = exigirSessao(sessao);
  if (atual.modo === "demo" || modoDemoAtivo()) {
    return atualizarItemCarrinhoDemo({
      clienteId: atual.clienteId,
      produtoId,
      quantidade,
      observacao,
    });
  }

  const catalogo = await listarCatalogo(atual, {});
  const produto = catalogo.find((item) => item.id === produtoId);
  if (!produto) {
    throw new Error("Produto indisponível.");
  }
  if (!quantidadeEhMultiplo(quantidade, produto.multiploMinimo)) {
    throw new Error(`A quantidade precisa ser múltiplo de ${produto.multiploMinimo}.`);
  }

  const supabase = await criarClienteServidor();
  let { data: carrinho } = await supabase
    .from("carrinhos")
    .select("id")
    .eq("perfil_id", atual.perfilId)
    .maybeSingle();
  if (!carrinho) {
    const criado = await supabase
      .from("carrinhos")
      .insert({ perfil_id: atual.perfilId, cliente_id: atual.clienteId })
      .select("id")
      .single();
    carrinho = criado.data;
  }
  if (!carrinho) {
    throw new Error("Não foi possível abrir o carrinho.");
  }

  await supabase.from("carrinho_itens").upsert(
    {
      carrinho_id: carrinho.id,
      produto_id: produtoId,
      quantidade,
      observacao: observacao ?? null,
    },
    { onConflict: "carrinho_id,produto_id" },
  );

  return obterCarrinhoSupabase(atual);
}

export async function removerItemCarrinho(
  sessao: SessaoPortal | null,
  produtoId: string,
): Promise<CarrinhoPortal> {
  const atual = exigirSessao(sessao);
  if (atual.modo === "demo" || modoDemoAtivo()) {
    return removerItemCarrinhoDemo(atual.clienteId, produtoId);
  }
  const supabase = await criarClienteServidor();
  const { data: carrinho } = await supabase
    .from("carrinhos")
    .select("id")
    .eq("perfil_id", atual.perfilId)
    .maybeSingle();
  if (carrinho) {
    await supabase
      .from("carrinho_itens")
      .delete()
      .eq("carrinho_id", carrinho.id)
      .eq("produto_id", produtoId);
  }
  return obterCarrinhoSupabase(atual);
}

export async function salvarObservacaoCarrinho(
  sessao: SessaoPortal | null,
  observacaoGeral: string,
) {
  const atual = exigirSessao(sessao);
  if (atual.modo === "demo" || modoDemoAtivo()) {
    definirObservacaoCarrinhoDemo(atual.clienteId, observacaoGeral);
  }
}

export async function enviarPedido(
  sessao: SessaoPortal | null,
  chave: string,
  observacaoGeral?: string,
): Promise<PedidoPortal> {
  const atual = exigirSessao(sessao);
  if (atual.modo === "demo" || modoDemoAtivo()) {
    return enviarPedidoDemo({
      clienteId: atual.clienteId,
      chaveIdempotencia: chave,
      observacaoGeral,
    });
  }

  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("enviar_pedido_portal", {
    p_chave_idempotencia: chave,
    p_observacao_geral: observacaoGeral ?? null,
  });
  if (error || !data) {
    throw new Error(error?.message ?? "Não foi possível enviar o pedido.");
  }
  const pedido = await obterPedido(atual, String(data));
  if (!pedido) {
    throw new Error("Pedido enviado, mas não foi possível abrir a confirmação.");
  }
  return pedido;
}

export async function listarPedidos(sessao: SessaoPortal | null): Promise<PedidoPortal[]> {
  const atual = exigirSessao(sessao);
  if (atual.modo === "demo" || modoDemoAtivo()) {
    return listarPedidosDemo(atual.clienteId);
  }

  const supabase = await criarClienteServidor();
  const { data: pedidos } = await supabase
    .from("pedido_portal")
    .select("id, numero, status, enviado_em, observacao_geral, valor_total")
    .neq("status", "rascunho")
    .order("enviado_em", { ascending: false });

  const lista: PedidoPortal[] = [];
  for (const pedido of pedidos ?? []) {
    const detalhe = await obterPedido(atual, pedido.id);
    if (detalhe) lista.push(detalhe);
  }
  return lista;
}

export async function obterPedido(
  sessao: SessaoPortal | null,
  pedidoId: string,
): Promise<PedidoPortal | null> {
  const atual = exigirSessao(sessao);
  if (atual.modo === "demo" || modoDemoAtivo()) {
    return obterPedidoDemo(atual.clienteId, pedidoId);
  }

  const supabase = await criarClienteServidor();
  const { data: pedido } = await supabase
    .from("pedido_portal")
    .select("id, numero, status, enviado_em, observacao_geral, valor_total, cliente_id, motivo_ajuste, motivo_recusa")
    .eq("id", pedidoId)
    .maybeSingle();

  if (!pedido || pedido.cliente_id !== atual.clienteId) {
    return null;
  }

  const { data: itens } = await supabase
    .from("pedido_item_portal")
    .select(
      "produto_id, referencia_copia, nome_comercial_copia, unidade_copia, quantidade, observacao, preco_unitario_aplicado, origem_preco, subtotal",
    )
    .eq("pedido_id", pedido.id)
    .order("ordem");

  const { data: eventos } = await supabase
    .from("pedido_eventos")
    .select("id, tipo, de_status, para_status, motivo, criado_em, visivel_cliente")
    .eq("pedido_id", pedido.id)
    .eq("visivel_cliente", true)
    .order("criado_em");

  return visaoClientePedido({
    id: pedido.id,
    numero: pedido.numero ?? "",
    status: pedido.status,
    enviadoEm: pedido.enviado_em ?? "",
    observacaoGeral: pedido.observacao_geral,
    valorTotal: Number(pedido.valor_total ?? 0),
    motivoAjuste: pedido.motivo_ajuste,
    motivoRecusa: pedido.motivo_recusa,
    eventos: (eventos ?? []).map((evento) => ({
      id: evento.id,
      tipo: evento.tipo,
      deStatus: evento.de_status,
      paraStatus: evento.para_status,
      motivo: evento.motivo,
      criadoEm: evento.criado_em,
      visivelCliente: Boolean(evento.visivel_cliente),
    })),
    itens: (itens ?? []).map((item) => ({
      produtoId: item.produto_id,
      referencia: item.referencia_copia,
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
  });
}

export async function reenviarPedidoAjustado(
  sessao: SessaoPortal | null,
  pedidoId: string,
  params: {
    observacaoGeral?: string;
    itens: Array<{ produtoId: string; quantidade: number; observacao?: string | null }>;
  },
): Promise<PedidoPortal> {
  const atual = exigirSessao(sessao);
  if (atual.modo === "demo" || modoDemoAtivo()) {
    return reenviarPedidoAjustadoDemo({
      clienteId: atual.clienteId,
      pedidoId,
      observacaoGeral: params.observacaoGeral,
      itens: params.itens,
    });
  }

  const pedido = await obterPedido(atual, pedidoId);
  if (!pedido) {
    throw new Error("Pedido não encontrado.");
  }
  if (pedido.status !== "ajuste_solicitado") {
    throw new Error("Só é possível reenviar um pedido com ajuste solicitado.");
  }

  const supabase = await criarClienteServidor();
  await supabase.from("pedido_itens").delete().eq("pedido_id", pedidoId);

  let ordem = 0;
  let total = 0;
  for (const item of params.itens) {
    const catalogo = await listarCatalogo(atual, {});
    const produto = catalogo.find((linha) => linha.id === item.produtoId);
    if (!produto) {
      throw new Error("Há produto indisponível no pedido.");
    }
    if (!quantidadeEhMultiplo(item.quantidade, produto.multiploMinimo)) {
      throw new Error(`A quantidade precisa ser múltiplo de ${produto.multiploMinimo}.`);
    }
    ordem += 1;
    const subtotal = Math.round(produto.precoAplicado * item.quantidade * 100) / 100;
    total += subtotal;
    await supabase.from("pedido_itens").insert({
      pedido_id: pedidoId,
      ordem,
      produto_id: produto.id,
      referencia_copia: produto.referencia,
      descricao_erp_copia: produto.nomeComercial,
      nome_comercial_copia: produto.nomeComercial,
      unidade_copia: produto.unidade,
      quantidade: item.quantidade,
      observacao: item.observacao ?? null,
      preco_unitario_aplicado: produto.precoAplicado,
      origem_preco: produto.origemPreco,
      subtotal,
    });
  }

  const { error } = await supabase
    .from("pedidos")
    .update({
      status: "enviado",
      observacao_geral: params.observacaoGeral ?? pedido.observacaoGeral,
      valor_total: Math.round(total * 100) / 100,
      motivo_ajuste: null,
      enviado_em: new Date().toISOString(),
    })
    .eq("id", pedidoId);
  if (error) {
    throw new Error(error.message);
  }

  const atualizado = await obterPedido(atual, pedidoId);
  if (!atualizado) {
    throw new Error("Pedido reenviado, mas não foi possível abrir o detalhe.");
  }
  return atualizado;
}

export async function repetirPedido(
  sessao: SessaoPortal | null,
  pedidoId: string,
  modo: "substituir" | "juntar",
) {
  const atual = exigirSessao(sessao);
  if (atual.modo === "demo" || modoDemoAtivo()) {
    return repetirPedidoDemo({
      clienteId: atual.clienteId,
      pedidoId,
      modo,
    });
  }

  const pedido = await obterPedido(atual, pedidoId);
  if (!pedido) {
    throw new Error("Pedido não encontrado.");
  }
  if (modo === "substituir") {
    const carrinho = await obterCarrinho(atual);
    for (const item of carrinho.itens) {
      await removerItemCarrinho(atual, item.produtoId);
    }
  }
  const indisponiveis: string[] = [];
  for (const item of pedido.itens) {
    try {
      await atualizarItemCarrinho(atual, item.produtoId, item.quantidade, item.observacao ?? "");
    } catch {
      indisponiveis.push(item.nomeComercial);
    }
  }
  return { carrinho: await obterCarrinho(atual), indisponiveis };
}

export async function obterConvite(token: string): Promise<ConvitePortal | null> {
  if (modoDemoAtivo()) {
    const convite = obterConviteDemo(token);
    if (!convite) return null;
    return {
      token: convite.token,
      clienteNome: convite.clienteNome,
      email: convite.email,
      expirado: convite.expirado,
      usado: convite.usado,
    };
  }

  const supabase = await criarClienteServidor();
  const hash = await hashToken(token);
  const { data } = await supabase
    .from("convites")
    .select("email, expira_em, usado_em, cliente_id")
    .eq("token_hash", hash)
    .maybeSingle();
  if (!data) return null;
  return {
    token,
    clienteNome: "Cliente",
    email: data.email,
    expirado: new Date(data.expira_em).getTime() < Date.now(),
    usado: Boolean(data.usado_em),
  };
}

export async function ativarConvite(params: {
  token: string;
  senha: string;
  aceitouTermos: boolean;
}) {
  if (modoDemoAtivo()) {
    return ativarConviteDemo(params);
  }
  throw new Error(
    "A ativação com Supabase Auth será concluída quando as chaves reais estiverem configuradas.",
  );
}

export async function entrarComSenha(email: string, senha: string) {
  if (modoDemoAtivo()) {
    return autenticarDemo(email, senha);
  }
  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (error) {
    throw new Error("E-mail ou senha inválidos.");
  }
  return null;
}

export function clienteDemoPorCodigo(codigo: string) {
  return clientePorCodigo(codigo);
}

async function hashToken(token: string): Promise<string> {
  const dados = new TextEncoder().encode(token);
  const hash = await crypto.subtle.digest("SHA-256", dados);
  return Buffer.from(hash).toString("hex");
}
