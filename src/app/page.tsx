import Link from "next/link";

export default function PaginaInicial() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center gap-8 px-6 py-16">
      <div className="space-y-3">
        <p className="text-sm font-medium uppercase tracking-wide text-zinc-500">
          Pet Util
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          Sistema de pedidos
        </h1>
        <p className="text-base leading-7 text-zinc-600">
          Escolha a área de acesso. O portal é para o cliente B2B. O painel é
          para a equipe interna.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <Link
          href="/portal"
          className="flex h-14 items-center justify-center rounded-xl bg-zinc-900 px-5 text-base font-medium text-white"
        >
          Entrar no portal do cliente
        </Link>
        <Link
          href="/painel"
          className="flex h-14 items-center justify-center rounded-xl border border-zinc-300 bg-white px-5 text-base font-medium text-zinc-900"
        >
          Entrar no painel interno
        </Link>
      </div>
    </main>
  );
}
