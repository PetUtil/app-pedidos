"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { formatarDataHoraPainel } from "@/components/painel/formato";

type Item = {
  produtoId: string;
  referencia: string;
  nomeComercial: string;
  unidade: string;
  quantidade: number;
  quantidadeSeparada: number | null;
};

type PedidoPronto = {
  id: string;
  numero: string;
  clienteNome: string;
  volumesPreparados: number | null;
  itens: Item[];
};

type RomaneioLista = {
  id: string;
  numero: string;
  nomeCarga: string;
  status: string;
  totalVolumes: number;
  quantidadePedidos: number;
  criadoEm: string;
  dataExpedicao: string | null;
};

const TEXTO_STATUS: Record<string, string> = {
  montando: "Montando",
  expedido: "Expedido",
};

export default function PaginaRomaneios() {
  const router = useRouter();
  const [pedidos, setPedidos] = useState<PedidoPronto[]>([]);
  const [romaneios, setRomaneios] = useState<RomaneioLista[]>([]);
  const [podeOperar, setPodeOperar] = useState(false);
  const [selecionados, setSelecionados] = useState<string[]>([]);
  const [nomeCarga, setNomeCarga] = useState("");
  const [motorista, setMotorista] = useState("");
  const [placa, setPlaca] = useState("");
  const [dataPrevista, setDataPrevista] = useState("");
  const [observacao, setObservacao] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    fetch("/api/painel/romaneios")
      .then(async (res) => {
        const dados = (await res.json()) as {
          pedidosProntos?: PedidoPronto[];
          romaneios?: RomaneioLista[];
          podeOperar?: boolean;
          mensagem?: string;
        };
        if (!res.ok) {
          setErro(dados.mensagem ?? "Não foi possível carregar os romaneios.");
          return;
        }
        setErro("");
        setPedidos(dados.pedidosProntos ?? []);
        setRomaneios(dados.romaneios ?? []);
        setPodeOperar(Boolean(dados.podeOperar));
      })
      .catch(() => setErro("Não foi possível carregar os romaneios."));
  }, []);

  const volumesSelecionados = useMemo(
    () =>
      pedidos
        .filter((pedido) => selecionados.includes(pedido.id))
        .reduce((total, pedido) => total + (pedido.volumesPreparados ?? 0), 0),
    [pedidos, selecionados],
  );

  function alternar(pedidoId: string) {
    setSelecionados((atual) =>
      atual.includes(pedidoId)
        ? atual.filter((id) => id !== pedidoId)
        : [...atual, pedidoId],
    );
  }

  async function criarCarga() {
    setAviso("");
    setOcupado(true);
    const res = await fetch("/api/painel/romaneios", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        nomeCarga,
        motorista,
        placa,
        dataPrevista,
        observacao,
        pedidoIds: selecionados,
      }),
    });
    const dados = (await res.json()) as { romaneio?: { id: string }; mensagem?: string };
    setOcupado(false);
    if (!res.ok || !dados.romaneio) {
      setAviso(dados.mensagem ?? "Não foi possível montar a carga.");
      return;
    }
    router.push(`/painel/romaneios/${dados.romaneio.id}`);
  }

  return (
    <main className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Romaneios e cargas</h1>
        <p className="text-sm text-stone-600">
          Agrupe pedidos já separados, confira volumes e expedir a carga para o transporte.
        </p>
      </div>

      {erro ? <p className="text-sm text-red-700">{erro}</p> : null}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Pedidos prontos para embarque</h2>
        {pedidos.length === 0 && !erro ? (
          <p className="rounded-2xl bg-white p-4 text-sm text-stone-600 shadow-sm">
            Nenhum pedido separado com volumes. Conclua o checklist na produção para liberar o embarque.
          </p>
        ) : null}
        <ul className="space-y-3">
          {pedidos.map((pedido) => (
            <li
              key={pedido.id}
              data-pedido={pedido.numero}
              className="rounded-2xl bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  {podeOperar ? (
                    <label className="flex items-center gap-2 text-sm font-semibold">
                      <input
                        type="checkbox"
                        checked={selecionados.includes(pedido.id)}
                        onChange={() => alternar(pedido.id)}
                      />
                      {pedido.numero}
                    </label>
                  ) : (
                    <p className="font-semibold">{pedido.numero}</p>
                  )}
                  <p className="text-sm text-stone-700">{pedido.clienteNome}</p>
                </div>
                <p className="text-sm font-semibold text-teal-900">
                  {pedido.volumesPreparados ?? 0} volumes
                </p>
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-stone-500">
                    <tr>
                      <th className="py-1 pr-3">Código</th>
                      <th className="py-1 pr-3">Produto</th>
                      <th className="py-1 pr-3">Qtd. separada</th>
                      <th className="py-1">Un.</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pedido.itens.map((item) => (
                      <tr key={item.produtoId} className="border-t border-stone-100">
                        <td className="py-2 pr-3 font-semibold">{item.referencia}</td>
                        <td className="py-2 pr-3">{item.nomeComercial}</td>
                        <td className="py-2 pr-3">{item.quantidadeSeparada ?? 0}</td>
                        <td className="py-2">{item.unidade}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {podeOperar ? (
        <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="text-lg font-semibold">Montar nova carga</h2>
          <p className="text-sm text-stone-600">
            {selecionados.length} pedido(s) selecionado(s) · {volumesSelecionados} volumes
          </p>
          <label className="block text-sm font-medium">
            Nome da carga ou transportadora
            <input
              className="campo mt-1"
              value={nomeCarga}
              onChange={(evento) => setNomeCarga(evento.target.value)}
              placeholder="Ex.: Carga fictícia Sul"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium">
              Motorista (opcional)
              <input
                className="campo mt-1"
                value={motorista}
                onChange={(evento) => setMotorista(evento.target.value)}
                placeholder="Ex.: Motorista Teste"
              />
            </label>
            <label className="block text-sm font-medium">
              Placa (opcional)
              <input
                className="campo mt-1"
                value={placa}
                onChange={(evento) => setPlaca(evento.target.value)}
                placeholder="Ex.: TST1A23"
              />
            </label>
          </div>
          <label className="block text-sm font-medium">
            Data prevista (opcional)
            <input
              className="campo mt-1 max-w-xs"
              type="date"
              value={dataPrevista}
              onChange={(evento) => setDataPrevista(evento.target.value)}
            />
          </label>
          <label className="block text-sm font-medium">
            Observação da carga (opcional)
            <textarea
              className="campo mt-1 min-h-20"
              value={observacao}
              onChange={(evento) => setObservacao(evento.target.value)}
              placeholder="Ex.: conferir volumes na doca fictícia"
            />
          </label>
          {aviso ? <p className="text-sm text-red-700">{aviso}</p> : null}
          <button
            type="button"
            className="botao-principal"
            disabled={ocupado}
            onClick={criarCarga}
          >
            Agrupar em nova carga
          </button>
        </section>
      ) : (
        <p className="rounded-2xl bg-stone-100 p-4 text-sm text-stone-700">
          O financeiro consulta e imprime o romaneio. A montagem e a expedição ficam com a produção e o dono.
        </p>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Cargas montadas</h2>
        {romaneios.length === 0 ? (
          <p className="rounded-2xl bg-white p-4 text-sm text-stone-600 shadow-sm">
            Nenhuma carga montada ainda.
          </p>
        ) : null}
        <ul className="space-y-3">
          {romaneios.map((romaneio) => (
            <li key={romaneio.id} className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                    {romaneio.numero}
                  </p>
                  <h3 className="text-lg font-semibold">{romaneio.nomeCarga}</h3>
                  <p className="text-sm text-stone-600">
                    {romaneio.quantidadePedidos} pedido(s) · {romaneio.totalVolumes} volumes
                  </p>
                  <p className="text-xs text-stone-500">
                    Montado em {formatarDataHoraPainel(romaneio.criadoEm)}
                    {romaneio.dataExpedicao
                      ? ` · expedido em ${formatarDataHoraPainel(romaneio.dataExpedicao)}`
                      : ""}
                  </p>
                </div>
                <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-700">
                  {TEXTO_STATUS[romaneio.status] ?? romaneio.status}
                </span>
              </div>
              <Link
                href={`/painel/romaneios/${romaneio.id}`}
                className="botao-secundario mt-3 w-full sm:w-auto"
              >
                Abrir romaneio
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
