import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const DESTINO = "/opt/cursor/artifacts";
const NOTA_INTERNA = "NOTA-INTERNA-FABRICA-77";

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

async function adicionarEEnviar(referencia, quantidade, observacaoItem, observacaoGeral) {
  await page.getByPlaceholder("Buscar por nome ou referência").fill(referencia);
  const linha = page.locator("main li").filter({ hasText: `Ref. ${referencia}` }).first();
  await linha.waitFor();
  await linha.locator("input.campo-qtd").fill(quantidade);
  await linha.getByRole("button", { name: "Adicionar" }).click();
  await page.getByText("entrou no carrinho").waitFor();
  await page.getByRole("link", { name: "Carrinho" }).click();
  await page.getByRole("heading", { name: "Carrinho" }).waitFor();
  if (observacaoItem) {
    const resposta = await page.evaluate(
      async ({ referencia, observacaoItem }) => {
        const carrinho = await fetch("/api/portal/carrinho").then((res) => res.json());
        const item = carrinho.itens?.find((linha) => linha.referencia === referencia);
        if (!item) return "ausente";
        const res = await fetch(`/api/portal/carrinho/itens/${item.produtoId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quantidade: item.quantidade, observacao: observacaoItem }),
        });
        return res.ok ? "ok" : "erro";
      },
      { referencia, observacaoItem },
    );
    if (resposta !== "ok") {
      throw new Error(`Não gravou a observação do item ${referencia}: ${resposta}`);
    }
  }
  if (observacaoGeral) {
    await page.getByLabel("Observação geral do pedido").evaluate((campo, valor) => {
      const descritor = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        "value",
      );
      descritor?.set?.call(campo, valor);
      campo.dispatchEvent(new Event("input", { bubbles: true }));
    }, observacaoGeral);
  }
  await page.getByRole("button", { name: "Enviar pedido" }).click();
  await page.getByRole("heading", { name: "Pedido enviado" }).waitFor();
}

async function aprovar(numero, prioridade, nota) {
  await page.goto(`${BASE}/painel`);
  await esconderIndicador();
  await page.getByRole("link", { name: numero }).click();
  await page.getByRole("heading", { name: /Conferência do pedido/ }).waitFor();
  await page.getByLabel("Prioridade de entrega").selectOption(prioridade);
  if (nota) {
    await page.getByLabel("Observação interna (opcional)").fill(nota);
  }
  await page.getByRole("button", { name: "Aprovar pedido" }).click();
  await page.getByRole("main").getByText("Aprovado", { exact: true }).waitFor();
}

await entrarPortal("Alfa");
await adicionarEEnviar(
  "324",
  "2",
  "deixar na doca fictícia",
  "pedido fictício da produção",
);

await page.getByRole("button", { name: "Ver como Beta" }).click();
await page.getByRole("heading", { name: "Catálogo" }).waitFor();
await adicionarEEnviar("342", "4", "sem pressa", "pedido fictício beta");

await page.getByRole("button", { name: "Ver como Alfa" }).click();
await page.getByRole("heading", { name: "Catálogo" }).waitFor();
await adicionarEEnviar("329", "1", "separar com cuidado", "pedido urgente fictício");

await aprovar("PED-0002", "normal");
await aprovar("PED-0001", "alta", NOTA_INTERNA);
await aprovar("PED-0003", "urgente");

await page.getByRole("button", { name: "Ver como produção (Carlos e Dú)" }).click();
await page.getByText("papel atual: producao").waitFor();
await page.goto(`${BASE}/painel/producao`);
await esconderIndicador();
await page.getByRole("heading", { name: "Produção e separação" }).waitFor();
await page.getByText("PED-0003").waitFor();

const ordem = await page.locator("[data-pedido]").evaluateAll((elementos) =>
  elementos.map((elemento) => elemento.getAttribute("data-pedido")),
);
if (ordem.join(",") !== "PED-0003,PED-0001,PED-0002") {
  throw new Error(`Fila fora de ordem: ${ordem.join(",")}`);
}

await page.screenshot({
  path: `${DESTINO}/painel-producao-fila.png`,
  fullPage: true,
});

await page.locator("[data-pedido='PED-0003']").getByRole("link", { name: "Abrir ordem" }).click();
await page.getByRole("button", { name: "Expedir para produção" }).click();
await page.getByText("O cliente já vê o novo status no portal.").waitFor();
await page.getByRole("button", { name: "Iniciar produção e separação" }).click();
await page.getByRole("checkbox", { name: "Separado" }).waitFor();
await page.getByRole("checkbox", { name: "Separado" }).check();
await page.getByLabel("Qtd. separada").fill("1");
await page.getByLabel("Volumes preparados").fill("3");
await page.getByRole("button", { name: "Salvar checklist e volumes" }).click();
await page.getByText("Os volumes ficam prontos para o romaneio.").waitFor();
await page.getByRole("button", { name: "Imprimir ordem de produção" }).waitFor();
await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/painel-producao-separacao.png`,
  fullPage: true,
});

await entrarPortal("Alfa");
await page.getByRole("link", { name: "Meus pedidos" }).click();
await page.getByRole("heading", { name: "Meus pedidos" }).waitFor();
await page.getByText("Em produção e separação").first().waitFor();
await page.getByText("PED-0003").waitFor();
await page.getByText("PED-0001").waitFor();

const textoCliente = await page
  .locator("main")
  .filter({ has: page.getByRole("heading", { name: "Meus pedidos" }) })
  .innerText();
const proibidos = [
  NOTA_INTERNA,
  "Urgente",
  "Prioridade",
  "volumes",
  "PORTÃO PET UTIL - PRETO",
  "observação interna",
  "ERP",
];
for (const termo of proibidos) {
  if (textoCliente.toLowerCase().includes(termo.toLowerCase())) {
    throw new Error(`O portal expôs dado interno: ${termo}`);
  }
}
if (!textoCliente.includes("Em produção e separação")) {
  throw new Error("A linha do tempo não mostrou a etapa de produção.");
}
if (textoCliente.includes("Cliente Fictício Beta")) {
  throw new Error("O portal mostrou pedido de outro cliente.");
}

await esconderIndicador();
await page.screenshot({
  path: `${DESTINO}/portal-status-cliente.png`,
  fullPage: true,
});

await browser.close();
console.log("prints da produção ok", ordem.join(","));
