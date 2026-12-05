import { expect, test, type Page } from "@playwright/test";

function pendienteSection(page: Page) {
  return page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Pendiente" }) });
}

test("creates a task in the first column and it survives a reload", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("button", { name: "Nueva tarea" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await dialog.getByLabel("Título").fill("Preparar propuesta");
  await dialog.getByLabel("Descripción").fill("Landing + campaña para cliente nuevo");
  await dialog.getByRole("button", { name: "Crear" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    pendienteSection(page).getByRole("button", { name: /Preparar propuesta/ }),
  ).toBeVisible();

  await page.reload();
  await expect(
    pendienteSection(page).getByRole("button", { name: /Preparar propuesta/ }),
  ).toBeVisible();
});

test("assigns the new task to a member and the assignee shows on the card", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("button", { name: "Nueva tarea" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Título").fill("Revisar campaña");
  await dialog.getByLabel("Asignado").selectOption("u2");
  await dialog.getByRole("button", { name: "Crear" }).click();

  const card = pendienteSection(page).getByRole("button", { name: /Revisar campaña/ });
  await expect(card).toBeVisible();
  await expect(card.getByTitle("Abel")).toBeVisible();
});
