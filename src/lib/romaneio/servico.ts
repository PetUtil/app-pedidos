import { modoDemoAtivo } from "@/lib/ambiente";
import {
  atualizarRomaneioDemo,
  criarRomaneioDemo,
  expedirRomaneioDemo,
  listarPedidosProntosEmbarqueDemo,
  listarRomaneiosDemo,
  obterRomaneioDemo,
} from "@/lib/demo/romaneio";
import {
  exigirPermissao,
  podeOperarRomaneios,
  podeVerRomaneios,
} from "@/lib/painel/permissoes";
import type { SessaoPainel } from "@/lib/painel/tipos";
import type {
  CriacaoRomaneio,
  DadosCarga,
  PedidoRomaneio,
  Romaneio,
} from "@/lib/romaneio/tipos";
import { criarClienteServidor } from "@/lib/supabase/servidor";

function autor(sessao: SessaoPainel) {
  return { id: sessao.perfilId, nome: sessao.nome, papel: sessao.papel };
}

function usarDemo(sessao: SessaoPainel) {
  return sessao.modo === "demo" || modoDemoAtivo();
}

async function chamarFuncao(nome: string, args?: Record<string, unknown>) {
  const supabase = await criarClienteServidor();
  const { data, error } = args
    ? await supabase.rpc(nome, args)
    : await supabase.rpc(nome);
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function listarPedidosProntosEmbarque(
  sessao: SessaoPainel,
): Promise<PedidoRomaneio[]> {
  if (usarDemo(sessao)) {
    return listarPedidosProntosEmbarqueDemo(autor(sessao));
  }
  exigirPermissao(
    podeVerRomaneios(sessao.papel),
    "Sem permissão para consultar os romaneios.",
  );
  return ((await chamarFuncao("listar_pedidos_prontos_embarque")) ?? []) as PedidoRomaneio[];
}

export async function listarRomaneios(sessao: SessaoPainel): Promise<Romaneio[]> {
  if (usarDemo(sessao)) {
    return listarRomaneiosDemo(autor(sessao));
  }
  exigirPermissao(
    podeVerRomaneios(sessao.papel),
    "Sem permissão para consultar os romaneios.",
  );
  return ((await chamarFuncao("listar_romaneios")) ?? []) as Romaneio[];
}

export async function obterRomaneio(
  sessao: SessaoPainel,
  romaneioId: string,
): Promise<Romaneio> {
  if (usarDemo(sessao)) {
    return obterRomaneioDemo(autor(sessao), romaneioId);
  }
  exigirPermissao(
    podeVerRomaneios(sessao.papel),
    "Sem permissão para consultar os romaneios.",
  );
  return (await chamarFuncao("obter_romaneio", {
    p_romaneio_id: romaneioId,
  })) as Romaneio;
}

export async function criarRomaneio(
  sessao: SessaoPainel,
  dados: CriacaoRomaneio,
): Promise<Romaneio> {
  if (usarDemo(sessao)) {
    return criarRomaneioDemo(autor(sessao), dados);
  }
  exigirPermissao(
    podeOperarRomaneios(sessao.papel),
    "Sem permissão para montar ou expedir romaneio.",
  );
  return (await chamarFuncao("criar_romaneio", {
    p_nome_carga: dados.nomeCarga,
    p_motorista: dados.motorista ?? "",
    p_placa: dados.placa ?? "",
    p_data_prevista: dados.dataPrevista || null,
    p_observacao: dados.observacao ?? "",
    p_pedido_ids: dados.pedidoIds,
  })) as Romaneio;
}

export async function atualizarRomaneio(
  sessao: SessaoPainel,
  romaneioId: string,
  dados: DadosCarga,
): Promise<Romaneio> {
  if (usarDemo(sessao)) {
    return atualizarRomaneioDemo(autor(sessao), romaneioId, dados);
  }
  exigirPermissao(
    podeOperarRomaneios(sessao.papel),
    "Sem permissão para montar ou expedir romaneio.",
  );
  return (await chamarFuncao("atualizar_romaneio", {
    p_romaneio_id: romaneioId,
    p_nome_carga: dados.nomeCarga,
    p_motorista: dados.motorista ?? "",
    p_placa: dados.placa ?? "",
    p_data_prevista: dados.dataPrevista || null,
    p_observacao: dados.observacao ?? "",
  })) as Romaneio;
}

export async function expedirRomaneio(
  sessao: SessaoPainel,
  romaneioId: string,
): Promise<Romaneio> {
  if (usarDemo(sessao)) {
    return expedirRomaneioDemo(autor(sessao), romaneioId);
  }
  exigirPermissao(
    podeOperarRomaneios(sessao.papel),
    "Sem permissão para montar ou expedir romaneio.",
  );
  return (await chamarFuncao("expedir_romaneio", {
    p_romaneio_id: romaneioId,
  })) as Romaneio;
}
