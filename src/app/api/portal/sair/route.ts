import { limparSessaoPortal } from "@/lib/portal/sessao";

export async function POST() {
  await limparSessaoPortal();
  return Response.json({ ok: true });
}
