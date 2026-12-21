import { Suspense } from "react";
import { CascaPortal } from "@/components/portal/casca";

export default function LayoutPortal({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<p className="p-6">Carregando portal...</p>}>
      <CascaPortal>{children}</CascaPortal>
    </Suspense>
  );
}
