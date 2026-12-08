import { useEffect, useState } from "react";
import { BoardView } from "./components/BoardView";
import type { UserDraft } from "./components/CreateUserDialog";
import { UsersView } from "./components/UsersView";
import { users as mockUsers } from "./data/mock";
import type { Role, User } from "./types";

const USERS_KEY = "crm-users-v1";

type View = "board" | "users";

function loadUsers(): User[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (raw) return JSON.parse(raw) as User[];
  } catch {
    // corrupted storage: fall back to the mock users
  }
  return mockUsers;
}

export default function App() {
  const [view, setView] = useState<View>("board");
  const [users, setUsers] = useState<User[]>(loadUsers);

  useEffect(() => {
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    } catch {
      // storage unavailable: ignore during the mock stage
    }
  }, [users]);

  function handleCreateUser(draft: UserDraft) {
    // The password is only collected for the future API call; the mock never stores it.
    setUsers((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        name: draft.name,
        email: draft.email,
        role: draft.role,
        active: true,
      },
    ]);
  }

  function handleUpdateUser(userId: string, patch: { role?: Role; active?: boolean }) {
    setUsers((prev) =>
      prev.map((user) => (user.id === userId ? { ...user, ...patch } : user)),
    );
  }

  return (
    <div className="min-h-screen bg-zinc-100">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-3">
            <span className="grid size-8 place-items-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
              C
            </span>
            <div>
              <h1 className="text-sm font-semibold text-zinc-900">CRM</h1>
              <p className="text-xs text-zinc-500">Equipo Tecnoros</p>
            </div>
            <nav className="ml-6 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setView("board")}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                  view === "board"
                    ? "bg-zinc-100 text-zinc-900"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                Tablero
              </button>
              <button
                type="button"
                onClick={() => setView("users")}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                  view === "users"
                    ? "bg-zinc-100 text-zinc-900"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                Usuarios
              </button>
            </nav>
          </div>
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <span className="grid size-7 place-items-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
              SO
            </span>
            <span>Sofi · Admin</span>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-6">
        {view === "board" ? (
          <BoardView users={users} />
        ) : (
          <UsersView users={users} onCreateUser={handleCreateUser} onUpdateUser={handleUpdateUser} />
        )}
      </main>
    </div>
  );
}
