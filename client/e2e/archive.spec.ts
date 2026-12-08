import { expect, test } from "@playwright/test";

test("archives a card: it leaves the board but stays in the data", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("button", { name: /Definir identidad visual/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Archivar" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Definir identidad visual/ })).toHaveCount(0);

  // soft delete: the card is still persisted, just archived (S4: sin borrarse de la base)
  const archived = await page.evaluate(() => {
    const raw = localStorage.getItem("crm-board-v2");
    const board = raw ? JSON.parse(raw) : null;
    return (
      board?.columns
        .flatMap((column: { cards: { id: string; archived?: boolean }[] }) => column.cards)
        .find((card: { id: string; archived?: boolean }) => card.id === "k1") ?? null
    );
  });
  expect(archived?.archived).toBe(true);

  await page.reload();
  await expect(page.getByRole("button", { name: /Definir identidad visual/ })).toHaveCount(0);
});
