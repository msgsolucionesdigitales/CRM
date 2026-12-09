import { useEffect, useId, useState } from "react";
import { roleLabels } from "../lib/labels";
import type { Role } from "../types";

export type UserDraft = {
  name: string;
  email: string;
  password: string;
  role: Role;
};

const emptyDraft: UserDraft = {
  name: "",
  email: "",
  password: "",
  role: "member",
};

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200";

export function CreateUserDialog({
  onCreate,
  onClose,
}: {
  onCreate: (draft: UserDraft) => Promise<void>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<UserDraft>(emptyDraft);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();
  const nameId = `${id}-name`;
  const emailId = `${id}-email`;
  const passwordId = `${id}-password`;
  const roleId = `${id}-role`;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const canCreate =
    draft.name.trim().length > 0 &&
    draft.email.trim().length > 0 &&
    draft.password.length >= 10;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-zinc-900/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Nuevo usuario"
        className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">Nuevo usuario</h2>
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
            <label htmlFor={nameId} className="mb-1 block text-xs font-semibold text-zinc-600">
              Nombre
            </label>
            <input
              id={nameId}
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              autoFocus
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={emailId} className="mb-1 block text-xs font-semibold text-zinc-600">
              Email
            </label>
            <input
              id={emailId}
              type="email"
              value={draft.email}
              onChange={(event) => setDraft({ ...draft, email: event.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={passwordId} className="mb-1 block text-xs font-semibold text-zinc-600">
              Contraseña
            </label>
            <input
              id={passwordId}
              type="password"
              minLength={10}
              autoComplete="new-password"
              value={draft.password}
              onChange={(event) => setDraft({ ...draft, password: event.target.value })}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor={roleId} className="mb-1 block text-xs font-semibold text-zinc-600">
              Rol
            </label>
            <select
              id={roleId}
              value={draft.role}
              onChange={(event) => setDraft({ ...draft, role: event.target.value as Role })}
              className={inputClass}
            >
              {(["admin", "member"] as const).map((role) => (
                <option key={role} value={role}>
                  {roleLabels[role]}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-zinc-500">Usá al menos 10 caracteres.</p>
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
            disabled={!canCreate || submitting}
            onClick={async () => {
              setSubmitting(true);
              setError(null);
              try {
                await onCreate({
                ...draft,
                name: draft.name.trim(),
                email: draft.email.trim(),
                });
              } catch (requestError) {
                setError(requestError instanceof Error ? requestError.message : "No se pudo crear el usuario.");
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
