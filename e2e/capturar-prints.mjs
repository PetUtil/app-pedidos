import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const DESTINO = "/opt/cursor/artifacts";

mkdirSync(DESTINO, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
});

async function esconderIndicador() {
  await page.addStyleTag({
    content: "nextjs-portal{display:none!important}",
  });
}

async function entrar(cliente) {
  await page.goto(`${BASE}/portal/entrar`);
  await esconderIndicador();
  await page.getByRole("button", { name: `Entrar como Cliente Fictício ${cliente}` }).click();
  await page.getByRole("heading", { name: "Catálogo" }).waitFor();
}

await entrar("Alfa");
await page.getByPlaceholder("Buscar por nome ou referência").fill("324");
await page.waitForFunction(() => document.querySelectorAll("main li").length === 1);
await page.getByText("Ref. 324").waitFor();
await page.getByText("R$ 169,90").waitFor();
await page.getByText("Preço negociado").first().waitFor();
await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/portal-catalogo-alfa.png`,
  fullPage: true,
});

await page.getByRole("button", { name: "Adicionar" }).first().click();
await page.getByText("Portão Expansivo - Medio entrou no carrinho.").waitFor();
await page.getByPlaceholder("Buscar por nome ou referência").fill("342");
await page.waitForFunction(() => document.querySelectorAll("main li").length === 1);
await page.getByText("Ref. 342").waitFor();
await page.getByText("R$ 42,50").waitFor();
await page.getByRole("button", { name: "Adicionar" }).first().click();
await page.getByText("Varal Mini entrou no carrinho.").waitFor();
await page.getByRole("link", { name: "Carrinho" }).click();
await page.getByText("Total do pedido:").waitFor();
await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/portal-carrinho-total.png`,
  fullPage: true,
});

await page.getByRole("button", { name: "Enviar pedido" }).click();
await page.getByText("sujeito à confirmação da Pet Util").waitFor();
await page.getByRole("link", { name: "Ver meus pedidos" }).click();
await page.getByRole("button", { name: "Repetir pedido" }).first().waitFor();
await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/portal-pedido-confirmado.png`,
  fullPage: true,
});

const numeroAlfa = await page.locator("li p.font-semibold").first().textContent();

await page.getByRole("button", { name: "Ver como Beta" }).click();
await page.getByRole("heading", { name: "Catálogo" }).waitFor();
await page.getByPlaceholder("Buscar por nome ou referência").fill("324");
await page.waitForFunction(() => document.querySelectorAll("main li").length === 1);
await page.getByText("Ref. 324").waitFor();
await page.getByText("R$ 179,90").waitFor();
await page.getByText("Cliente Fictício Beta ME").waitFor();
await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/portal-catalogo-beta.png`,
  fullPage: true,
});

await page.getByRole("link", { name: "Meus pedidos" }).click();
await page.getByRole("heading", { name: "Meus pedidos" }).waitFor();
if (numeroAlfa) {
  const vazou = await page.getByText(numeroAlfa).count();
  if (vazou > 0) {
    throw new Error(`Isolamento falhou: Beta viu o pedido ${numeroAlfa} do Alfa.`);
  }
}

await browser.close();
console.log("prints salvos", { numeroAlfa });
