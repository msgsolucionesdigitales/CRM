import { expect, test } from "./fixtures";

test("the overview shows project progress instead of loose tasks", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Proyectos" })).toBeVisible();
  await expect(page.getByText("1 de 5 historias completadas")).toBeVisible();
  await expect(page.getByRole("button", { name: /Definir identidad visual/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Proyecto de prueba/ })).toBeVisible();
});

test("an admin can create a project from the overview", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("button", { name: "Nuevo proyecto" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nombre").fill("Proyecto nuevo");
  await dialog.getByLabel("Descripción").fill("Primer alcance");
  await dialog.getByRole("button", { name: "Crear proyecto" }).click();

  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Proyecto nuevo/ })).toBeVisible();
});
