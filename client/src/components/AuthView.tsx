import { useState, type FormEvent } from "react";
import { apiRequest } from "../lib/api";
import type { User } from "../types";

export function AuthView({
  setupRequired,
  onAuthenticated,
}: {
  setupRequired: boolean;
  onAuthenticated: (user: User) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const canSubmit =
    email.trim().length > 0 &&
    password.length > 0 &&
    (!setupRequired || (name.trim().length > 0 && password.length >= 10));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const path = setupRequired ? "/api/auth/setup" : "/api/auth/login";
      const body = setupRequired ? { name, email, password } : { email, password };
      const result = await apiRequest<{ user: User }>(path, { method: "POST", body });
      onAuthenticated(result.user);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "No se pudo iniciar sesión.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-zinc-100 p-4">
      <form onSubmit={submit} className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="mb-6">
          <span className="grid size-9 place-items-center rounded-lg bg-indigo-600 text-sm font-bold text-white">
            C
          </span>
          <h1 className="mt-4 text-lg font-semibold text-zinc-900">
            {setupRequired ? "Crear administrador" : "Iniciar sesión"}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {setupRequired
              ? "Configuración inicial disponible solo desde esta computadora."
              : "Ingresá con tu cuenta del equipo."}
          </p>
        </div>
        {setupRequired ? (
          <label className="mb-4 block text-xs font-semibold text-zinc-600">
            Nombre
            <input
              required
              maxLength={120}
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-normal text-zinc-900 outline-none focus:border-indigo-500"
            />
          </label>
        ) : null}
        <label className="mb-4 block text-xs font-semibold text-zinc-600">
          Email
          <input
            required
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-normal text-zinc-900 outline-none focus:border-indigo-500"
          />
        </label>
        <label className="mb-4 block text-xs font-semibold text-zinc-600">
          Contraseña
          <input
            required
            minLength={setupRequired ? 10 : undefined}
            type="password"
            aria-label="Contraseña"
            autoComplete={setupRequired ? "new-password" : "current-password"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-normal text-zinc-900 outline-none focus:border-indigo-500"
          />
          {setupRequired ? <span className="mt-1 block font-normal text-zinc-500">Mínimo 10 caracteres.</span> : null}
        </label>
        {error ? (
          <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={submitting || !canSubmit}
          className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {submitting ? "Un momento…" : setupRequired ? "Crear cuenta" : "Ingresar"}
        </button>
      </form>
    </main>
  );
}
