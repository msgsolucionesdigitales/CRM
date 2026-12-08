import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { User } from "../types";
import { CreateCardDialog } from "./CreateCardDialog";

const users: User[] = [
  { id: "u1", name: "Sofi", email: "sofi@tecnoros.ar", role: "admin", active: true },
  { id: "u2", name: "Abel", email: "abel@tecnoros.ar", role: "member", active: true },
];

describe("CreateCardDialog", () => {
  it("disables Crear until a title is typed", async () => {
    const user = userEvent.setup();
    render(<CreateCardDialog users={users} onCreate={vi.fn()} onClose={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Crear" })).toBeDisabled();

    await user.type(screen.getByLabelText("Título"), "Nueva tarea");

    expect(screen.getByRole("button", { name: "Crear" })).toBeEnabled();
  });

  it("hands the entered draft to onCreate", async () => {
    const onCreate = vi.fn();
    const user = userEvent.setup();
    render(<CreateCardDialog users={users} onCreate={onCreate} onClose={vi.fn()} />);

    await user.type(screen.getByLabelText("Título"), "Preparar propuesta");
    await user.selectOptions(screen.getByLabelText("Prioridad"), "high");
    await user.click(screen.getByRole("button", { name: "Crear" }));

    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Preparar propuesta",
        priority: "high",
        assigneeId: null,
        dueDate: null,
      }),
    );
  });
});
