import { expect, test } from "./fixtures";

test("creates a user from the team screen and it persists", async ({ page }) => {
  await page.goto("/");

  await page.getByRole("button", { name: "Usuarios" }).click();
  await expect(page.getByRole("heading", { name: /Equipo/ })).toBeVisible();
  await expect(page.getByText("sofi@tecnoros.ar")).toBeVisible();

  await page.getByRole("button", { name: "Nuevo usuario" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nombre").fill("Lucía");
  await dialog.getByLabel("Email").fill("lucia@tecnoros.ar");
  await dialog.getByLabel("Contraseña").fill("secreta123");
  await dialog.getByLabel("Rol").selectOption("member");
  await dialog.getByRole("button", { name: "Crear" }).click();

  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("lucia@tecnoros.ar")).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "Usuarios" }).click();
  await expect(page.getByText("lucia@tecnoros.ar")).toBeVisible();
});

test("changes a user role and it persists", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Usuarios" }).click();

  await page.getByLabel("Rol de Abel").selectOption("admin");
  await expect(page.getByLabel("Rol de Abel")).toHaveValue("admin");

  await page.reload();
  await page.getByRole("button", { name: "Usuarios" }).click();
  await expect(page.getByLabel("Rol de Abel")).toHaveValue("admin");
});

test("edits a user's name and email", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Usuarios" }).click();

  const marcoRow = page.getByRole("row", { name: /Marco/ });
  await marcoRow.getByRole("button", { name: "Editar" }).click();
  const dialog = page.getByRole("dialog", { name: "Editar usuario Marco" });
  await dialog.getByLabel("Nombre").fill("Marco Díaz");
  await dialog.getByLabel("Email").fill("marco.diaz@tecnoros.ar");
  await dialog.getByRole("button", { name: "Guardar" }).click();

  const updatedRow = page.getByRole("row", { name: /Marco Díaz/ });
  await expect(updatedRow.getByText("marco.diaz@tecnoros.ar")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("deactivates a user and it persists", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Usuarios" }).click();

  const marcoRow = page.getByRole("row", { name: /Marco/ });
  await marcoRow.getByRole("button", { name: "Desactivar" }).click();
  await expect(marcoRow.getByText("Inactivo")).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "Usuarios" }).click();
  await expect(page.getByRole("row", { name: /Marco/ }).getByText("Inactivo")).toBeVisible();
});
