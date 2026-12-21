export async function GET() {
  return Response.json({
    ok: true,
    servico: "app-pedidos",
  });
}
