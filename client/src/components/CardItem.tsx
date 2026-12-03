import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Card, User } from "../types";

const priorityStyles = {
  high: "bg-red-100 text-red-700",
  medium: "bg-amber-100 text-amber-700",
  low: "bg-emerald-100 text-emerald-700",
} as const;

const priorityLabels = {
  high: "Alta",
  medium: "Media",
  low: "Baja",
} as const;

export function CardItem({ card, assignee }: { card: Card; assignee?: User }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: card.id });

  return (
    <article
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
      className={`cursor-grab touch-none rounded-lg border border-zinc-200 bg-white p-3 shadow-sm active:cursor-grabbing ${
        isDragging ? "opacity-40" : ""
      }`}
    >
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
          {card.dueDate ? `Vence ${card.dueDate}` : "Sin fecha"}
        </span>
        {assignee ? (
          <span
            title={assignee.name}
            className="grid size-6 place-items-center rounded-full bg-indigo-600 text-[10px] font-bold text-white"
          >
            {assignee.name.slice(0, 2).toUpperCase()}
          </span>
        ) : null}
      </footer>
    </article>
  );
}
