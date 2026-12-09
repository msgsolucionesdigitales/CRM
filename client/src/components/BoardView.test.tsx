import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockBoard, users } from "../data/mock";
import { BoardView } from "./BoardView";

function apiResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe("BoardView", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders board data returned by the API", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(apiResponse(mockBoard)));

    render(<BoardView projectId="p1" users={users} currentUser={users[0]} onBack={vi.fn()} />);

    expect(await screen.findByText("Definir identidad visual")).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith("/api/projects/p1/board");
  });

  it("shows API errors in the client and retries on request", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(apiResponse({ message: "Base de datos desconectada." }, 503))
      .mockResolvedValueOnce(apiResponse(mockBoard));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    render(<BoardView projectId="p1" users={users} currentUser={users[0]} onBack={vi.fn()} />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Base de datos desconectada.");
    await user.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByText("Definir identidad visual")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("hides administrator controls from members", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(apiResponse(mockBoard)));

    render(<BoardView projectId="p1" users={users} currentUser={users[1]} onBack={vi.fn()} />);

    expect(await screen.findByRole("heading", { name: "Por hacer" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Nueva historia" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Añadir columna" })).not.toBeInTheDocument();
  });
});
