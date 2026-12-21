import { Suspense } from "react";
import { CascaPainel } from "@/components/painel/casca";

export default function LayoutPainel({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<p className="p-6">Carregando painel...</p>}>
      <CascaPainel>{children}</CascaPainel>
    </Suspense>
  );
}
