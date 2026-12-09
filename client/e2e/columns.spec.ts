import { expect, test, type Page } from "./fixtures";

function columnTitles(page: Page) {
  return page.locator("section h2");
}

test("creates a column at the end of the board and it survives a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Proyecto de prueba/ }).click();

  await page.getByRole("button", { name: "Añadir columna" }).click();
  await page.getByLabel("Nombre de la nueva columna").fill("Bloqueado");
  await page.getByRole("button", { name: "Añadir", exact: true }).click();

  await expect(columnTitles(page)).toHaveCount(4);
  await expect(columnTitles(page).nth(3)).toHaveText("Bloqueado");

  await page.reload();
  await page.getByRole("button", { name: /Proyecto de prueba/ }).click();
  await expect(page.getByRole("heading", { name: "Bloqueado" })).toBeVisible();
});

test("renames a column and the change survives a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Proyecto de prueba/ }).click();

  await page.getByRole("button", { name: "Por hacer", exact: true }).click();
  const input = page.getByLabel("Nombre de la columna");
  await expect(input).toBeVisible();
  await input.fill("Por hacer");
  await input.press("Enter");

  await expect(page.getByRole("heading", { name: "Por hacer" })).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: /Proyecto de prueba/ }).click();
  await expect(page.getByRole("heading", { name: "Por hacer" })).toBeVisible();
});

test("reorders columns by dragging the header grip and the order survives a reload", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Proyecto de prueba/ }).click();

  const handle = page.getByRole("button", { name: "Mover columna Completado" });
  const target = page.getByRole("heading", { name: "Por hacer" });
  const handleBox = await handle.boundingBox();
  const targetBox = await target.boundingBox();
  if (!handleBox || !targetBox) throw new Error("column not visible");

  await page.mouse.move(handleBox.x + handleBox.width / 2, handleBox.y + handleBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(handleBox.x - 30, handleBox.y + 10, { steps: 5 });
  await page.mouse.move(targetBox.x + 40, targetBox.y + 60, { steps: 20 });
  await page.mouse.up();

  await expect(columnTitles(page).nth(0)).toHaveText("Completado");
  await expect(columnTitles(page).nth(1)).toHaveText("Por hacer");

  await page.reload();
  await page.getByRole("button", { name: /Proyecto de prueba/ }).click();
  await expect(columnTitles(page).nth(0)).toHaveText("Completado");
  await expect(columnTitles(page).nth(1)).toHaveText("Por hacer");
});
