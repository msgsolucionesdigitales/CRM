import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { User } from "../types";
import { EditUserDialog } from "./EditUserDialog";

const user: User = {
  id: "user-1",
  name: "Marco",
  email: "marco@example.com",
  role: "member",
  active: true,
};

describe("EditUserDialog", () => {
  it("saves editable account details", async () => {
    const onSave = vi.fn();
    const userEventInstance = userEvent.setup();
    render(<EditUserDialog user={user} onSave={onSave} onClose={vi.fn()} />);

    await userEventInstance.clear(screen.getByLabelText("Nombre"));
    await userEventInstance.type(screen.getByLabelText("Nombre"), "Marco Díaz");
    await userEventInstance.clear(screen.getByLabelText("Email"));
    await userEventInstance.type(screen.getByLabelText("Email"), "marco.diaz@example.com");
    await userEventInstance.selectOptions(screen.getByLabelText("Rol"), "admin");
    await userEventInstance.click(screen.getByRole("button", { name: "Guardar" }));

    expect(onSave).toHaveBeenCalledWith({
      name: "Marco Díaz",
      email: "marco.diaz@example.com",
      role: "admin",
    });
  });
});
