import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { priorityLabels } from "../lib/labels";
import type { Card, User } from "../types";

const priorityStyles = {
  high: "bg-red-100 text-red-700",
  medium: "bg-amber-100 text-amber-700",
  low: "bg-emerald-100 text-emerald-700",
} as const;

function formatDueDate(iso: string) {
  return new Intl.DateTimeFormat("es", { day: "numeric", month: "short" }).format(
    new Date(`${iso}T00:00:00`),
  );
}

export function CardItem({
  card,
  assignee,
  assigneeName,
  onOpen,
}: {
  card: Card;
  assignee?: User;
  assigneeName?: string;
  onOpen?: (cardId: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id, data: { type: "card" } });

  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      onClick={() => onOpen?.(card.id)}
      className={`cursor-grab touch-none rounded-lg border border-zinc-200 bg-white p-3 shadow-sm active:cursor-grabbing ${
        isDragging ? "opacity-40" : ""
      }`}
    >
      <p className="mb-1 text-[11px] font-semibold text-indigo-600">{card.storyCode}</p>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-zinc-800">{card.title}</p>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${priorityStyles[card.priority]}`}
        >
          {priorityLabels[card.priority]}
        </span>
      </div>
      {card.description ? (
        <p className="mt-1 line-clamp-2 text-xs text-zinc-500">{card.description}</p>
      ) : null}
      <footer className="mt-2 flex items-center justify-between">
        <span className="text-[11px] text-zinc-400">
          {card.dueDate ? `Vence ${formatDueDate(card.dueDate)}` : "Sin fecha"}
        </span>
        {assignee || assigneeName ? (
          <span
            title={assignee?.name ?? assigneeName}
            className="grid size-6 place-items-center rounded-full bg-indigo-600 text-[10px] font-bold text-white"
          >
            {(assignee?.name ?? assigneeName ?? "").slice(0, 2).toUpperCase()}
          </span>
        ) : null}
      </footer>
    </article>
  );
}
