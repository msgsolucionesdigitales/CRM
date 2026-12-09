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
  it("requires all three user-story fields before creating", async () => {
    const user = userEvent.setup();
    render(<CreateCardDialog users={users} onCreate={vi.fn()} onClose={vi.fn()} />);

    expect(screen.getByRole("button", { name: "Crear" })).toBeDisabled();

    await user.type(screen.getByLabelText("Como"), "Como administrador");
    await user.type(screen.getByLabelText("Quiero"), "crear una tarea");
    expect(screen.getByRole("button", { name: "Crear" })).toBeDisabled();
    await user.type(screen.getByLabelText("Para"), "para organizar el trabajo");

    expect(screen.getByRole("button", { name: "Crear" })).toBeEnabled();
  });

  it("hands the entered draft to onCreate", async () => {
    const onCreate = vi.fn();
    const user = userEvent.setup();
    render(<CreateCardDialog users={users} onCreate={onCreate} onClose={vi.fn()} />);

    await user.type(screen.getByLabelText("Como"), "Como vendedor");
    await user.type(screen.getByLabelText("Quiero"), "Preparar propuesta");
    await user.type(screen.getByLabelText("Para"), "para responder al cliente");
    await user.selectOptions(screen.getByLabelText("Prioridad"), "high");
    await user.click(screen.getByRole("button", { name: "Crear" }));

    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        asA: "Como vendedor",
        want: "Preparar propuesta",
        soThat: "para responder al cliente",
        priority: "high",
        assigneeId: null,
        dueDate: null,
      }),
    );
  });
});
