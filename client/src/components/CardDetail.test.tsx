import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Card, User } from "../types";
import { CardDetail } from "./CardDetail";

const users: User[] = [
  { id: "u1", name: "Sofi", email: "sofi@tecnoros.ar", role: "admin", active: true },
  { id: "u2", name: "Abel", email: "abel@tecnoros.ar", role: "member", active: true },
];

const card: Card = {
  id: "k1",
  title: "Definir identidad visual",
  description: "Logo, paleta y tipografías",
  priority: "medium",
  assigneeId: "u1",
  dueDate: "2026-12-12",
  archived: false,
};

describe("CardDetail", () => {
  it("prefills the fields with the card values", () => {
    render(<CardDetail card={card} users={users} onSave={vi.fn()} onClose={vi.fn()} />);

    expect(screen.getByLabelText("Título")).toHaveValue(card.title);
    expect(screen.getByLabelText("Descripción")).toHaveValue(card.description);
    expect(screen.getByLabelText("Prioridad")).toHaveValue("medium");
    expect(screen.getByLabelText("Asignado")).toHaveValue("u1");
    expect(screen.getByLabelText("Fecha límite")).toHaveValue("2026-12-12");
  });

  it("saves the edited draft when Guardar is clicked", async () => {
    const onSave = vi.fn();
    const user = userEvent.setup();
    render(<CardDetail card={card} users={users} onSave={onSave} onClose={vi.fn()} />);

    await user.clear(screen.getByLabelText("Título"));
    await user.type(screen.getByLabelText("Título"), "Nuevo título");
    await user.selectOptions(screen.getByLabelText("Prioridad"), "high");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Nuevo título", priority: "high" }),
    );
  });

  it("disables Guardar when the title is empty", async () => {
    const user = userEvent.setup();
    render(<CardDetail card={card} users={users} onSave={vi.fn()} onClose={vi.fn()} />);

    await user.clear(screen.getByLabelText("Título"));

    expect(screen.getByRole("button", { name: "Guardar" })).toBeDisabled();
  });

  it("closes without saving when Cancelar is clicked", async () => {
    const onSave = vi.fn();
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<CardDetail card={card} users={users} onSave={onSave} onClose={onClose} />);

    await user.click(screen.getByRole("button", { name: "Cancelar" }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onSave).not.toHaveBeenCalled();
  });

  it("closes on Escape", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(<CardDetail card={card} users={users} onSave={vi.fn()} onClose={onClose} />);

    await user.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls onArchive when Archivar is clicked", async () => {
    const onArchive = vi.fn();
    const user = userEvent.setup();
    render(
      <CardDetail
        card={card}
        users={users}
        onSave={vi.fn()}
        onClose={vi.fn()}
        onArchive={onArchive}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Archivar" }));

    expect(onArchive).toHaveBeenCalledTimes(1);
  });
});
