import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const DESTINO = "/opt/cursor/artifacts";

mkdirSync(DESTINO, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1280, height: 1100 },
  deviceScaleFactor: 1,
});

async function esconderIndicador() {
  await page.addStyleTag({
    content: "nextjs-portal{display:none!important}",
  });
}

async function entrarPortal(cliente) {
  await page.goto(`${BASE}/portal/entrar`);
  await esconderIndicador();
  await page.getByRole("button", { name: `Entrar como Cliente Fictício ${cliente}` }).click();
  await page.getByRole("heading", { name: "Catálogo" }).waitFor();
}

async function adicionarEEnviar(referencia, quantidade) {
  await page.getByPlaceholder("Buscar por nome ou referência").fill(referencia);
  const linha = page.locator("main li").filter({ hasText: `Ref. ${referencia}` }).first();
  await linha.waitFor();
  await linha.locator("input.campo-qtd").fill(quantidade);
  await linha.getByRole("button", { name: "Adicionar" }).click();
  await page.getByText("entrou no carrinho").waitFor();
  await page.getByRole("link", { name: "Carrinho" }).click();
  await page.getByRole("heading", { name: "Carrinho" }).waitFor();
  await page.getByRole("button", { name: "Enviar pedido" }).click();
  await page.getByRole("heading", { name: "Pedido enviado" }).waitFor();
}

async function aprovar(numero) {
  await page.goto(`${BASE}/painel`);
  await esconderIndicador();
  await page.getByRole("link", { name: numero }).click();
  await page.getByRole("heading", { name: /Conferência do pedido/ }).waitFor();
  await page.getByLabel("Prioridade de entrega").selectOption("normal");
  await page.getByRole("button", { name: "Aprovar pedido" }).click();
  await page.getByRole("main").getByText("Aprovado", { exact: true }).waitFor();
}

async function separar(numero, volumes) {
  await page.goto(`${BASE}/painel/producao`);
  await esconderIndicador();
  await page.locator(`[data-pedido='${numero}']`).getByRole("link", { name: "Abrir ordem" }).click();
  const expedir = page.getByRole("button", { name: "Expedir para produção" });
  if (await expedir.isVisible().catch(() => false)) {
    await expedir.click();
    await page.getByText("O cliente já vê o novo status no portal.").waitFor();
  }
  const iniciar = page.getByRole("button", { name: "Iniciar produção e separação" });
  if (await iniciar.isVisible().catch(() => false)) {
    await iniciar.click();
    await page.getByRole("checkbox", { name: "Separado" }).first().waitFor();
  }
  const checks = page.getByRole("checkbox", { name: "Separado" });
  const total = await checks.count();
  for (let i = 0; i < total; i += 1) {
    await checks.nth(i).check();
  }
  await page.getByLabel("Volumes preparados").fill(String(volumes));
  await page.getByRole("button", { name: "Salvar checklist e volumes" }).click();
  await page.getByText("Os volumes ficam prontos para o romaneio.").waitFor();
}

await entrarPortal("Alfa");
await adicionarEEnviar("324", "2");

await page.getByRole("button", { name: "Ver como Beta" }).click();
await page.getByRole("heading", { name: "Catálogo" }).waitFor();
await adicionarEEnviar("342", "4");

await page.goto(`${BASE}/painel`);
await esconderIndicador();
await aprovar("PED-0001");
await aprovar("PED-0002");

await page.getByRole("button", { name: "Ver como produção (Carlos e Dú)" }).click();
await page.getByText("papel atual: producao").waitFor();
await separar("PED-0001", 3);
await separar("PED-0002", 2);

await page.goto(`${BASE}/painel/romaneios`);
await esconderIndicador();
await page.getByRole("heading", { name: "Romaneios e cargas" }).waitFor();
await page.getByText("PED-0001").waitFor();
await page.getByText("PED-0002").waitFor();
await page.getByText("Cliente Fictício Alfa Ltda").waitFor();
await page.getByText("3 volumes").waitFor();
await page.locator("[data-pedido='PED-0001']").getByRole("checkbox").check();
await page.locator("[data-pedido='PED-0002']").getByRole("checkbox").check();
await page.getByLabel("Nome da carga ou transportadora").fill("Carga fictícia Sul");
await page.getByLabel("Motorista (opcional)").fill("Motorista Teste");
await page.getByLabel("Placa (opcional)").fill("TST1A23");
await page.getByLabel("Observação da carga (opcional)").fill("conferir volumes na doca fictícia");
await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/painel-romaneios-lista.png`,
  fullPage: true,
});

await page.getByRole("button", { name: "Agrupar em nova carga" }).click();
await page.getByRole("heading", { name: /ROM-0001/ }).waitFor();
await page.getByText("Total de volumes da carga: 5").waitFor();
await page.getByRole("button", { name: "Imprimir romaneio" }).waitFor();
await page.getByRole("button", { name: "Expedir carga para transporte" }).waitFor();
await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/painel-romaneio-detalhe.png`,
  fullPage: true,
});

await page.getByRole("button", { name: "Expedir carga para transporte" }).click();
await page.getByText("Carga expedida.").waitFor();

await entrarPortal("Alfa");
await page.getByRole("link", { name: "Meus pedidos" }).click();
await page.getByRole("heading", { name: "Meus pedidos" }).waitFor();
await page.getByText("PED-0001").waitFor();
await page.getByText("Expedido para transporte").first().waitFor();

const textoCliente = await page
  .locator("main")
  .filter({ has: page.getByRole("heading", { name: "Meus pedidos" }) })
  .innerText();
const proibidos = [
  "Carga fictícia Sul",
  "Motorista Teste",
  "TST1A23",
  "ROM-0001",
  "Cliente Fictício Beta",
  "PED-0002",
  "volumes",
  "doca fictícia",
  "transportadora",
];
for (const termo of proibidos) {
  if (textoCliente.toLowerCase().includes(termo.toLowerCase())) {
    throw new Error(`O portal expôs dado interno ou de outro cliente: ${termo}`);
  }
}
if (!textoCliente.includes("Expedido para transporte")) {
  throw new Error("A linha do tempo não mostrou a etapa de transporte.");
}

await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/portal-expedido-transporte.png`,
  fullPage: true,
});

await browser.close();
console.log("prints do romaneio ok");
