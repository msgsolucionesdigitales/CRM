import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthView } from "./AuthView";

const admin = {
  id: "admin-id",
  name: "Sofi",
  email: "sofi@example.com",
  role: "admin" as const,
  active: true,
};

function apiResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe("AuthView", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState({}, "", "/");
  });

  it("logs in and passes the authenticated user to the app", async () => {
    const fetchMock = vi.fn().mockResolvedValue(apiResponse({ user: admin }));
    vi.stubGlobal("fetch", fetchMock);
    const onAuthenticated = vi.fn();
    const user = userEvent.setup();

    render(<AuthView setupRequired={false} onAuthenticated={onAuthenticated} />);
    await user.type(screen.getByLabelText("Email"), admin.email);
    await user.type(screen.getByLabelText("Contraseña"), "correct horse battery staple");
    await user.click(screen.getByRole("button", { name: "Ingresar" }));

    expect(fetchMock).toHaveBeenCalledWith("/api/auth/login", expect.objectContaining({
      method: "POST",
      credentials: "same-origin",
      body: JSON.stringify({ email: admin.email, password: "correct horse battery staple" }),
    }));
    expect(onAuthenticated).toHaveBeenCalledWith(admin);
  });

  it("shows setup errors and requires a strong initial password", async () => {
    const fetchMock = vi.fn().mockResolvedValue(apiResponse({ message: "La configuración ya fue completada." }, 409));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    render(<AuthView setupRequired onAuthenticated={vi.fn()} />);
    await user.type(screen.getByLabelText("Nombre"), "Sofi");
    await user.type(screen.getByLabelText("Email"), admin.email);
    await user.type(screen.getByLabelText("Contraseña"), "short");

    const submit = screen.getByRole("button", { name: "Crear cuenta" });
    expect(submit).toBeDisabled();
    await user.clear(screen.getByLabelText("Contraseña"));
    await user.type(screen.getByLabelText("Contraseña"), "correct horse battery staple");
    await user.click(submit);

    expect(await screen.findByRole("alert")).toHaveTextContent("La configuración ya fue completada.");
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/setup", expect.objectContaining({
      method: "POST",
    }));
  });

  it("requests password recovery without exposing whether the account exists", async () => {
    const fetchMock = vi.fn().mockResolvedValue(apiResponse({
      message: "Si existe una cuenta activa con ese email, recibirá instrucciones para recuperar la contraseña.",
    }, 202));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    render(<AuthView setupRequired={false} onAuthenticated={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "¿Olvidaste tu contraseña?" }));
    await user.type(screen.getByLabelText("Email"), admin.email);
    await user.click(screen.getByRole("button", { name: "Enviar instrucciones" }));

    expect(await screen.findByRole("status")).toHaveTextContent("Si existe una cuenta activa");
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/forgot-password", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ email: admin.email }),
    }));
  });

  it("submits a new password from a recovery link", async () => {
    window.history.replaceState({}, "", "/?resetToken=one-time-token");
    const fetchMock = vi.fn().mockResolvedValue(apiResponse({
      message: "La contraseña se actualizó. Ya podés iniciar sesión.",
    }));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    render(<AuthView setupRequired={false} onAuthenticated={vi.fn()} />);
    await user.type(screen.getByLabelText("Contraseña"), "new secure password");
    await user.click(screen.getByRole("button", { name: "Guardar contraseña" }));

    expect(fetchMock).toHaveBeenCalledWith("/api/auth/reset-password", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ token: "one-time-token", password: "new secure password" }),
    }));
    expect(await screen.findByText("Iniciar sesión")).toBeVisible();
    expect(await screen.findByRole("status")).toHaveTextContent("La contraseña se actualizó");
  });
});
