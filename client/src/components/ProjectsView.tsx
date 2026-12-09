import { useEffect, useState } from "react";
import { apiRequest, ApiRequestError } from "../lib/api";
import type { Project, Role } from "../types";
import { CreateProjectDialog, type ProjectDraft } from "./CreateProjectDialog";

export function ProjectsView({
  role,
  onOpenProject,
  onUnauthenticated,
}: {
  role: Role;
  onOpenProject: (project: Project) => void;
  onUnauthenticated: () => void;
}) {
  const [projects, setProjects] = useState<Project[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    apiRequest<Project[]>("/api/projects")
      .then((loadedProjects) => {
        if (!cancelled) setProjects(loadedProjects);
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        if (loadError instanceof ApiRequestError && loadError.status === 401) {
          onUnauthenticated();
        } else {
          setError(loadError instanceof Error ? loadError.message : "No se pudieron cargar los proyectos.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [onUnauthenticated, retryCount]);

  async function createProject(draft: ProjectDraft) {
    try {
      const project = await apiRequest<Project>("/api/projects", { method: "POST", body: draft });
      setProjects((current) => [...current, project]);
      setCreating(false);
    } catch (createError) {
      if (createError instanceof ApiRequestError && createError.status === 401) onUnauthenticated();
      throw createError;
    }
  }

  return (
    <section>
      <header className="mb-5 flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-zinc-900">Proyectos</h2>
          <p className="mt-1 text-sm text-zinc-500">Avance calculado a partir de las historias completadas.</p>
        </div>
        {role === "admin" ? (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            + Nuevo proyecto
          </button>
        ) : null}
      </header>
      {error ? (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p>No se pudieron cargar los proyectos: {error}</p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setProjects([]);
              setLoading(true);
              setRetryCount((count) => count + 1);
            }}
            className="mt-3 font-semibold underline"
          >
            Reintentar
          </button>
        </div>
      ) : loading ? (
        <p role="status" className="text-sm text-zinc-500">Cargando proyectos…</p>
      ) : projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-8 text-center">
          <p className="text-sm font-medium text-zinc-700">Todavía no hay proyectos.</p>
          {role === "admin" ? <p className="mt-1 text-xs text-zinc-500">Creá un proyecto para empezar.</p> : null}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <button
              key={project.id}
              type="button"
              onClick={() => onOpenProject(project)}
              className="rounded-xl border border-zinc-200 bg-white p-4 text-left shadow-sm transition hover:border-indigo-300 hover:shadow"
            >
              <span className="text-xs font-semibold text-indigo-600">{project.code}</span>
              <h3 className="mt-1 text-base font-semibold text-zinc-900">{project.name}</h3>
              {project.description ? (
                <p className="mt-1 line-clamp-2 text-sm text-zinc-500">{project.description}</p>
              ) : null}
              <div className="mt-4 flex items-center justify-between text-xs text-zinc-500">
                <span>{project.completedStories} de {project.totalStories} historias completadas</span>
                <span className="font-semibold text-zinc-700">{project.progress}%</span>
              </div>
              <div
                className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-100"
                role="progressbar"
                aria-label={`Avance de ${project.name}`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={project.progress}
              >
                <div
                  className="h-full rounded-full bg-indigo-600 transition-all"
                  style={{ width: `${project.progress}%` }}
                />
              </div>
            </button>
          ))}
        </div>
      )}
      {creating ? (
        <CreateProjectDialog onCreate={createProject} onClose={() => setCreating(false)} />
      ) : null}
    </section>
  );
}
