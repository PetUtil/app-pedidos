"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { formatarMoedaPainel } from "@/components/painel/formato";

type Preco = {
  produtoId: string;
  referencia: string;
  nomeComercial: string;
  precoBalcao: number;
  precoNegociado: number | null;
};

type Convite = {
  token: string;
  link: string;
  email: string;
  expiraEm: string;
  usadoEm: string | null;
};

export default function PaginaPrecosCliente({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [precos, setPrecos] = useState<Preco[]>([]);
  const [convites, setConvites] = useState<Convite[]>([]);
  const [busca, setBusca] = useState("324");
  const [email, setEmail] = useState("");
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const [rascunhos, setRascunhos] = useState<Record<string, string>>({});
  const [limite, setLimite] = useState("");
  const [condicao, setCondicao] = useState("");
  const [situacao, setSituacao] = useState("regular");
  const [podeFinanceiro, setPodeFinanceiro] = useState(false);

  async function carregar() {
    const [precosRes, convitesRes] = await Promise.all([
      fetch(`/api/painel/clientes/${id}/precos`),
      fetch(`/api/painel/clientes/${id}/convites`),
    ]);
    const dadosPrecos = (await precosRes.json()) as { precos?: Preco[]; mensagem?: string };
    const dadosConvites = (await convitesRes.json()) as { convites?: Convite[] };
    if (!precosRes.ok) {
      setErro(dadosPrecos.mensagem ?? "Não foi possível carregar os preços.");
      return;
    }
    setPrecos(dadosPrecos.precos ?? []);
    setConvites(dadosConvites.convites ?? []);
  }

  useEffect(() => {
    Promise.all([
      fetch(`/api/painel/clientes/${id}/precos`),
      fetch(`/api/painel/clientes/${id}/convites`),
      fetch("/api/painel/sessao"),
    ])
      .then(async ([precosRes, convitesRes, sessaoRes]) => {
        const dadosPrecos = (await precosRes.json()) as { precos?: Preco[]; mensagem?: string };
        const dadosConvites = (await convitesRes.json()) as { convites?: Convite[] };
        const sessao = (await sessaoRes.json()) as { sessao?: { papel: string } };
        if (!precosRes.ok) {
          setErro(dadosPrecos.mensagem ?? "Não foi possível carregar os preços.");
          return;
        }
        setPrecos(dadosPrecos.precos ?? []);
        setConvites(dadosConvites.convites ?? []);
        const papel = sessao.sessao?.papel;
        if (papel === "dono" || papel === "financeiro") {
          setPodeFinanceiro(true);
          const finRes = await fetch(`/api/painel/clientes/${id}/financeiro`);
          if (finRes.ok) {
            const fin = (await finRes.json()) as {
              resumo?: {
                limiteCredito: number | null;
                condicaoPagamentoPadrao: string | null;
                situacaoFinanceira: string;
              };
            };
            setLimite(
              fin.resumo?.limiteCredito == null ? "" : String(fin.resumo.limiteCredito),
            );
            setCondicao(fin.resumo?.condicaoPagamentoPadrao ?? "");
            setSituacao(fin.resumo?.situacaoFinanceira ?? "regular");
          }
        }
      })
      .catch(() => setErro("Não foi possível carregar os preços."));
  }, [id]);

  async function salvar(produtoId: string) {
    const bruto = rascunhos[produtoId];
    const valor = bruto === "" || bruto == null ? null : Number(bruto.replace(",", "."));
    const res = await fetch(`/api/painel/clientes/${id}/precos`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ produtoId, precoNegociado: valor }),
    });
    const dados = (await res.json()) as { mensagem?: string };
    if (!res.ok) {
      setAviso(dados.mensagem ?? "Não foi possível salvar o preço.");
      return;
    }
    setAviso("Preço negociado atualizado.");
    await carregar();
  }

  async function gerarConvite() {
    const res = await fetch(`/api/painel/clientes/${id}/convites`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    });
    const dados = (await res.json()) as { convite?: Convite; mensagem?: string };
    if (!res.ok) {
      setAviso(dados.mensagem ?? "Não foi possível gerar o convite.");
      return;
    }
    setAviso("Convite gerado. Copie o link e envie por fora.");
    await carregar();
  }

  async function copiar(link: string) {
    await navigator.clipboard.writeText(link);
    setAviso("Link copiado.");
  }

  async function salvarFinanceiro() {
    const valor = limite.trim() === "" ? null : Number(limite.replace(",", "."));
    const res = await fetch(`/api/painel/clientes/${id}/financeiro`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        limiteCredito: valor,
        condicaoPagamentoPadrao: condicao.trim() || null,
        situacaoFinanceira: situacao,
      }),
    });
    const dados = (await res.json()) as { mensagem?: string };
    if (!res.ok) {
      setAviso(dados.mensagem ?? "Não foi possível salvar a condição financeira.");
      return;
    }
    setAviso("Condição financeira atualizada.");
  }

  const filtrados = precos.filter((item) => {
    if (!busca.trim()) return true;
    const alvo = `${item.referencia} ${item.nomeComercial}`.toLowerCase();
    return alvo.includes(busca.trim().toLowerCase());
  });

  return (
    <main className="space-y-4">
      <p className="text-sm">
        <Link href="/painel/clientes" className="underline">
          Voltar aos clientes
        </Link>
      </p>
      <h1 className="text-2xl font-semibold">Preços negociados e convites</h1>
      {erro ? <p className="text-sm text-red-700">{erro}</p> : null}
      {aviso ? <p className="text-sm text-teal-900">{aviso}</p> : null}

      {podeFinanceiro ? (
        <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
          <h2 className="font-semibold">Condição financeira interna</h2>
          <p className="text-sm text-stone-600">
            Limite, condição padrão e situação. O cliente e a produção não veem estes campos.
          </p>
          <label className="block text-sm">
            Limite de crédito (R$)
            <input
              className="campo mt-1"
              value={limite}
              onChange={(e) => setLimite(e.target.value)}
            />
          </label>
          <label className="block text-sm">
            Condição de pagamento padrão
            <input
              className="campo mt-1"
              value={condicao}
              onChange={(e) => setCondicao(e.target.value)}
              placeholder="30 dias ou 30/60 dias"
            />
          </label>
          <label className="block text-sm">
            Situação financeira
            <select
              className="campo mt-1"
              value={situacao}
              onChange={(e) => setSituacao(e.target.value)}
            >
              <option value="regular">Regular</option>
              <option value="atencao">Atenção</option>
              <option value="bloqueado">Bloqueado</option>
            </select>
          </label>
          <button type="button" className="botao-principal" onClick={salvarFinanceiro}>
            Salvar condição financeira
          </button>
        </section>
      ) : null}

      <section className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="font-semibold">Convite de uso único</h2>
        <p className="text-sm text-stone-600">
          O app não envia e-mail. Copie o link `/portal/convite/[token]` e envie por fora.
        </p>
        <input
          className="campo"
          placeholder="E-mail fictício do contato"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button type="button" className="botao-principal" onClick={gerarConvite}>
          Gerar link de convite
        </button>
        <ul className="space-y-2 text-sm">
          {convites.map((convite) => (
            <li key={convite.token} className="rounded-xl bg-stone-50 p-3">
              <p className="break-all">{convite.link}</p>
              <p className="text-stone-500">
                {convite.email} · {convite.usadoEm ? "já usado" : "disponível"}
              </p>
              <button
                type="button"
                className="mt-1 font-semibold text-teal-900 underline"
                onClick={() => copiar(convite.link)}
              >
                Copiar link
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-3">
        <input
          className="campo"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Filtrar produto"
        />
        <div className="overflow-x-auto rounded-2xl bg-white shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-stone-100 text-stone-600">
              <tr>
                <th className="px-3 py-2">Ref.</th>
                <th className="px-3 py-2">Produto</th>
                <th className="px-3 py-2">Balcão</th>
                <th className="px-3 py-2">Negociado</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((item) => (
                <tr key={item.produtoId} className="border-t border-stone-100">
                  <td className="px-3 py-2 font-semibold">{item.referencia}</td>
                  <td className="px-3 py-2">{item.nomeComercial}</td>
                  <td className="px-3 py-2">{formatarMoedaPainel(item.precoBalcao)}</td>
                  <td className="px-3 py-2">
                    <input
                      className="campo-qtd w-28"
                      value={
                        rascunhos[item.produtoId] ??
                        (item.precoNegociado == null ? "" : String(item.precoNegociado))
                      }
                      onChange={(e) =>
                        setRascunhos({ ...rascunhos, [item.produtoId]: e.target.value })
                      }
                      placeholder="usar balcão"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      className="font-semibold text-teal-900 underline"
                      onClick={() => salvar(item.produtoId)}
                    >
                      Salvar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
