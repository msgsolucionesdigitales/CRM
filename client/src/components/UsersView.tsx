import { useState } from "react";
import { roleLabels } from "../lib/labels";
import type { Role, User, UserPatch } from "../types";
import { CreateUserDialog, type UserDraft } from "./CreateUserDialog";
import { EditUserDialog } from "./EditUserDialog";

export function UsersView({
  users,
  onCreateUser,
  onUpdateUser,
}: {
  users: User[];
  onCreateUser: (draft: UserDraft) => Promise<void>;
  onUpdateUser: (userId: string, patch: UserPatch) => Promise<void>;
}) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function updateUser(userId: string, patch: UserPatch) {
    setError(null);
    try {
      await onUpdateUser(userId, patch);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "No se pudo actualizar el usuario.");
    }
  }

  return (
    <div>
      {error ? (
        <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      ) : null}
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-zinc-700">Equipo ({users.length})</h2>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          + Nuevo usuario
        </button>
      </div>
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
            <tr>
              <th className="px-4 py-3 font-medium">Nombre</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Rol</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              <th className="px-4 py-3 font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-t border-zinc-100">
                <td className="px-4 py-3 font-medium text-zinc-800">{user.name}</td>
                <td className="px-4 py-3 text-zinc-500">{user.email}</td>
                <td className="px-4 py-3">
                  <select
                    aria-label={`Rol de ${user.name}`}
                    value={user.role}
                    onChange={(event) =>
                      void updateUser(user.id, { role: event.target.value as Role })
                    }
                    className="rounded-lg border border-zinc-300 bg-white px-2 py-1 text-sm outline-none focus:border-indigo-500"
                  >
                    {(["admin", "member"] as const).map((role) => (
                      <option key={role} value={role}>
                        {roleLabels[role]}
                      </option>
                    ))}
                  </select>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        user.active
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-zinc-200 text-zinc-600"
                      }`}
                    >
                      {user.active ? "Activo" : "Inactivo"}
                    </span>
                    <button
                      type="button"
                      onClick={() => void updateUser(user.id, { active: !user.active })}
                      className="rounded-lg px-2 py-1 text-xs font-medium text-zinc-500 hover:bg-zinc-100 hover:text-zinc-700"
                    >
                      {user.active ? "Desactivar" : "Activar"}
                    </button>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setEditing(user)}
                    className="rounded-lg px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                  >
                    Editar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {creating ? (
        <CreateUserDialog
          onCreate={async (draft) => {
            await onCreateUser(draft);
            setCreating(false);
          }}
          onClose={() => setCreating(false)}
        />
      ) : null}
      {editing ? (
        <EditUserDialog
          user={editing}
          onSave={async (patch) => {
            await updateUser(editing.id, patch);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </div>
  );
}
