import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, horizontalListSortingStrategy } from "@dnd-kit/sortable";
import { useEffect, useMemo, useRef, useState } from "react";
import { mockBoard } from "../data/mock";
import type { Board, Card, User } from "../types";
import { CardDetail } from "./CardDetail";
import type { CardDraft } from "./CardFields";
import { ColumnView } from "./ColumnView";
import { CreateCardDialog } from "./CreateCardDialog";

const STORAGE_KEY = "crm-board-v2";

function findColumn(board: Board, id: string) {
  return (
    board.columns.find(
      (column) => column.id === id || column.cards.some((card) => card.id === id),
    ) ?? null
  );
}

function findCard(board: Board, id: string) {
  for (const column of board.columns) {
    const card = column.cards.find((item) => item.id === id);
    if (card) return card;
  }
  return null;
}

function loadBoard(): Board {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Board;
  } catch {
    // corrupted storage: fall back to the mock board
  }
  return mockBoard;
}

export function BoardView({ users }: { users: User[] }) {
  const [board, setBoard] = useState<Board>(loadBoard);
  const [activeCard, setActiveCard] = useState<Card | null>(null);
  const [activeColumnId, setActiveColumnId] = useState<string | null>(null);
  const [detailCardId, setDetailCardId] = useState<string | null>(null);
  const [creatingTask, setCreatingTask] = useState(false);
  const [addingColumn, setAddingColumn] = useState(false);
  const [newColumnName, setNewColumnName] = useState("");
  // dnd-kit fires a click after a drag ends; this ref swallows that trailing
  // click so dropping does not also open interactive elements.
  const justDraggedRef = useRef(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const columnIds = useMemo(() => board.columns.map((column) => column.id), [board.columns]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(board));
    } catch {
      // storage unavailable: ignore during the mock stage
    }
  }, [board]);

  function handleDragStart(event: DragStartEvent) {
    if (event.active.data.current?.type === "column") {
      setActiveColumnId(String(event.active.id));
      return;
    }
    const column = findColumn(board, String(event.active.id));
    setActiveCard(column?.cards.find((card) => card.id === event.active.id) ?? null);
  }

  // Movement is applied on drop only: mutating items mid-drag (onDragOver) makes
  // dnd-kit's SortableContext re-measure while dragging and can loop ("Maximum
  // update depth exceeded") on fast cross-column drags.
  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    justDraggedRef.current = true;
    window.setTimeout(() => {
      justDraggedRef.current = false;
    }, 0);
    setActiveCard(null);
    setActiveColumnId(null);
    if (!over) return;

    if (active.data.current?.type === "column") {
      const draggedId = String(active.id);
      const overId = String(over.id);
      setBoard((prev) => {
        const overColumn = findColumn(prev, overId);
        if (!overColumn) return prev;
        const oldIndex = prev.columns.findIndex((column) => column.id === draggedId);
        const newIndex = prev.columns.findIndex((column) => column.id === overColumn.id);
        if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return prev;
        return { ...prev, columns: arrayMove(prev.columns, oldIndex, newIndex) };
      });
      return;
    }

    if (active.id === over.id) return;
    const activeId = String(active.id);
    const overId = String(over.id);

    setBoard((prev) => {
      const from = findColumn(prev, activeId);
      const to = findColumn(prev, overId);
      if (!from || !to) return prev;

      const card = from.cards.find((item) => item.id === activeId);
      if (!card) return prev;

      if (from.id === to.id) {
        const oldIndex = from.cards.findIndex((item) => item.id === activeId);
        const newIndex = from.cards.findIndex((item) => item.id === overId);
        if (oldIndex < 0 || newIndex < 0) return prev;
        return {
          ...prev,
          columns: prev.columns.map((column) =>
            column.id === from.id
              ? { ...column, cards: arrayMove(column.cards, oldIndex, newIndex) }
              : column,
          ),
        };
      }

      const targetIndex =
        overId === to.id
          ? to.cards.length
          : to.cards.findIndex((item) => item.id === overId);

      return {
        ...prev,
        columns: prev.columns.map((column) => {
          if (column.id === from.id) {
            return {
              ...column,
              cards: column.cards.filter((item) => item.id !== activeId),
            };
          }
          if (column.id === to.id) {
            const cards = [...column.cards];
            cards.splice(targetIndex < 0 ? cards.length : targetIndex, 0, card);
            return { ...column, cards };
          }
          return column;
        }),
      };
    });
  }

  function handleOpenCard(cardId: string) {
    if (justDraggedRef.current) return;
    setDetailCardId(cardId);
  }

  function handleUpdateCard(cardId: string, draft: CardDraft) {
    setBoard((prev) => ({
      ...prev,
      columns: prev.columns.map((column) => ({
        ...column,
        cards: column.cards.map((card) =>
          card.id === cardId ? { ...card, ...draft, title: draft.title.trim() } : card,
        ),
      })),
    }));
  }

  function handleCreateCard(draft: CardDraft) {
    setBoard((prev) => ({
      ...prev,
      columns: prev.columns.map((column, index) =>
        index === 0
          ? { ...column, cards: [...column.cards, { ...draft, id: crypto.randomUUID(), archived: false }] }
          : column,
      ),
    }));
  }

  function handleRenameColumn(columnId: string, name: string) {
    setBoard((prev) => ({
      ...prev,
      columns: prev.columns.map((column) =>
        column.id === columnId ? { ...column, name } : column,
      ),
    }));
  }

  function handleAddColumn(name: string) {
    setBoard((prev) => ({
      ...prev,
      columns: [...prev.columns, { id: crypto.randomUUID(), name, cards: [] }],
    }));
  }

  function handleArchiveCard(cardId: string) {
    setBoard((prev) => ({
      ...prev,
      columns: prev.columns.map((column) => ({
        ...column,
        cards: column.cards.map((card) =>
          card.id === cardId ? { ...card, archived: true } : card,
        ),
      })),
    }));
  }

  const activeAssignee: User | undefined = activeCard?.assigneeId
    ? users.find((user) => user.id === activeCard.assigneeId)
    : undefined;

  const activeColumn = activeColumnId
    ? (board.columns.find((column) => column.id === activeColumnId) ?? null)
    : null;

  const detailCard = detailCardId ? findCard(board, detailCardId) : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => {
        setActiveCard(null);
        setActiveColumnId(null);
      }}
    >
      <div className="mb-4 flex items-center justify-end">
        <button
          type="button"
          onClick={() => setCreatingTask(true)}
          className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          + Nueva tarea
        </button>
      </div>
      <div className="flex items-start gap-4 overflow-x-auto pb-6">
        <SortableContext items={columnIds} strategy={horizontalListSortingStrategy}>
          {board.columns.map((column) => (
            <ColumnView
              key={column.id}
              column={column}
              users={users}
              onOpenCard={handleOpenCard}
              onRename={handleRenameColumn}
            />
          ))}
        </SortableContext>
        {addingColumn ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const name = newColumnName.trim();
              if (!name) return;
              handleAddColumn(name);
              setNewColumnName("");
              setAddingColumn(false);
            }}
            className="w-72 shrink-0 rounded-xl bg-zinc-200/70 p-3"
          >
            <input
              autoFocus
              aria-label="Nombre de la nueva columna"
              placeholder="Nombre de la nueva columna"
              value={newColumnName}
              onChange={(event) => setNewColumnName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") {
                  setNewColumnName("");
                  setAddingColumn(false);
                }
              }}
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200"
            />
            <div className="mt-2 flex gap-2">
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Añadir
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewColumnName("");
                  setAddingColumn(false);
                }}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-zinc-600 hover:bg-zinc-100"
              >
                Cancelar
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setAddingColumn(true)}
            aria-label="Añadir columna"
            className="w-72 shrink-0 rounded-xl bg-zinc-200/40 p-3 text-left text-sm font-medium text-zinc-500 hover:bg-zinc-200/70"
          >
            + Añadir columna
          </button>
        )}
      </div>
      <DragOverlay>
        {activeCard ? (
          <div className="w-72 rotate-2 rounded-lg border border-zinc-200 bg-white p-3 shadow-lg">
            <p className="text-sm font-medium text-zinc-800">{activeCard.title}</p>
            <p className="mt-1 text-xs text-zinc-500">
              {activeAssignee ? activeAssignee.name : "Sin asignar"}
            </p>
          </div>
        ) : activeColumn ? (
          <div className="w-72 rounded-xl bg-zinc-200/90 p-3 shadow-lg">
            <p className="text-sm font-semibold text-zinc-700">{activeColumn.name}</p>
          </div>
        ) : null}
      </DragOverlay>
      {detailCard ? (
        <CardDetail
          key={detailCard.id}
          card={detailCard}
          users={users}
          onClose={() => setDetailCardId(null)}
          onSave={(draft) => {
            handleUpdateCard(detailCard.id, draft);
            setDetailCardId(null);
          }}
          onArchive={() => {
            handleArchiveCard(detailCard.id);
            setDetailCardId(null);
          }}
        />
      ) : null}
      {creatingTask ? (
        <CreateCardDialog
          users={users}
          onCreate={(draft) => {
            handleCreateCard(draft);
            setCreatingTask(false);
          }}
          onClose={() => setCreatingTask(false)}
        />
      ) : null}
    </DndContext>
  );
}
