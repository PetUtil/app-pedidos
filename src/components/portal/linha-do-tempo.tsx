import { formatarDataHora } from "@/components/portal/formato";
import type { EtapaCliente } from "@/lib/portal/tipos";

export function LinhaDoTempoCliente({ etapas }: { etapas: EtapaCliente[] }) {
  const indiceAtual = Math.max(
    0,
    etapas.findIndex((etapa) => etapa.estado === "atual"),
  );
  const progresso = ((indiceAtual + 1) / Math.max(etapas.length, 1)) * 100;

  return (
    <div>
      <div className="h-2 overflow-hidden rounded-full bg-stone-200" aria-hidden>
        <div className="h-full rounded-full bg-teal-800" style={{ width: `${progresso}%` }} />
      </div>
      <ol className="mt-3">
        {etapas.map((etapa, indice) => {
          const atual = etapa.estado === "atual";
          const feita = etapa.estado === "concluida";
          const atencao = atual && (etapa.rotulo === "Recusado" || etapa.rotulo === "Ajuste solicitado");
          const ultima = indice === etapas.length - 1;
          return (
            <li key={etapa.id} className="flex gap-3" aria-current={atual ? "step" : undefined}>
              <div className="flex flex-col items-center">
                <span
                  className={`mt-1 h-3 w-3 shrink-0 rounded-full ${
                    atencao
                      ? "bg-rose-700 ring-4 ring-rose-100"
                      : atual
                        ? "bg-teal-800 ring-4 ring-teal-100"
                        : feita
                          ? "bg-teal-800"
                          : "bg-stone-300"
                  }`}
                />
                {ultima ? null : (
                  <span className={`my-1 w-0.5 flex-1 ${feita ? "bg-teal-800" : "bg-stone-200"}`} />
                )}
              </div>
              <div className="min-w-0 pb-3">
                <p
                  className={`text-sm leading-5 ${
                    atual ? "font-semibold text-stone-950" : "text-stone-600"
                  }`}
                >
                  {etapa.rotulo}
                </p>
                {etapa.em ? (
                  <p className="text-xs text-stone-500">{formatarDataHora(etapa.em)}</p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
