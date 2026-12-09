import { useDndContext } from "@dnd-kit/core";
import { SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useMemo, useRef, useState } from "react";
import type { Column, User } from "../types";
import { CardItem } from "./CardItem";

export function ColumnView({
  column,
  users,
  canManageColumns,
  onOpenCard,
  onRename,
}: {
  column: Column;
  users: User[];
  canManageColumns: boolean;
  onOpenCard: (cardId: string) => void;
  onRename: (columnId: string, name: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: column.id,
    data: { type: "column" },
    disabled: !canManageColumns,
  });
  const { active, over } = useDndContext();
  const draggingColumn = active?.data.current?.type === "column";
  const isCardOver =
    active?.data.current?.type === "card" &&
    (over?.id === column.id || column.cards.some((card) => card.id === over?.id));

  const usersById = new Map(users.map((user) => [user.id, user]));
  const visibleCards = useMemo(() => column.cards.filter((card) => !card.archived), [column.cards]);
  const cardIds = useMemo(() => visibleCards.map((card) => card.id), [visibleCards]);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(column.name);
  const skipBlurCommitRef = useRef(false);

  function startRename() {
    skipBlurCommitRef.current = false;
    setNameDraft(column.name);
    setEditingName(true);
  }

  function commitRename() {
    if (skipBlurCommitRef.current) {
      skipBlurCommitRef.current = false;
      return;
    }
    const name = nameDraft.trim();
    if (name && name !== column.name) onRename(column.id, name);
    setEditingName(false);
  }

  function cancelRename() {
    skipBlurCommitRef.current = true;
    setEditingName(false);
  }

  return (
    <section
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex w-72 shrink-0 flex-col rounded-xl bg-zinc-200/70 p-3 ${
        isDragging ? "opacity-40" : isCardOver ? "ring-2 ring-indigo-300" : ""
      }`}
    >
      <header className="mb-2 flex items-center gap-2 px-1">
        {canManageColumns ? (
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Mover columna ${column.name}`}
            className="cursor-grab rounded px-1 py-0.5 text-xs text-zinc-400 hover:bg-zinc-300/50 hover:text-zinc-600 active:cursor-grabbing"
          >
            ⠿
          </button>
        ) : null}
        {editingName ? (
          <input
            autoFocus
            aria-label="Nombre de la columna"
            value={nameDraft}
            onChange={(event) => setNameDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") commitRename();
              if (event.key === "Escape") cancelRename();
            }}
            onBlur={commitRename}
            className="min-w-0 flex-1 rounded border border-indigo-300 bg-white px-1.5 py-0.5 text-sm outline-none"
          />
        ) : (
          <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-zinc-700">
            {canManageColumns ? (
              <button type="button" onClick={startRename} className="max-w-full truncate text-left">
                {column.name}
              </button>
            ) : column.name}
          </h2>
        )}
        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-zinc-500">
          {visibleCards.length}
        </span>
      </header>
      <SortableContext
        items={cardIds}
        strategy={verticalListSortingStrategy}
        disabled={draggingColumn}
      >
        <div className="flex min-h-24 flex-1 flex-col gap-2">
          {visibleCards.map((card) => (
            <CardItem
              key={card.id}
              card={card}
              assignee={card.assigneeId ? usersById.get(card.assigneeId) : undefined}
              assigneeName={card.assignee?.name}
              onOpen={onOpenCard}
            />
          ))}
        </div>
      </SortableContext>
    </section>
  );
}
