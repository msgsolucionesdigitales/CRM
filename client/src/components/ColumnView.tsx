import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useMemo } from "react";
import type { Column, User } from "../types";
import { CardItem } from "./CardItem";

export function ColumnView({
  column,
  users,
  onOpenCard,
}: {
  column: Column;
  users: User[];
  onOpenCard: (cardId: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const usersById = new Map(users.map((user) => [user.id, user]));
  const cardIds = useMemo(() => column.cards.map((card) => card.id), [column.cards]);

  return (
    <section
      ref={setNodeRef}
      className={`flex w-72 shrink-0 flex-col rounded-xl bg-zinc-200/70 p-3 ${
        isOver ? "ring-2 ring-indigo-300" : ""
      }`}
    >
      <header className="mb-2 flex items-center justify-between px-1">
        <h2 className="text-sm font-semibold text-zinc-700">{column.name}</h2>
        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium text-zinc-500">
          {column.cards.length}
        </span>
      </header>
      <SortableContext items={cardIds} strategy={verticalListSortingStrategy}>
        <div className="flex min-h-24 flex-1 flex-col gap-2">
          {column.cards.map((card) => (
            <CardItem
              key={card.id}
              card={card}
              assignee={card.assigneeId ? usersById.get(card.assigneeId) : undefined}
              onOpen={onOpenCard}
            />
          ))}
        </div>
      </SortableContext>
    </section>
  );
}
