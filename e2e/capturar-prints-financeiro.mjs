import { chromium } from "@playwright/test";
import { mkdirSync, rmSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const DESTINO = "/opt/cursor/artifacts";

mkdirSync(DESTINO, { recursive: true });
rmSync(".data/demo-loja.json", { force: true });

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

await page.goto(`${BASE}/painel/financeiro`);
await esconderIndicador();
await page.getByRole("heading", { name: "Painel financeiro" }).waitFor();
await page.getByText("Faturamento aprovado").first().waitFor();
await page.getByRole("heading", { name: "Ranking de clientes" }).waitFor();
await page.getByLabel("Período").waitFor();
await page.getByLabel("Cliente").waitFor();
await page.getByLabel("Status do título").waitFor();
await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/painel-financeiro-resumo.png`,
  fullPage: false,
});

await page.getByRole("heading", { name: "Fila de liberação financeira" }).evaluate((el) => {
  el.scrollIntoView({ block: "start" });
});
await page.getByRole("button", { name: "Liberar para produção" }).first().waitFor();
await page.getByText("Limite:").first().waitFor();
await page.getByText("Títulos vencidos:").first().waitFor();
await page.locator("[data-liberacao]").getByText("Cliente Fictício Alfa Ltda").waitFor();
await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/painel-financeiro-liberacao.png`,
  fullPage: false,
});

await page.getByRole("heading", { name: "Gerar parcelas de pedidos aprovados" }).evaluate((el) => {
  el.scrollIntoView({ block: "start" });
});
await page.getByRole("button", { name: "Gerar parcelas" }).first().waitFor();
await page.getByRole("heading", { name: "Contas a receber" }).waitFor();
await page.getByRole("link", { name: "Exportar CSV financeiro" }).nth(1).waitFor();
await page.locator("table").last().getByText("Vencido").first().waitFor();
await page.locator("table").last().getByText("Pago").first().waitFor();
await page.locator("table").last().getByText("Em aberto").first().waitFor();
await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/painel-financeiro-receber.png`,
  fullPage: false,
});

await page.getByRole("button", { name: "Ver como produção (Carlos e Dú)" }).click();
await page.getByText("papel atual: producao").waitFor();
await page.goto(`${BASE}/painel/financeiro`);
await esconderIndicador();
await page.getByText("Sem permissão para ver o painel financeiro.").waitFor();

await browser.close();
console.log("prints do financeiro ok");
