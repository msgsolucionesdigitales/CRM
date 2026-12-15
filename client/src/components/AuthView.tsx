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
  const [mode, setMode] = useState<"login" | "forgot" | "reset">(() =>
    !setupRequired && new URLSearchParams(window.location.search).has("resetToken") ? "reset" : "login",
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const canSubmit = mode === "forgot"
    ? email.trim().length > 0
    : mode === "reset"
      ? password.length >= 10
      : email.trim().length > 0 &&
        password.length > 0 &&
        (!setupRequired || (name.trim().length > 0 && password.length >= 10));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);

    try {
      if (mode === "forgot") {
        const result = await apiRequest<{ message: string }>("/api/auth/forgot-password", {
          method: "POST",
          body: { email },
        });
        setNotice(result.message);
      } else if (mode === "reset") {
        const token = new URLSearchParams(window.location.search).get("resetToken");
        if (!token) throw new Error("El enlace de recuperación no es válido o venció.");
        const result = await apiRequest<{ message: string }>("/api/auth/reset-password", {
          method: "POST",
          body: { token, password },
        });
        window.history.replaceState({}, "", window.location.pathname);
        setPassword("");
        setMode("login");
        setNotice(result.message);
      } else {
        const path = setupRequired ? "/api/auth/setup" : "/api/auth/login";
        const body = setupRequired ? { name, email, password } : { email, password };
        const result = await apiRequest<{ user: User }>(path, { method: "POST", body });
        onAuthenticated(result.user);
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "No se pudo completar la solicitud.");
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
            {setupRequired
              ? "Crear administrador"
              : mode === "forgot"
                ? "Recuperar contraseña"
                : mode === "reset"
                  ? "Crear una nueva contraseña"
                  : "Iniciar sesión"}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            {setupRequired
              ? "Configuración inicial disponible solo desde esta computadora."
              : mode === "forgot"
                ? "Te enviaremos un enlace si existe una cuenta activa con ese email."
                : mode === "reset"
                  ? "Elegí una contraseña nueva de al menos 10 caracteres."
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
        {mode !== "reset" ? (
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
        ) : null}
        {mode !== "forgot" ? (
          <label className="mb-4 block text-xs font-semibold text-zinc-600">
            Contraseña
            <input
              required
              minLength={setupRequired || mode === "reset" ? 10 : undefined}
              type="password"
              aria-label="Contraseña"
              autoComplete={setupRequired || mode === "reset" ? "new-password" : "current-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm font-normal text-zinc-900 outline-none focus:border-indigo-500"
            />
            {setupRequired || mode === "reset" ? <span className="mt-1 block font-normal text-zinc-500">Mínimo 10 caracteres.</span> : null}
          </label>
        ) : null}
        {notice ? (
          <p role="status" className="mb-4 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            {notice}
          </p>
        ) : null}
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
          {submitting
            ? "Un momento…"
            : mode === "forgot"
              ? "Enviar instrucciones"
              : mode === "reset"
                ? "Guardar contraseña"
                : setupRequired
                  ? "Crear cuenta"
                  : "Ingresar"}
        </button>
        {!setupRequired ? (
          <div className="mt-4 text-center">
            {mode === "login" ? (
              <button
                type="button"
                onClick={() => { setError(null); setNotice(null); setMode("forgot"); }}
                className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
              >
                ¿Olvidaste tu contraseña?
              </button>
            ) : mode === "forgot" ? (
              <button
                type="button"
                onClick={() => { setError(null); setNotice(null); setMode("login"); }}
                className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
              >
                Volver a iniciar sesión
              </button>
            ) : null}
          </div>
        ) : null}
      </form>
    </main>
  );
}
