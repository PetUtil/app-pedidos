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

async function entrarPortal(cliente) {
  await page.goto(`${BASE}/portal/entrar`);
  await esconderIndicador();
  await page.getByRole("button", { name: `Entrar como Cliente Fictício ${cliente}` }).click();
  await page.getByRole("heading", { name: "Catálogo" }).waitFor();
}

async function adicionarEEnviar(referencia, quantidade = "2") {
  await page.getByPlaceholder("Buscar por nome ou referência").fill(referencia);
  const linha = page.locator("main li").filter({ hasText: `Ref. ${referencia}` }).first();
  await linha.waitFor();
  await linha.locator("input.campo-qtd").fill(quantidade);
  await linha.getByRole("button", { name: "Adicionar" }).click();
  await page.getByText("entrou no carrinho").waitFor();
  await page.getByRole("link", { name: "Carrinho" }).click();
  await page.getByRole("heading", { name: "Carrinho" }).waitFor();
  await page.getByRole("button", { name: "Enviar pedido" }).click();
  await page.getByText("sujeito à confirmação da Pet Util").waitFor();
}

await entrarPortal("Alfa");
await adicionarEEnviar("324", "2");
await page.getByRole("link", { name: "Ver meus pedidos" }).click();
await page.getByText("PED-").first().waitFor();

await page.getByRole("button", { name: "Ver como Beta" }).click();
await page.getByRole("heading", { name: "Catálogo" }).waitFor();
await adicionarEEnviar("342", "4");

await page.goto(`${BASE}/painel`);
await esconderIndicador();
await page.getByRole("heading", { name: "Fila de pedidos" }).waitFor();
await page.getByText("PED-0001").waitFor();
await page.getByText("PED-0002").waitFor();
await page.screenshot({
  path: `${DESTINO}/painel-fila-pedidos.png`,
  fullPage: true,
});

await page.getByRole("link", { name: "PED-0001" }).click();
await page.getByRole("heading", { name: /Conferência do pedido/ }).waitFor();
await page.getByRole("button", { name: "Aprovar pedido" }).waitFor();
await page.getByRole("button", { name: "Pedir ajuste" }).waitFor();
await page.getByRole("button", { name: "Recusar pedido" }).waitFor();
await page.getByText("324").first().waitFor();
await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/painel-validacao-karlen.png`,
  fullPage: true,
});

await page.getByLabel("Prioridade de entrega").selectOption("alta");
await page.getByRole("button", { name: "Aprovar pedido" }).click();
await page.getByRole("main").getByText("Aprovado", { exact: true }).waitFor();
await page.getByRole("link", { name: "Abrir ficha para o ERP" }).click();
await page.getByRole("heading", { name: /Pedido PED-0001/ }).waitFor();
await page.getByRole("cell", { name: "PORTÃO EXPANSIVO - MEDIO" }).waitFor();
await page.getByRole("button", { name: "Ver como financeiro (Remerson)" }).click();
await page.getByRole("heading", { name: /Pedido PED-0001/ }).waitFor();
await page.getByRole("button", { name: "Marcar lançado no ERP" }).waitFor();
await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/painel-ficha-erp.png`,
  fullPage: true,
});

await page.getByRole("button", { name: "Marcar lançado no ERP" }).click();
await page.getByText("Lançado no ERP").waitFor();

await page.goto(`${BASE}/painel/clientes`);
await page.getByRole("heading", { name: "Clientes, preços e convites" }).waitFor();
await page.getByRole("link", { name: "Preços negociados e convite" }).first().click();
await page.getByRole("heading", { name: "Preços negociados e convites" }).waitFor();
await page.getByText("324").first().waitFor();
await page.getByRole("button", { name: "Gerar link de convite" }).waitFor();
await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/painel-precos-cliente.png`,
  fullPage: true,
});

// Conferência extra: ajuste no painel aparece no portal e o cliente reenvia.
await page.goto(`${BASE}/painel`);
await page.getByRole("button", { name: "Ver como dono (Karlen)" }).click();
await page.getByRole("link", { name: "PED-0002" }).click();
await page.getByPlaceholder("Motivo e orientação obrigatórios").fill(
  "Confirme a quantidade do varal mini.",
);
await page.getByRole("button", { name: "Pedir ajuste" }).click();
await page.getByRole("main").getByText("Ajuste solicitado", { exact: true }).waitFor();

await entrarPortal("Beta");
await page.getByRole("link", { name: "Meus pedidos" }).click();
await page.getByText("Aguardando seu ajuste").waitFor();
await page.getByRole("link", { name: "Ver detalhe" }).first().click();
await page.getByText("Confirme a quantidade do varal mini.").waitFor();
await page.getByRole("button", { name: "Reenviar pedido ajustado" }).click();
await page.getByText("Pedido reenviado").waitFor();

await browser.close();
console.log("prints e fluxo ponta a ponta ok");
