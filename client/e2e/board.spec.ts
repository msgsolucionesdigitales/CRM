import { expect, test, type Page } from "@playwright/test";

// dnd-kit needs real pointer movement: a plain dragTo is not enough because the
// PointerSensor activates only after a small distance threshold.
async function dragCardTo(page: Page, cardName: RegExp, columnName: string) {
  const card = page.getByRole("button", { name: cardName });
  const column = page.getByRole("heading", { name: columnName });
  const cardBox = await card.boundingBox();
  const columnBox = await column.boundingBox();
  if (!cardBox || !columnBox) throw new Error("card or column not visible");

  await page.mouse.move(cardBox.x + cardBox.width / 2, cardBox.y + 30);
  await page.mouse.down();
  await page.mouse.move(cardBox.x + cardBox.width / 2 + 12, cardBox.y + 42, { steps: 5 });
  await page.mouse.move(columnBox.x + columnBox.width / 2, columnBox.y + 180, { steps: 15 });
  await page.mouse.up();
}

function columnSection(page: Page, name: string) {
  return page.locator("section").filter({ has: page.getByRole("heading", { name }) });
}

test("renders the board with its columns and cards", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Pendiente" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "En curso" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Listo" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Definir identidad visual/ })).toBeVisible();
});

test("moves a card between columns and the change survives a reload", async ({ page }) => {
  await page.goto("/");

  await dragCardTo(page, /Presupuesto para cliente nuevo/, "En curso");

  // the trailing click after a drop must not open the detail modal
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    columnSection(page, "En curso").getByRole("button", {
      name: /Presupuesto para cliente nuevo/,
    }),
  ).toBeVisible();

  await page.reload();
  await expect(
    columnSection(page, "En curso").getByRole("button", {
      name: /Presupuesto para cliente nuevo/,
    }),
  ).toBeVisible();
});

test("edits a card in the detail modal and the change survives a reload", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("button", { name: /Definir identidad visual/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await dialog.getByLabel("Título").fill("Definir identidad visual v2");
  await dialog.getByLabel("Prioridad").selectOption("high");
  await dialog.getByRole("button", { name: "Guardar" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Definir identidad visual v2/ })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: /Definir identidad visual v2/ })).toBeVisible();
});
