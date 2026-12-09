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
import type { Board, Card, User } from "../types";
import { apiRequest, ApiRequestError } from "../lib/api";
import { CardDetail } from "./CardDetail";
import type { CardDraft } from "./CardFields";
import { ColumnView } from "./ColumnView";
import { CreateCardDialog } from "./CreateCardDialog";

const ignoreUnauthenticated = () => {};

function isBoard(value: unknown): value is Board {
  if (!value || typeof value !== "object") return false;
  const board = value as Record<string, unknown>;
  if (
    typeof board.id !== "string" ||
    typeof board.name !== "string" ||
    typeof board.projectId !== "string" ||
    typeof board.projectCode !== "string" ||
    typeof board.projectName !== "string" ||
    !Array.isArray(board.columns)
  ) {
    return false;
  }

  return board.columns.every((column: unknown) => {
    if (!column || typeof column !== "object") return false;
    const item = column as Record<string, unknown>;
    if (    typeof item.id !== "string" ||
    typeof item.name !== "string" ||
    ![null, "todo", "in_progress", "done"].includes(item.stage as string | null) ||
    !Array.isArray(item.cards)) {
      return false;
    }

    return item.cards.every((card: unknown) => {
      if (!card || typeof card !== "object") return false;
      const task = card as Record<string, unknown>;
      return (
        typeof task.id === "string" &&
        typeof task.storyNumber === "number" &&
        typeof task.storyCode === "string" &&
        typeof task.title === "string" &&
        typeof task.description === "string" &&
        typeof task.asA === "string" &&
        typeof task.want === "string" &&
        typeof task.soThat === "string" &&
        (task.priority === "low" || task.priority === "medium" || task.priority === "high") &&
        (typeof task.assigneeId === "string" || task.assigneeId === null) &&
        (typeof task.dueDate === "string" || task.dueDate === null) &&
        typeof task.archived === "boolean"
      );
    });
  });
}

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

async function fetchBoard(projectId: string): Promise<Board> {
  const response = await fetch(`/api/projects/${projectId}/board`);
  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      payload && typeof payload === "object" && "message" in payload &&
      typeof payload.message === "string"
        ? payload.message
        : `La API respondió con el estado ${response.status}.`;
    throw new ApiRequestError(message, response.status);
  }

  if (!isBoard(payload)) {
    throw new Error("La API devolvió un tablero con formato inválido.");
  }

  return payload;
}

export function BoardView({
  projectId,
  users,
  currentUser,
  onBack,
  onUnauthenticated = ignoreUnauthenticated,
}: {
  projectId: string;
  users: User[];
  currentUser: User;
  onBack: () => void;
  onUnauthenticated?: () => void;
}) {
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    fetchBoard(projectId)
      .then((loadedBoard) => {
        if (!cancelled) setBoard(loadedBoard);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          if (loadError instanceof ApiRequestError && loadError.status === 401) {
            onUnauthenticated();
          } else {
            setError(
              loadError instanceof Error
                ? loadError.message
                : "No se pudo cargar el tablero.",
            );
          }
        }
      });

    return () => {
      cancelled = true;
    };
  }, [projectId, retryCount, onUnauthenticated]);

  if (error) {
    return (
      <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
        <p>No se pudo cargar el tablero: {error}</p>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setRetryCount((count) => count + 1);
          }}
          className="mt-3 rounded-lg bg-red-700 px-3 py-1.5 font-semibold text-white hover:bg-red-800"
        >
          Reintentar
        </button>
      </div>
    );
  }

  if (!board) {
    return (
      <p role="status" className="text-sm text-zinc-500">
        Cargando tablero…
      </p>
    );
  }

  return (
    <LoadedBoardView
      initialBoard={board}
      projectId={projectId}
      users={users}
      currentUser={currentUser}
      onBack={onBack}
      onUnauthenticated={onUnauthenticated}
    />
  );
}

function LoadedBoardView({
  initialBoard,
  projectId,
  users,
  currentUser,
  onBack,
  onUnauthenticated,
}: {
  initialBoard: Board;
  projectId: string;
  users: User[];
  currentUser: User;
  onBack: () => void;
  onUnauthenticated: () => void;
}) {
  const [board, setBoard] = useState<Board>(initialBoard);
  const [mutationError, setMutationError] = useState<string | null>(null);
  const [activeCard, setActiveCard] = useState<Card | null>(null);
  const [activeColumnId, setActiveColumnId] = useState<string | null>(null);
  const [detailCardId, setDetailCardId] = useState<string | null>(null);
  const [creatingTask, setCreatingTask] = useState(false);
  const [addingColumn, setAddingColumn] = useState(false);
  const [newColumnName, setNewColumnName] = useState("");
  // dnd-kit fires a click after a drag ends; this ref swallows that trailing
  // click so dropping does not also open interactive elements.
  const justDraggedRef = useRef(false);
  const isAdmin = currentUser.role === "admin";

  async function recoverFromMutation(error: unknown) {
    const message = error instanceof Error ? error.message : "No se pudo guardar el cambio.";
    try {
      setBoard(await fetchBoard(projectId));
      setMutationError(message);
    } catch (refreshError) {
      if (refreshError instanceof ApiRequestError && refreshError.status === 401) {
        onUnauthenticated();
        return;
      }
      const refreshMessage = refreshError instanceof Error
        ? refreshError.message
        : "No se pudo volver a cargar el tablero.";
      setMutationError(`${message} ${refreshMessage}`);
    }
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const columnIds = useMemo(() => board.columns.map((column) => column.id), [board.columns]);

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
  async function handleDragEnd(event: DragEndEvent) {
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
      if (!isAdmin) return;
      const oldIndex = board.columns.findIndex((column) => column.id === draggedId);
      const newIndex = board.columns.findIndex((column) => column.id === overId);
      if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return;
      const columns = arrayMove(board.columns, oldIndex, newIndex);
      setBoard({ ...board, columns });
      try {
        await apiRequest("/api/columns/reorder", {
          method: "PATCH",
          body: { projectId, order: columns.map((column) => column.id) },
        });
        setMutationError(null);
      } catch (error) {
        await recoverFromMutation(error);
      }
      return;
    }

    if (active.id === over.id) return;
    const activeId = String(active.id);
    const overId = String(over.id);
    const from = findColumn(board, activeId);
    const to = findColumn(board, overId);
    if (!from || !to) return;
    const card = from.cards.find((item) => item.id === activeId);
    if (!card) return;

    let columns: Board["columns"];
    if (from.id === to.id) {
      const oldIndex = from.cards.findIndex((item) => item.id === activeId);
      const newIndex = from.cards.findIndex((item) => item.id === overId);
      if (oldIndex < 0 || newIndex < 0) return;
      columns = board.columns.map((column) =>
        column.id === from.id
          ? { ...column, cards: arrayMove(column.cards, oldIndex, newIndex) }
          : column,
      );
    } else {
      const targetIndex = overId === to.id
        ? to.cards.length
        : to.cards.findIndex((item) => item.id === overId);
      columns = board.columns.map((column) => {
        if (column.id === from.id) {
          return { ...column, cards: column.cards.filter((item) => item.id !== activeId) };
        }
        if (column.id === to.id) {
          const cards = [...column.cards];
          cards.splice(targetIndex < 0 ? cards.length : targetIndex, 0, card);
          return { ...column, cards };
        }
        return column;
      });
    }

    const nextBoard = { ...board, columns };
    setBoard(nextBoard);
    const destination = columns.find((column) => column.cards.some((item) => item.id === activeId));
    const position = destination?.cards.findIndex((item) => item.id === activeId) ?? -1;
    if (!destination || position < 0) return;
    try {
      await apiRequest(`/api/cards/${activeId}/move`, {
        method: "PATCH",
        body: { columnId: destination.id, position },
      });
      setMutationError(null);
    } catch (error) {
      await recoverFromMutation(error);
    }
  }

  function handleOpenCard(cardId: string) {
    if (justDraggedRef.current) return;
    setDetailCardId(cardId);
  }

  async function handleUpdateCard(cardId: string, draft: CardDraft) {
    try {
      const updated = await apiRequest<Card>(`/api/cards/${cardId}`, {
        method: "PATCH",
        body: draft,
      });
      setBoard((prev) => ({
        ...prev,
        columns: prev.columns.map((column) => ({
          ...column,
          cards: column.cards.map((card) => card.id === cardId ? updated : card),
        })),
      }));
      setMutationError(null);
    } catch (error) {
      await recoverFromMutation(error);
      throw error;
    }
  }

  async function handleCreateCard(draft: CardDraft) {
    const firstColumn = board.columns[0];
    if (!firstColumn) throw new Error("Creá una columna antes de agregar tareas.");
    try {
      const created = await apiRequest<Card>("/api/cards", {
        method: "POST",
        body: { ...draft, title: draft.want, projectId, columnId: firstColumn.id },
      });
      setBoard((prev) => ({
        ...prev,
        columns: prev.columns.map((column) =>
          column.id === firstColumn.id ? { ...column, cards: [...column.cards, created] } : column,
        ),
      }));
      setMutationError(null);
    } catch (error) {
      await recoverFromMutation(error);
      throw error;
    }
  }

  async function handleRenameColumn(columnId: string, name: string) {
    try {
      const updated = await apiRequest<{ id: string; name: string }>(`/api/columns/${columnId}`, {
        method: "PATCH",
        body: { name },
      });
      setBoard((prev) => ({
        ...prev,
        columns: prev.columns.map((column) =>
          column.id === columnId ? { ...column, name: updated.name } : column,
        ),
      }));
      setMutationError(null);
    } catch (error) {
      await recoverFromMutation(error);
    }
  }

  async function handleAddColumn(name: string) {
    try {
      const column = await apiRequest<Board["columns"][number]>("/api/columns", {
        method: "POST",
        body: { projectId, name },
      });
      setBoard((prev) => ({ ...prev, columns: [...prev.columns, column] }));
      setMutationError(null);
    } catch (error) {
      await recoverFromMutation(error);
      throw error;
    }
  }

  async function handleArchiveCard(cardId: string) {
    try {
      await apiRequest(`/api/cards/${cardId}/archive`, { method: "POST" });
      setBoard((prev) => ({
        ...prev,
        columns: prev.columns.map((column) => ({
          ...column,
          cards: column.cards.filter((card) => card.id !== cardId),
        })),
      }));
      setMutationError(null);
    } catch (error) {
      await recoverFromMutation(error);
      throw error;
    }
  }

  const activeAssignee: User | undefined = activeCard?.assigneeId
    ? users.find((user) => user.id === activeCard.assigneeId)
    : undefined;
  const activeAssigneeName = activeAssignee?.name ?? activeCard?.assignee?.name ?? "Sin asignar";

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
      {mutationError ? (
        <div role="alert" className="mb-4 flex items-center justify-between rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <span>{mutationError}</span>
          <button type="button" onClick={() => setMutationError(null)} className="ml-4 font-semibold">
            Cerrar
          </button>
        </div>
      ) : null}
      <div className="mb-4 flex items-center justify-between">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-2 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
          >
            ← Proyectos
          </button>
          <h2 className="text-xl font-semibold text-zinc-900">{board.projectName}</h2>
          <p className="text-xs text-zinc-500">{board.projectCode} · Historias de usuario</p>
        </div>
        {isAdmin ? (
          <button
            type="button"
            onClick={() => setCreatingTask(true)}
            disabled={board.columns.length === 0}
            className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            + Nueva historia
          </button>
        ) : null}
      </div>
      <div className="flex items-start gap-4 overflow-x-auto pb-6">
        <SortableContext items={columnIds} strategy={horizontalListSortingStrategy}>
          {board.columns.map((column) => (
            <ColumnView
              key={column.id}
              column={column}
              users={users}
              canManageColumns={isAdmin}
              onOpenCard={handleOpenCard}
              onRename={handleRenameColumn}
            />
          ))}
        </SortableContext>
        {isAdmin && addingColumn ? (
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              const name = newColumnName.trim();
              if (!name) return;
              try {
                await handleAddColumn(name);
                setNewColumnName("");
                setAddingColumn(false);
              } catch {
                // The shared board error is shown above; keep the input for correction/retry.
              }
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
        ) : isAdmin ? (
          <button
            type="button"
            onClick={() => setAddingColumn(true)}
            aria-label="Añadir columna"
            className="w-72 shrink-0 rounded-xl bg-zinc-200/40 p-3 text-left text-sm font-medium text-zinc-500 hover:bg-zinc-200/70"
          >
            + Añadir columna
          </button>
        ) : null}
      </div>
      <DragOverlay>
        {activeCard ? (
          <div className="w-72 rotate-2 rounded-lg border border-zinc-200 bg-white p-3 shadow-lg">
            <p className="text-sm font-medium text-zinc-800">{activeCard.title}</p>
            <p className="mt-1 text-xs text-zinc-500">
              {activeAssigneeName}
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
          onSave={async (draft) => {
            await handleUpdateCard(detailCard.id, draft);
            setDetailCardId(null);
          }}
          onArchive={isAdmin ? async () => {
            await handleArchiveCard(detailCard.id);
            setDetailCardId(null);
          } : undefined}
        />
      ) : null}
      {creatingTask ? (
        <CreateCardDialog
          users={users}
          onCreate={async (draft) => {
            await handleCreateCard(draft);
            setCreatingTask(false);
          }}
          onClose={() => setCreatingTask(false)}
        />
      ) : null}
    </DndContext>
  );
}
