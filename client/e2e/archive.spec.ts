import { expect, test } from "./fixtures";

test("archives a card: it leaves the board but stays in the data", async ({ page, mockApi }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Proyecto de prueba/ }).click();

  await page.getByRole("button", { name: /Definir identidad visual/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Archivar" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Definir identidad visual/ })).toHaveCount(0);

  expect(mockApi.board.columns.flatMap((column) => column.cards)
    .find((card) => card.id === "k1")?.archived).toBe(true);

  await page.reload();
  await page.getByRole("button", { name: /Proyecto de prueba/ }).click();
  await expect(page.getByRole("button", { name: /Definir identidad visual/ })).toHaveCount(0);
});
