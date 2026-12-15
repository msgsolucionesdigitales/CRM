import { useState } from "react";
import { roleLabels } from "../lib/labels";
import type { Role, User, UserPatch } from "../types";

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200";

export function EditUserDialog({
  user,
  onSave,
  onClose,
}: {
  user: User;
  onSave: (patch: UserPatch) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [role, setRole] = useState<Role>(user.role);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-zinc-900/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Editar usuario ${user.name}`}
        className="w-full max-w-lg rounded-xl bg-white p-5 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">Editar usuario</h2>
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
          <label className="block text-xs font-semibold text-zinc-600">
            Nombre
            <input
              required
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={`mt-1 ${inputClass}`}
            />
          </label>
          <label className="block text-xs font-semibold text-zinc-600">
            Email
            <input
              required
              type="email"
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={`mt-1 ${inputClass}`}
            />
          </label>
          <label className="block text-xs font-semibold text-zinc-600">
            Rol
            <select
              value={role}
              onChange={(event) => setRole(event.target.value as Role)}
              className={`mt-1 ${inputClass}`}
            >
              {(["admin", "member"] as const).map((option) => (
                <option key={option} value={option}>
                  {roleLabels[option]}
                </option>
              ))}
            </select>
          </label>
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
            disabled={!name.trim() || !email.trim() || submitting}
            onClick={async () => {
              setSubmitting(true);
              setError(null);
              try {
                await onSave({ name: name.trim(), email: email.trim(), role });
              } catch (requestError) {
                setError(requestError instanceof Error ? requestError.message : "No se pudo actualizar el usuario.");
              } finally {
                setSubmitting(false);
              }
            }}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Guardar
          </button>
        </footer>
      </div>
    </div>
  );
}
