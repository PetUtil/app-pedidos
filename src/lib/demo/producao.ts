import type { PapelInterno } from "@/lib/papeis";
import { exigirPermissao, podeOperarProducao } from "@/lib/painel/permissoes";
import { transicaoPermitida } from "@/lib/pedidos/transicoes";
import type { StatusPedido } from "@/lib/pedidos/status";
import { compararFilaProducao, estaNaFilaProducao } from "@/lib/producao/regras";
import type { PedidoProducao, SeparacaoPedido } from "@/lib/producao/tipos";
import {
  novoEvento,
  obterLojaDemo,
  obterPedidoLoja,
  persistirLojaDemo,
  type PedidoLoja,
} from "@/lib/demo/loja";

type AutorProducao = {
  id: string;
  nome: string;
  papel: PapelInterno;
};

function exigirOperacao(papel: PapelInterno) {
  exigirPermissao(
    podeOperarProducao(papel),
    "Sem permissão para operar a produção.",
  );
}

function exigirPedido(pedidoId: string): PedidoLoja {
  const pedido = obterPedidoLoja(pedidoId);
  if (!pedido) {
    throw new Error("Pedido não encontrado.");
  }
  return pedido;
}

function paraProducao(pedido: PedidoLoja): PedidoProducao {
  const cliente = obterLojaDemo().clientes.find((item) => item.id === pedido.clienteId);
  return {
    id: pedido.id,
    numero: pedido.numero,
    clienteNome: cliente?.nome ?? "Cliente",
    status: pedido.status,
    prioridadeEntrega: pedido.prioridadeEntrega,
    aprovadoEm: pedido.aprovadoEm,
    enviadoEm: pedido.enviadoEm,
    observacaoGeral: pedido.observacaoGeral,
    observacaoInterna: pedido.observacaoInterna,
    volumesPreparados: pedido.volumesPreparados,
    quantidadeLinhas: pedido.itens.length,
    itens: pedido.itens.map((item) => ({
      produtoId: item.produtoId,
      referencia: item.referencia,
      nomeComercial: item.nomeComercial,
      unidade: item.unidade,
      quantidade: item.quantidade,
      observacao: item.observacao,
      separado: Boolean(item.separado),
      quantidadeSeparada: item.quantidadeSeparada,
    })),
  };
}

export function listarFilaProducaoDemo(autor: AutorProducao): PedidoProducao[] {
  exigirOperacao(autor.papel);
  return obterLojaDemo()
    .pedidos.filter((pedido) => estaNaFilaProducao(pedido.status))
    .slice()
    .sort(compararFilaProducao)
    .map(paraProducao);
}

export function obterPedidoProducaoDemo(
  autor: AutorProducao,
  pedidoId: string,
): PedidoProducao {
  exigirOperacao(autor.papel);
  const pedido = exigirPedido(pedidoId);
  if (!estaNaFilaProducao(pedido.status)) {
    throw new Error("Este pedido não está na fila de produção.");
  }
  return paraProducao(pedido);
}

function avancar(
  autor: AutorProducao,
  pedidoId: string,
  destino: StatusPedido,
  tipo: string,
  mensagemEtapa: string,
): PedidoProducao {
  exigirOperacao(autor.papel);
  const pedido = exigirPedido(pedidoId);
  if (!transicaoPermitida(pedido.status, destino, autor.papel)) {
    throw new Error(mensagemEtapa);
  }
  const deStatus = pedido.status;
  pedido.status = destino;
  pedido.eventos.push(
    novoEvento({
      tipo,
      deStatus,
      paraStatus: destino,
      autorNome: autor.nome,
      autorPapel: autor.papel,
      visivelCliente: true,
    }),
  );
  persistirLojaDemo();
  return paraProducao(pedido);
}

export function expedirParaProducaoDemo(
  autor: AutorProducao,
  pedidoId: string,
): PedidoProducao {
  return avancar(
    autor,
    pedidoId,
    "expedido_producao",
    "expedicao_producao",
    "Só é possível expedir para produção um pedido aprovado.",
  );
}

export function iniciarProducaoSeparacaoDemo(
  autor: AutorProducao,
  pedidoId: string,
): PedidoProducao {
  return avancar(
    autor,
    pedidoId,
    "em_producao_separacao",
    "inicio_producao",
    "Só é possível iniciar a produção de um pedido já expedido.",
  );
}

export function salvarSeparacaoDemo(
  autor: AutorProducao,
  pedidoId: string,
  dados: SeparacaoPedido,
): PedidoProducao {
  exigirOperacao(autor.papel);
  const pedido = exigirPedido(pedidoId);
  if (pedido.status !== "em_producao_separacao") {
    throw new Error("O checklist abre depois de iniciar a produção e a separação.");
  }
  if (!Number.isInteger(dados.volumes) || dados.volumes < 1) {
    throw new Error("Informe quantos volumes foram preparados.");
  }

  const vistos = new Set<string>();
  for (const linha of dados.itens) {
    if (vistos.has(linha.produtoId)) {
      throw new Error("Item repetido na separação.");
    }
    vistos.add(linha.produtoId);
    const item = pedido.itens.find((atual) => atual.produtoId === linha.produtoId);
    if (!item) {
      throw new Error("Item não encontrado neste pedido.");
    }
    if (
      !Number.isInteger(linha.quantidadeSeparada) ||
      linha.quantidadeSeparada < 0 ||
      linha.quantidadeSeparada > item.quantidade
    ) {
      throw new Error(
        "A quantidade separada precisa ficar entre zero e a quantidade do pedido.",
      );
    }
    if (linha.separado && linha.quantidadeSeparada < 1) {
      throw new Error("Informe a quantidade separada do item marcado.");
    }
    item.separado = linha.separado;
    item.quantidadeSeparada = linha.quantidadeSeparada;
  }

  pedido.volumesPreparados = dados.volumes;
  pedido.eventos.push(
    novoEvento({
      tipo: "separacao",
      deStatus: pedido.status,
      paraStatus: pedido.status,
      autorNome: autor.nome,
      autorPapel: autor.papel,
      visivelCliente: false,
      detalhes: {
        volumes: dados.volumes,
        itensSeparados: dados.itens.filter((item) => item.separado).length,
      },
    }),
  );
  persistirLojaDemo();
  return paraProducao(pedido);
}
