import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CreateUserDialog } from "./CreateUserDialog";

describe("CreateUserDialog", () => {
  it("disables Crear until name, email and password are filled", async () => {
    const user = userEvent.setup();
    render(<CreateUserDialog onCreate={vi.fn()} onClose={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Crear" })).toBeDisabled();

    await user.type(screen.getByLabelText("Nombre"), "Lucía");
    await user.type(screen.getByLabelText("Email"), "lucia@tecnoros.ar");
    expect(screen.getByRole("button", { name: "Crear" })).toBeDisabled();

    await user.type(screen.getByLabelText("Contraseña"), "secreta123");
    expect(screen.getByRole("button", { name: "Crear" })).toBeEnabled();
  });

  it("hands the entered draft to onCreate", async () => {
    const onCreate = vi.fn();
    const user = userEvent.setup();
    render(<CreateUserDialog onCreate={onCreate} onClose={vi.fn()} />);

    await user.type(screen.getByLabelText("Nombre"), "Lucía");
    await user.type(screen.getByLabelText("Email"), "lucia@tecnoros.ar");
    await user.type(screen.getByLabelText("Contraseña"), "secreta123");
    await user.selectOptions(screen.getByLabelText("Rol"), "admin");
    await user.click(screen.getByRole("button", { name: "Crear" }));

    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate).toHaveBeenCalledWith({
      name: "Lucía",
      email: "lucia@tecnoros.ar",
      password: "secreta123",
      role: "admin",
    });
  });
});
