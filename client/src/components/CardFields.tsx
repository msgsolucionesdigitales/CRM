import { useId } from "react";
import { priorityLabels } from "../lib/labels";
import type { Card, Priority, User } from "../types";

// Shared story fields for creation and detail editing.
export type CardDraft = Pick<
  Card,
  "description" | "asA" | "want" | "soThat" | "priority" | "assigneeId" | "dueDate"
>;

const inputClass =
  "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200";

export function CardFields({
  value,
  onChange,
  users,
  selectedAssignee,
}: {
  value: CardDraft;
  onChange: (draft: CardDraft) => void;
  users: User[];
  selectedAssignee?: { id: string; name: string };
}) {
  const id = useId();
  const descriptionId = `${id}-description`;
  const asAId = `${id}-as-a`;
  const wantId = `${id}-want`;
  const soThatId = `${id}-so-that`;
  const priorityId = `${id}-priority`;
  const assigneeId = `${id}-assignee`;
  const dueDateId = `${id}-due-date`;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <label htmlFor={asAId} className="mb-1 block text-xs font-semibold text-zinc-600">
          Como
        </label>
        <input
          id={asAId}
          value={value.asA}
          onChange={(event) => onChange({ ...value, asA: event.target.value })}
          placeholder="Como usuario..."
          className={inputClass}
        />
      </div>
      <div>
        <label htmlFor={wantId} className="mb-1 block text-xs font-semibold text-zinc-600">
          Quiero
        </label>
        <textarea
          id={wantId}
          value={value.want}
          onChange={(event) => onChange({ ...value, want: event.target.value })}
          rows={2}
          className={`${inputClass} resize-none`}
        />
      </div>
      <div>
        <label htmlFor={soThatId} className="mb-1 block text-xs font-semibold text-zinc-600">
          Para
        </label>
        <textarea
          id={soThatId}
          value={value.soThat}
          onChange={(event) => onChange({ ...value, soThat: event.target.value })}
          rows={2}
          className={`${inputClass} resize-none`}
        />
      </div>
      <div>
        <label htmlFor={descriptionId} className="mb-1 block text-xs font-semibold text-zinc-600">
          Notas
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
            {selectedAssignee && !users.some((user) => user.id === selectedAssignee.id) ? (
              <option value={selectedAssignee.id}>{selectedAssignee.name} (inactivo)</option>
            ) : null}
            {users.filter((user) => user.active).map((user) => (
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
