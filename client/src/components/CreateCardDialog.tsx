import { useEffect, useState } from "react";
import type { User } from "../types";
import { CardFields, type CardDraft } from "./CardFields";

const emptyDraft: CardDraft = {
  description: "",
  asA: "",
  want: "",
  soThat: "",
  priority: "medium",
  assigneeId: null,
  dueDate: null,
};

export function CreateCardDialog({
  users,
  onCreate,
  onClose,
}: {
  users: User[];
  onCreate: (draft: CardDraft) => Promise<void>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<CardDraft>(emptyDraft);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const canCreate =
    draft.asA.trim().length > 0 &&
    draft.want.trim().length > 0 &&
    draft.soThat.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-zinc-900/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Nueva historia de usuario"
        className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">Nueva historia de usuario</h2>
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
        {error ? <p role="alert" className="mt-3 text-sm text-red-700">{error}</p> : null}
        <footer className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!canCreate || submitting}
            onClick={async () => {
              setSubmitting(true);
              setError(null);
              try {
                await onCreate({
                  ...draft,
                  asA: draft.asA.trim(),
                  want: draft.want.trim(),
                  soThat: draft.soThat.trim(),
                });
              } catch (requestError) {
                setError(requestError instanceof Error ? requestError.message : "No se pudo crear la historia.");
              } finally {
                setSubmitting(false);
              }
            }}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Crear
          </button>
        </footer>
      </div>
    </div>
  );
}
