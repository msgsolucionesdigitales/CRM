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
  storyNumber: 1,
  storyCode: "PROY-01-HU-001",
  title: "Definir identidad visual",
  description: "Logo, paleta y tipografías",
  asA: "Como equipo",
  want: "Definir identidad visual",
  soThat: "para tener una marca consistente",
  priority: "medium",
  assigneeId: "u1",
  dueDate: "2026-12-12",
  archived: false,
};

describe("CardDetail", () => {
  it("prefills the fields with the card values", () => {
    render(<CardDetail card={card} users={users} onSave={vi.fn()} onClose={vi.fn()} />);

    expect(screen.getByLabelText("Notas")).toHaveValue(card.description);
    expect(screen.getByLabelText("Como")).toHaveValue(card.asA);
    expect(screen.getByLabelText("Quiero")).toHaveValue(card.want);
    expect(screen.getByLabelText("Para")).toHaveValue(card.soThat);
    expect(screen.getByLabelText("Prioridad")).toHaveValue("medium");
    expect(screen.getByLabelText("Asignado")).toHaveValue("u1");
    expect(screen.getByLabelText("Fecha límite")).toHaveValue("2026-12-12");
  });

  it("saves the edited draft when Guardar is clicked", async () => {
    const onSave = vi.fn();
    const user = userEvent.setup();
    render(<CardDetail card={card} users={users} onSave={onSave} onClose={vi.fn()} />);

    await user.clear(screen.getByLabelText("Quiero"));
    await user.type(screen.getByLabelText("Quiero"), "Nuevo título");
    await user.selectOptions(screen.getByLabelText("Prioridad"), "high");
    await user.click(screen.getByRole("button", { name: "Guardar" }));

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({ want: "Nuevo título", priority: "high" }),
    );
  });

  it("disables Guardar when Quiero is empty", async () => {
    const user = userEvent.setup();
    render(<CardDetail card={card} users={users} onSave={vi.fn()} onClose={vi.fn()} />);

    await user.clear(screen.getByLabelText("Quiero"));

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
