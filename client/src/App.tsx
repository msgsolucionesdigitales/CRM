import { useCallback, useEffect, useState } from "react";
import { AuthView } from "./components/AuthView";
import { BoardView } from "./components/BoardView";
import type { UserDraft } from "./components/CreateUserDialog";
import { ProjectsView } from "./components/ProjectsView";
import { UsersView } from "./components/UsersView";
import { apiRequest, ApiRequestError } from "./lib/api";
import type { Project, Role, User } from "./types";

type View = "projects" | "users";
type AuthState = "loading" | "setup" | "signed-out" | "signed-in" | "unavailable";

export default function App() {
  const [view, setView] = useState<View>("projects");
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [user, setUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [usersError, setUsersError] = useState<string | null>(null);
  const [startupError, setStartupError] = useState<string | null>(null);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [usersRetryCount, setUsersRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function checkSession() {
      setAuthState("loading");
      setStartupError(null);
      try {
        const status = await apiRequest<{ setupRequired: boolean }>("/api/auth/setup-status");
        if (status.setupRequired) {
          if (!cancelled) setAuthState("setup");
          return;
        }

        try {
          const result = await apiRequest<{ user: User }>("/api/auth/me");
          if (!cancelled) {
            setUser(result.user);
            setAuthState("signed-in");
          }
        } catch (error) {
          if (error instanceof ApiRequestError && error.status === 401) {
            if (!cancelled) {
              setUser(null);
              setAuthState("signed-out");
            }
            return;
          }
          throw error;
        }
      } catch (error) {
        if (!cancelled) {
          setStartupError(error instanceof Error ? error.message : "No se pudo conectar con el servidor.");
          setAuthState("unavailable");
        }
      }
    }

    void checkSession();
    return () => {
      cancelled = true;
    };
  }, [retryCount]);

  useEffect(() => {
    if (!user || authState !== "signed-in") return;
    let cancelled = false;
    apiRequest<User[]>("/api/users")
      .then((loadedUsers) => {
        if (!cancelled) setUsers(loadedUsers);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          if (error instanceof ApiRequestError && error.status === 401) {
            setUser(null);
            setAuthState("signed-out");
          } else {
            setUsersError(error instanceof Error ? error.message : "No se pudo cargar el equipo.");
          }
        }
      })

    return () => {
      cancelled = true;
    };
  }, [authState, user, usersRetryCount]);

  async function handleCreateUser(draft: UserDraft) {
    try {
      const created = await apiRequest<User>("/api/users", { method: "POST", body: draft });
      setUsers((previous) => [...previous, created]);
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) handleExpiredSession();
      throw error;
    }
  }

  async function handleUpdateUser(userId: string, patch: { role?: Role; active?: boolean }) {
    try {
      const updated = await apiRequest<User>(`/api/users/${userId}`, { method: "PATCH", body: patch });
      setUsers((previous) => previous.map((item) => item.id === updated.id ? updated : item));
      if (userId === user?.id) {
        if (!updated.active) {
          handleExpiredSession();
        } else {
          setUser(updated);
          if (updated.role !== "admin") {
            setView("projects");
            setSelectedProject(null);
          }
        }
      }
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) handleExpiredSession();
      throw error;
    }
  }

  const handleExpiredSession = useCallback(() => {
    setUser(null);
    setUsers([]);
    setView("projects");
    setSelectedProject(null);
    setAuthState("signed-out");
  }, []);

  async function handleLogout() {
    setLogoutError(null);
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      setUser(null);
      setUsers([]);
      setView("projects");
      setSelectedProject(null);
      setAuthState("signed-out");
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "No se pudo cerrar la sesión.");
    }
  }

  if (authState === "loading") {
    return <main className="grid min-h-screen place-items-center bg-zinc-100 text-sm text-zinc-500">Conectando…</main>;
  }

  if (authState === "setup" || authState === "signed-out") {
    return (
      <AuthView
        setupRequired={authState === "setup"}
        onAuthenticated={(authenticatedUser) => {
          setUsers([]);
          setUsersError(null);
          setUser(authenticatedUser);
          setAuthState("signed-in");
        }}
      />
    );
  }

  if (authState === "unavailable") {
    return (
      <main className="grid min-h-screen place-items-center bg-zinc-100 p-4">
        <div role="alert" className="max-w-md rounded-xl border border-red-200 bg-white p-5 text-sm text-red-800">
          <p>No se pudo iniciar el CRM: {startupError}</p>
          <button
            type="button"
            onClick={() => setRetryCount((count) => count + 1)}
            className="mt-3 rounded-lg bg-red-700 px-3 py-1.5 font-semibold text-white hover:bg-red-800"
          >
            Reintentar
          </button>
        </div>
      </main>
    );
  }

  if (!user) return null;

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
                onClick={() => {
                  setView("projects");
                  setSelectedProject(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                  view === "projects" ? "bg-zinc-100 text-zinc-900" : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                Proyectos
              </button>
              {user.role === "admin" ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProject(null);
                    setView("users");
                  }}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                    view === "users" ? "bg-zinc-100 text-zinc-900" : "text-zinc-500 hover:text-zinc-800"
                  }`}
                >
                  Usuarios
                </button>
              ) : null}
            </nav>
          </div>
          <div className="flex items-center gap-3 text-xs text-zinc-500">
            <span>{user.name} · {user.role === "admin" ? "Admin" : "Miembro"}</span>
            {logoutError ? <span role="alert" className="text-red-700">{logoutError}</span> : null}
            <button type="button" onClick={() => void handleLogout()} className="font-medium hover:text-zinc-900">
              Salir
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-6 py-6">
        {view === "projects" && selectedProject ? (
          <BoardView
            key={selectedProject.id}
            projectId={selectedProject.id}
            users={users}
            currentUser={user}
            onBack={() => setSelectedProject(null)}
            onUnauthenticated={handleExpiredSession}
          />
        ) : view === "projects" ? (
          <ProjectsView
            role={user.role}
            onOpenProject={setSelectedProject}
            onUnauthenticated={handleExpiredSession}
          />
        ) : users.length === 0 && !usersError ? (
          <p role="status" className="text-sm text-zinc-500">Cargando usuarios…</p>
        ) : usersError ? (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p>{usersError}</p>
            <button
              type="button"
              onClick={() => {
                setUsersError(null);
                setUsersRetryCount((count) => count + 1);
              }}
              className="mt-2 font-semibold underline"
            >
              Reintentar
            </button>
          </div>
        ) : (
          <UsersView users={users} onCreateUser={handleCreateUser} onUpdateUser={handleUpdateUser} />
        )}
      </main>
    </div>
  );
}
