import { modoDemoAtivo } from "@/lib/ambiente";
import {
  expedirParaProducaoDemo,
  iniciarProducaoSeparacaoDemo,
  listarFilaProducaoDemo,
  obterPedidoProducaoDemo,
  salvarSeparacaoDemo,
} from "@/lib/demo/producao";
import { exigirPermissao, podeOperarProducao } from "@/lib/painel/permissoes";
import type { SessaoPainel } from "@/lib/painel/tipos";
import type { PedidoProducao, SeparacaoPedido } from "@/lib/producao/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";

function autor(sessao: SessaoPainel) {
  return { id: sessao.perfilId, nome: sessao.nome, papel: sessao.papel };
}

function usarDemo(sessao: SessaoPainel) {
  return sessao.modo === "demo" || modoDemoAtivo();
}

async function chamarFuncao(nome: string, args: Record<string, unknown>) {
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc(nome, args);
  if (error) {
    throw new Error(error.message);
  }
  return data as PedidoProducao;
}

export async function listarFilaProducao(sessao: SessaoPainel): Promise<PedidoProducao[]> {
  if (usarDemo(sessao)) {
    return listarFilaProducaoDemo(autor(sessao));
  }
  exigirPermissao(podeOperarProducao(sessao.papel), "Sem permissão para operar a produção.");
  const supabase = await criarClienteServidor();
  const { data, error } = await supabase.rpc("listar_fila_producao");
  if (error) throw new Error(error.message);
  return (data ?? []) as PedidoProducao[];
}

export async function obterPedidoProducao(
  sessao: SessaoPainel,
  pedidoId: string,
): Promise<PedidoProducao> {
  if (usarDemo(sessao)) {
    return obterPedidoProducaoDemo(autor(sessao), pedidoId);
  }
  return chamarFuncao("obter_pedido_producao", { p_pedido_id: pedidoId });
}

export async function expedirParaProducao(
  sessao: SessaoPainel,
  pedidoId: string,
): Promise<PedidoProducao> {
  if (usarDemo(sessao)) {
    return expedirParaProducaoDemo(autor(sessao), pedidoId);
  }
  return chamarFuncao("expedir_pedido_producao", { p_pedido_id: pedidoId });
}

export async function iniciarProducaoSeparacao(
  sessao: SessaoPainel,
  pedidoId: string,
): Promise<PedidoProducao> {
  if (usarDemo(sessao)) {
    return iniciarProducaoSeparacaoDemo(autor(sessao), pedidoId);
  }
  return chamarFuncao("iniciar_producao_separacao", { p_pedido_id: pedidoId });
}

export async function salvarSeparacao(
  sessao: SessaoPainel,
  pedidoId: string,
  dados: SeparacaoPedido,
): Promise<PedidoProducao> {
  if (usarDemo(sessao)) {
    return salvarSeparacaoDemo(autor(sessao), pedidoId, dados);
  }
  return chamarFuncao("salvar_separacao_producao", {
    p_pedido_id: pedidoId,
    p_volumes: dados.volumes,
    p_itens: dados.itens.map((item) => ({
      produto_id: item.produtoId,
      separado: item.separado,
      quantidade_separada: item.quantidadeSeparada,
    })),
  });
}
