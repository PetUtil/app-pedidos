import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const DESTINO = "/opt/cursor/artifacts";
mkdirSync(DESTINO, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1280, height: 900 },
  deviceScaleFactor: 1,
});

async function esconderIndicador() {
  await page.addStyleTag({
    content: "nextjs-portal{display:none!important}",
  });
}

await page.goto(`${BASE}/painel`);
await page.getByRole("button", { name: "Ver como financeiro (Remerson)" }).click();
await page.getByText("papel atual: financeiro").waitFor();
await page.getByRole("link", { name: "PED-0001" }).click();
await page.getByRole("link", { name: "Abrir ficha para o ERP" }).click();
await page.getByRole("heading", { name: /Pedido PED-0001/ }).waitFor();
await page.getByText("papel atual: financeiro").waitFor();
await page.getByRole("button", { name: "Marcar lançado no ERP" }).waitFor();
await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/painel-ficha-erp.png`,
  fullPage: true,
});

await page.getByLabel("Número do pedido no ERP (opcional)").fill("ERP-TESTE-01");
await page.getByRole("button", { name: "Marcar lançado no ERP" }).click();
await page.getByText("Lançamento manual registrado.").waitFor();

await page.getByRole("button", { name: "Ver como dono (Karlen)" }).click();
await page.getByText("papel atual: dono").waitFor();
await page.goto(`${BASE}/painel/clientes`);
await page.getByRole("link", { name: "Preços negociados e convite" }).first().click();
await page.getByRole("heading", { name: "Preços negociados e convites" }).waitFor();
await page.getByPlaceholder("E-mail fictício do contato").fill("novo.contato.alfa@exemplo.teste");
await page.getByRole("button", { name: "Gerar link de convite" }).click();
await page.getByText("/portal/convite/").first().waitFor();
await page.getByText("324").first().waitFor();
await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/painel-precos-cliente.png`,
  fullPage: true,
});

await page.goto(`${BASE}/painel`);
await page.getByRole("button", { name: "Ver como dono (Karlen)" }).click();
await page.getByText("papel atual: dono").waitFor();
await page.getByRole("link", { name: "PED-0002" }).click();
await page.getByPlaceholder("Motivo e orientação obrigatórios").fill(
  "Confirme a quantidade do varal mini.",
);
await page.getByRole("button", { name: "Pedir ajuste" }).click();
await page.getByRole("main").getByText("Ajuste solicitado", { exact: true }).waitFor();

await page.goto(`${BASE}/portal/entrar`);
await page.getByRole("button", { name: "Entrar como Cliente Fictício Beta" }).click();
await page.getByRole("link", { name: "Meus pedidos" }).click();
await page.getByText("Aguardando seu ajuste").waitFor();
await page.getByRole("link", { name: "Ver detalhe" }).first().click();
await page.getByText("Confirme a quantidade do varal mini.").waitFor();
await page.getByRole("button", { name: "Reenviar pedido ajustado" }).click();
await page.getByText("Pedido reenviado").waitFor();

await browser.close();
console.log("prints restantes e fluxo de ajuste ok");
