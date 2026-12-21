import { expect, test } from "@playwright/test";

test("portal demo: Alfa e Beta veem preços e pedidos isolados", async ({ page }) => {
  await page.goto("/portal/entrar");
  await expect(page.getByText("Ambiente de teste — dados fictícios")).toBeVisible();

  await page.getByRole("button", { name: "Entrar como Cliente Fictício Alfa" }).click();
  await expect(page.getByRole("heading", { name: "Catálogo" })).toBeVisible();
  await page.getByPlaceholder("Buscar por nome ou referência").fill("324");
  await expect(page.getByText("Ref. 324")).toBeVisible();
  await expect(page.getByText("Preço negociado").first()).toBeVisible();
  await expect(page.getByText("R$ 169,90")).toBeVisible();

  await page.getByRole("button", { name: "Adicionar" }).first().click();
  await page.getByRole("link", { name: "Carrinho" }).click();
  await expect(page.getByText("Subtotal:")).toBeVisible();
  await expect(page.getByText("Total do pedido:")).toBeVisible();
  await page.getByRole("button", { name: "Enviar pedido" }).click();
  await expect(page.getByText("sujeito à confirmação da Pet Util")).toBeVisible();

  await page.getByRole("link", { name: "Ver meus pedidos" }).click();
  await expect(page.getByRole("button", { name: "Repetir pedido" }).first()).toBeVisible();
  const numeroAlfa = await page.locator("li p.font-semibold").first().textContent();

  await page.getByRole("button", { name: "Ver como Beta" }).click();
  await expect(page.getByRole("heading", { name: "Catálogo" })).toBeVisible();
  await page.getByPlaceholder("Buscar por nome ou referência").fill("324");
  await expect(page.getByText("Ref. 324")).toBeVisible();
  await expect(page.getByText("R$ 179,90")).toBeVisible();
  await expect(page.getByText("R$ 169,90")).toHaveCount(0);

  await page.getByRole("link", { name: "Meus pedidos" }).click();
  if (numeroAlfa) {
    await expect(page.getByText(numeroAlfa)).toHaveCount(0);
  }
});
