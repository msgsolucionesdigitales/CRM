import { useEffect, useId, useState } from "react";

export type ProjectDraft = { name: string; description: string };

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200";

export function CreateProjectDialog({
  onCreate,
  onClose,
}: {
  onCreate: (draft: ProjectDraft) => Promise<void>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<ProjectDraft>({ name: "", description: "" });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-zinc-900/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Nuevo proyecto"
        className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">Nuevo proyecto</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="grid size-7 place-items-center rounded-full text-zinc-500 hover:bg-zinc-100"
          >
            ✕
          </button>
        </header>
        <div className="flex flex-col gap-4">
          <div>
            <label htmlFor={`${id}-name`} className="mb-1 block text-xs font-semibold text-zinc-600">
              Nombre
            </label>
            <input
              id={`${id}-name`}
              autoFocus
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={`${id}-description`} className="mb-1 block text-xs font-semibold text-zinc-600">
              Descripción
            </label>
            <textarea
              id={`${id}-description`}
              value={draft.description}
              onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              rows={3}
              className={`${inputClass} resize-none`}
            />
          </div>
        </div>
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
            disabled={!draft.name.trim() || submitting}
            onClick={async () => {
              setSubmitting(true);
              setError(null);
              try {
                await onCreate({ name: draft.name.trim(), description: draft.description.trim() });
              } catch (requestError) {
                setError(requestError instanceof Error ? requestError.message : "No se pudo crear el proyecto.");
              } finally {
                setSubmitting(false);
              }
            }}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Crear proyecto
          </button>
        </footer>
      </div>
    </div>
  );
}
