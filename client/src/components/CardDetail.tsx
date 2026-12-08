import { useEffect, useState } from "react";
import type { Card, User } from "../types";
import { CardFields, type CardDraft } from "./CardFields";

export function CardDetail({
  card,
  users,
  onSave,
  onClose,
  onArchive,
}: {
  card: Card;
  users: User[];
  onSave: (draft: CardDraft) => void;
  onClose: () => void;
  onArchive?: () => void;
}) {
  const [draft, setDraft] = useState<CardDraft>({
    title: card.title,
    description: card.description,
    priority: card.priority,
    assigneeId: card.assigneeId,
    dueDate: card.dueDate,
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const canSave = draft.title.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-zinc-900/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Detalle de tarjeta"
        className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">Detalle de tarjeta</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-7 place-items-center rounded-full text-zinc-500 hover:bg-zinc-100"
          >
            ✕
          </button>
        </header>
        <CardFields value={draft} onChange={setDraft} users={users} />
        <footer className="mt-5 flex items-center justify-between">
          {onArchive ? (
            <button
              type="button"
              onClick={onArchive}
              className="rounded-lg px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
            >
              Archivar
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!canSave}
              onClick={() => onSave(draft)}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Guardar
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
