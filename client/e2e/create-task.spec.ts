import { expect, test, type Page } from "./fixtures";

function pendienteSection(page: Page) {
  return page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: "Por hacer" }) });
}

test("creates a user story in the first column and it survives a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Proyecto de prueba/ }).click();

  await page.getByRole("button", { name: "Nueva historia" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await dialog.getByLabel("Como").fill("Como vendedor");
  await dialog.getByLabel("Quiero").fill("Preparar propuesta");
  await dialog.getByLabel("Para").fill("responder al cliente");
  await dialog.getByLabel("Notas").fill("Landing + campaña para cliente nuevo");
  await dialog.getByRole("button", { name: "Crear" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    pendienteSection(page).getByRole("button", { name: /Preparar propuesta/ }),
  ).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: /Proyecto de prueba/ }).click();
  await expect(
    pendienteSection(page).getByRole("button", { name: /Preparar propuesta/ }),
  ).toBeVisible();
});

test("assigns the new task to a member and the assignee shows on the card", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Proyecto de prueba/ }).click();
  await page.getByRole("button", { name: "Nueva historia" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Como").fill("Como responsable de marketing");
  await dialog.getByLabel("Quiero").fill("Revisar campaña");
  await dialog.getByLabel("Para").fill("para corregir errores");
  await dialog.getByLabel("Asignado").selectOption("u2");
  await dialog.getByRole("button", { name: "Crear" }).click();

  const card = pendienteSection(page).getByRole("button", { name: /Revisar campaña/ });
  await expect(card).toBeVisible();
  await expect(card.getByTitle("Abel")).toBeVisible();
});
