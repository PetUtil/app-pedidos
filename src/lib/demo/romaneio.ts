import type { PapelInterno } from "@/lib/papeis";
import {
  exigirPermissao,
  podeOperarRomaneios,
  podeVerRomaneios,
} from "@/lib/painel/permissoes";
import { transicaoPermitida } from "@/lib/pedidos/transicoes";
import {
  montarResumoProdutos,
  pedidoProntoParaEmbarque,
  somarVolumes,
} from "@/lib/romaneio/regras";
import type {
  CriacaoRomaneio,
  DadosCarga,
  PedidoRomaneio,
  Romaneio,
} from "@/lib/romaneio/tipos";
import {
  novoEvento,
  obterLojaDemo,
  obterPedidoLoja,
  persistirLojaDemo,
  type PedidoLoja,
  type RomaneioLoja,
} from "@/lib/demo/loja";

type AutorRomaneio = {
  id: string;
  nome: string;
  papel: PapelInterno;
};

function exigirConsulta(papel: PapelInterno) {
  exigirPermissao(
    podeVerRomaneios(papel),
    "Sem permissão para consultar os romaneios.",
  );
}

function exigirOperacao(papel: PapelInterno) {
  exigirPermissao(
    podeOperarRomaneios(papel),
    "Sem permissão para montar ou expedir romaneio.",
  );
}

function textoOpcional(valor: string | undefined): string | null {
  const limpo = valor?.trim() ?? "";
  return limpo ? limpo : null;
}

function paraPedidoRomaneio(pedido: PedidoLoja): PedidoRomaneio {
  const cliente = obterLojaDemo().clientes.find((item) => item.id === pedido.clienteId);
  return {
    id: pedido.id,
    numero: pedido.numero,
    clienteId: pedido.clienteId,
    clienteNome: cliente?.nome ?? "Cliente",
    status: pedido.status,
    volumesPreparados: pedido.volumesPreparados,
    itens: pedido.itens.map((item) => ({
      produtoId: item.produtoId,
      referencia: item.referencia,
      nomeComercial: item.nomeComercial,
      unidade: item.unidade,
      quantidade: item.quantidade,
      quantidadeSeparada: item.quantidadeSeparada,
    })),
  };
}

function pedidoJaEmCarga(pedidoId: string): boolean {
  return obterLojaDemo().romaneios.some((romaneio) =>
    romaneio.pedidoIds.includes(pedidoId),
  );
}

function montarRomaneio(romaneio: RomaneioLoja): Romaneio {
  const pedidos = romaneio.pedidoIds
    .map((id) => obterPedidoLoja(id))
    .filter((pedido): pedido is PedidoLoja => Boolean(pedido))
    .map(paraPedidoRomaneio)
    .sort((a, b) => a.numero.localeCompare(b.numero));

  return {
    id: romaneio.id,
    numero: romaneio.numero,
    nomeCarga: romaneio.nomeCarga,
    motorista: romaneio.motorista,
    placa: romaneio.placa,
    dataPrevista: romaneio.dataPrevista,
    dataExpedicao: romaneio.dataExpedicao,
    observacao: romaneio.observacao,
    status: romaneio.status,
    criadoEm: romaneio.criadoEm,
    totalVolumes: somarVolumes(pedidos),
    quantidadePedidos: pedidos.length,
    pedidos,
    resumoProdutos: montarResumoProdutos(pedidos),
  };
}

function exigirRomaneio(romaneioId: string): RomaneioLoja {
  const romaneio = obterLojaDemo().romaneios.find((item) => item.id === romaneioId);
  if (!romaneio) {
    throw new Error("Romaneio não encontrado.");
  }
  return romaneio;
}

export function listarPedidosProntosEmbarqueDemo(autor: AutorRomaneio): PedidoRomaneio[] {
  exigirConsulta(autor.papel);
  return obterLojaDemo()
    .pedidos.filter(
      (pedido) => pedidoProntoParaEmbarque(pedido) && !pedidoJaEmCarga(pedido.id),
    )
    .slice()
    .sort((a, b) => a.numero.localeCompare(b.numero))
    .map(paraPedidoRomaneio);
}

export function listarRomaneiosDemo(autor: AutorRomaneio): Romaneio[] {
  exigirConsulta(autor.papel);
  return obterLojaDemo()
    .romaneios.slice()
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))
    .map(montarRomaneio);
}

export function obterRomaneioDemo(autor: AutorRomaneio, romaneioId: string): Romaneio {
  exigirConsulta(autor.papel);
  return montarRomaneio(exigirRomaneio(romaneioId));
}

export function criarRomaneioDemo(
  autor: AutorRomaneio,
  dados: CriacaoRomaneio,
): Romaneio {
  exigirOperacao(autor.papel);
  const nomeCarga = dados.nomeCarga.trim();
  if (!nomeCarga) {
    throw new Error("Informe o nome da carga ou da transportadora.");
  }
  if (dados.pedidoIds.length < 1) {
    throw new Error("Selecione pelo menos um pedido para a carga.");
  }

  const vistos = new Set<string>();
  for (const pedidoId of dados.pedidoIds) {
    if (vistos.has(pedidoId)) {
      throw new Error("Pedido repetido na carga.");
    }
    vistos.add(pedidoId);
    const pedido = obterPedidoLoja(pedidoId);
    if (!pedido) {
      throw new Error("Pedido não encontrado.");
    }
    if (pedido.status !== "em_producao_separacao") {
      throw new Error("Só entra no romaneio o pedido em produção e separação.");
    }
    if (pedido.volumesPreparados == null) {
      throw new Error("O pedido precisa ter volumes preparados antes de entrar na carga.");
    }
    if (pedidoJaEmCarga(pedidoId)) {
      throw new Error("Este pedido já está em outra carga.");
    }
  }

  const loja = obterLojaDemo();
  const romaneio: RomaneioLoja = {
    id: crypto.randomUUID(),
    numero: `ROM-${String(loja.sequenciaRomaneio).padStart(4, "0")}`,
    nomeCarga,
    motorista: textoOpcional(dados.motorista),
    placa: textoOpcional(dados.placa),
    dataPrevista: textoOpcional(dados.dataPrevista),
    dataExpedicao: null,
    observacao: textoOpcional(dados.observacao),
    status: "montando",
    criadoEm: new Date().toISOString(),
    pedidoIds: [...dados.pedidoIds],
  };
  loja.sequenciaRomaneio += 1;
  loja.romaneios.unshift(romaneio);
  persistirLojaDemo();
  return montarRomaneio(romaneio);
}

export function atualizarRomaneioDemo(
  autor: AutorRomaneio,
  romaneioId: string,
  dados: DadosCarga,
): Romaneio {
  exigirOperacao(autor.papel);
  const romaneio = exigirRomaneio(romaneioId);
  if (romaneio.status !== "montando") {
    throw new Error("Só é possível editar um romaneio ainda em montagem.");
  }
  const nomeCarga = dados.nomeCarga.trim();
  if (!nomeCarga) {
    throw new Error("Informe o nome da carga ou da transportadora.");
  }
  romaneio.nomeCarga = nomeCarga;
  romaneio.motorista = textoOpcional(dados.motorista);
  romaneio.placa = textoOpcional(dados.placa);
  romaneio.dataPrevista = textoOpcional(dados.dataPrevista);
  romaneio.observacao = textoOpcional(dados.observacao);
  persistirLojaDemo();
  return montarRomaneio(romaneio);
}

export function expedirRomaneioDemo(
  autor: AutorRomaneio,
  romaneioId: string,
): Romaneio {
  exigirOperacao(autor.papel);
  const romaneio = exigirRomaneio(romaneioId);
  if (romaneio.status !== "montando") {
    throw new Error("Esta carga já foi expedida.");
  }
  if (romaneio.pedidoIds.length < 1) {
    throw new Error("A carga precisa ter pelo menos um pedido.");
  }

  for (const pedidoId of romaneio.pedidoIds) {
    const pedido = obterPedidoLoja(pedidoId);
    if (!pedido) {
      throw new Error("Pedido não encontrado.");
    }
    if (!transicaoPermitida(pedido.status, "expedido_transporte", autor.papel)) {
      throw new Error("Todos os pedidos da carga precisam estar em produção e separação.");
    }
  }

  const agora = new Date().toISOString();
  romaneio.status = "expedido";
  romaneio.dataExpedicao = agora;

  for (const pedidoId of romaneio.pedidoIds) {
    const pedido = obterPedidoLoja(pedidoId)!;
    const deStatus = pedido.status;
    pedido.status = "expedido_transporte";
    pedido.eventos.push(
      novoEvento({
        tipo: "expedicao_transporte",
        deStatus,
        paraStatus: "expedido_transporte",
        autorNome: autor.nome,
        autorPapel: autor.papel,
        visivelCliente: true,
      }),
    );
  }

  persistirLojaDemo();
  return montarRomaneio(romaneio);
}
