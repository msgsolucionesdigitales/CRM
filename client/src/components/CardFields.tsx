import { useId } from "react";
import { priorityLabels } from "../lib/labels";
import type { Card, Priority, User } from "../types";

// Editable card fields, shared by the detail modal and (next) the create-task dialog.
export type CardDraft = Pick<
  Card,
  "title" | "description" | "priority" | "assigneeId" | "dueDate"
>;

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200";

export function CardFields({
  value,
  onChange,
  users,
}: {
  value: CardDraft;
  onChange: (draft: CardDraft) => void;
  users: User[];
}) {
  const id = useId();
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;
  const priorityId = `${id}-priority`;
  const assigneeId = `${id}-assignee`;
  const dueDateId = `${id}-due-date`;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label htmlFor={titleId} className="mb-1 block text-xs font-semibold text-zinc-600">
          Título
        </label>
        <input
          id={titleId}
          value={value.title}
          onChange={(event) => onChange({ ...value, title: event.target.value })}
          autoFocus
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor={descriptionId} className="mb-1 block text-xs font-semibold text-zinc-600">
          Descripción
        </label>
        <textarea
          id={descriptionId}
          value={value.description}
          onChange={(event) => onChange({ ...value, description: event.target.value })}
          rows={3}
          className={`${inputClass} resize-none`}
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={priorityId} className="mb-1 block text-xs font-semibold text-zinc-600">
            Prioridad
          </label>
          <select
            id={priorityId}
            value={value.priority}
            onChange={(event) =>
              onChange({ ...value, priority: event.target.value as Priority })
            }
            className={inputClass}
          >
            {(["high", "medium", "low"] as const).map((priority) => (
              <option key={priority} value={priority}>
                {priorityLabels[priority]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={assigneeId} className="mb-1 block text-xs font-semibold text-zinc-600">
            Asignado
          </label>
          <select
            id={assigneeId}
            value={value.assigneeId ?? ""}
            onChange={(event) => onChange({ ...value, assigneeId: event.target.value || null })}
            className={inputClass}
          >
            <option value="">Sin asignar</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={dueDateId} className="mb-1 block text-xs font-semibold text-zinc-600">
          Fecha límite
        </label>
        <input
          id={dueDateId}
          type="date"
          value={value.dueDate ?? ""}
          onChange={(event) => onChange({ ...value, dueDate: event.target.value || null })}
          className={inputClass}
        />
      </div>
    </div>
  );
}
