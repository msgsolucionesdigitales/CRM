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
  onSave: (draft: CardDraft) => Promise<void>;
  onClose: () => void;
  onArchive?: () => Promise<void>;
}) {
  const [draft, setDraft] = useState<CardDraft>({
    description: card.description,
    asA: card.asA,
    want: card.want,
    soThat: card.soThat,
    priority: card.priority,
    assigneeId: card.assigneeId,
    dueDate: card.dueDate,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const canSave = draft.want.trim().length > 0;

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
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">Detalle de historia de usuario</h2>
            <p className="mt-1 text-xs text-zinc-500">{card.storyCode}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-7 place-items-center rounded-full text-zinc-500 hover:bg-zinc-100"
          >
            ✕
          </button>
        </header>
        <CardFields
          value={draft}
          onChange={setDraft}
          users={users}
          selectedAssignee={card.assignee ?? undefined}
        />
        {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
        <footer className="mt-5 flex items-center justify-between">
          {onArchive ? (
            <button
              type="button"
              disabled={submitting}
              onClick={async () => {
                setSubmitting(true);
                setError(null);
                try {
                  await onArchive();
                } catch (requestError) {
                  setError(requestError instanceof Error ? requestError.message : "No se pudo archivar.");
                } finally {
                  setSubmitting(false);
                }
              }}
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
              disabled={!canSave || submitting}
              onClick={async () => {
                setSubmitting(true);
                setError(null);
                try {
                  await onSave(draft);
                } catch (requestError) {
                  setError(requestError instanceof Error ? requestError.message : "No se pudo guardar.");
                } finally {
                  setSubmitting(false);
                }
              }}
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
