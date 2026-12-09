import { expect, test as base, type Page } from "@playwright/test";
import { mockBoard, users } from "../src/data/mock";
import type { Board, Project, User } from "../src/types";

type MockApiState = {
  board: Board;
  projects: Project[];
  users: User[];
};

async function installMockApi(page: Page, state: MockApiState) {
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    const body = request.postDataJSON() as Record<string, unknown> | null;
    const json = (data: unknown, status = 200) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(data) });
    const empty = () => route.fulfill({ status: 204, body: "" });

    if (path === "/api/auth/setup-status") return json({ setupRequired: false });
    if (path === "/api/auth/me") return json({ user: state.users[0] });
    if (path === "/api/auth/logout") return empty();
    if (path === "/api/users" && method === "GET") return json(state.users);
    if (path === "/api/users" && method === "POST") {
      const user: User = {
        id: `u${state.users.length + 1}`,
        name: String(body?.name),
        email: String(body?.email),
        role: body?.role === "admin" ? "admin" : "member",
        active: true,
      };
      state.users.push(user);
      return json(user, 201);
    }

    const userMatch = path.match(/^\/api\/users\/([^/]+)$/);
    if (userMatch && method === "PATCH") {
      const user = state.users.find((item) => item.id === userMatch[1]);
      if (!user) return json({ message: "No se encontró el usuario." }, 404);
      Object.assign(user, body);
      return json(user);
    }

    if (path === "/api/projects" && method === "GET") {
      const activeCards = state.board.columns.flatMap((column) =>
        column.cards.filter((card) => !card.archived).map((card) => ({
          card,
          isDone: column.stage === "done",
        })),
      );
      const project = state.projects[0];
      project.totalStories = activeCards.length;
      project.completedStories = activeCards.filter((entry) => entry.isDone).length;
      project.progress = project.totalStories === 0
        ? 0
        : Math.round((project.completedStories / project.totalStories) * 100);
      return json(state.projects);
    }

    if (path === "/api/projects" && method === "POST") {
      const project: Project = {
        id: `p${state.projects.length + 1}`,
        code: `PROY-${String(state.projects.length + 1).padStart(2, "0")}`,
        name: String(body?.name),
        description: String(body?.description ?? ""),
        totalStories: 0,
        completedStories: 0,
        progress: 0,
      };
      state.projects.push(project);
      return json(project, 201);
    }

    if (path === `/api/projects/${state.board.projectId}/board` && method === "GET") {
      const board = structuredClone(state.board);
      board.columns.forEach((column) => {
        column.cards = column.cards.filter((card) => !card.archived);
      });
      return json(board);
    }
    if (path === "/api/columns" && method === "POST") {
      const column = {
        id: `c${state.board.columns.length + 1}`,
        name: String(body?.name),
        position: state.board.columns.length,
        stage: null,
        cards: [],
      };
      state.board.columns.push(column);
      return json(column, 201);
    }
    if (path === "/api/columns/reorder" && method === "PATCH") {
      const ids = body?.order as string[];
      state.board.columns = ids.map((id) => state.board.columns.find((item) => item.id === id)!)
        .filter(Boolean);
      return json({ ok: true });
    }

    const columnMatch = path.match(/^\/api\/columns\/([^/]+)$/);
    if (columnMatch && method === "PATCH") {
      const column = state.board.columns.find((item) => item.id === columnMatch[1]);
      if (!column) return json({ message: "No se encontró la columna." }, 404);
      Object.assign(column, body);
      return json(column);
    }

    if (path === "/api/cards" && method === "POST") {
      const column = state.board.columns.find((item) => item.id === body?.columnId);
      if (!column) return json({ message: "No se encontró la columna." }, 404);
      const card = {
        id: `k${Date.now()}`,
        storyNumber: state.board.columns.flatMap((item) => item.cards).length + 1,
        storyCode: `${state.projects[0].code}-HU-${String(
          state.board.columns.flatMap((item) => item.cards).length + 1,
        ).padStart(3, "0")}`,
        columnId: column.id,
        title: String(body?.title),
        description: String(body?.description ?? ""),
        asA: String(body?.asA ?? ""),
        want: String(body?.want ?? ""),
        soThat: String(body?.soThat ?? ""),
        priority: body?.priority === "low" || body?.priority === "high" ? body.priority : "medium",
        assigneeId: typeof body?.assigneeId === "string" ? body.assigneeId : null,
        assignee: state.users.find((item) => item.id === body?.assigneeId)
          ? { id: String(body?.assigneeId), name: state.users.find((item) => item.id === body?.assigneeId)!.name }
          : null,
        dueDate: typeof body?.dueDate === "string" ? body.dueDate : null,
        position: column.cards.length,
        archived: false,
      };
      column.cards.push(card);
      return json(card, 201);
    }

    const moveMatch = path.match(/^\/api\/cards\/([^/]+)\/move$/);
    if (moveMatch && method === "PATCH") {
      const source = state.board.columns.find((column) => column.cards.some((card) => card.id === moveMatch[1]));
      const target = state.board.columns.find((column) => column.id === body?.columnId);
      if (!source || !target) return json({ message: "No se encontró la tarjeta o columna." }, 404);
      const [card] = source.cards.splice(source.cards.findIndex((item) => item.id === moveMatch[1]), 1);
      const position = Math.min(Number(body?.position), target.cards.length);
      target.cards.splice(position, 0, card);
      card.columnId = target.id;
      state.board.columns.forEach((column) => column.cards.forEach((item, index) => {
        item.position = index;
      }));
      return json(card);
    }

    const archiveMatch = path.match(/^\/api\/cards\/([^/]+)\/archive$/);
    if (archiveMatch && method === "POST") {
      const card = state.board.columns.flatMap((column) => column.cards)
        .find((item) => item.id === archiveMatch[1]);
      if (!card) return json({ message: "No se encontró la tarjeta." }, 404);
      card.archived = true;
      return empty();
    }

    const cardMatch = path.match(/^\/api\/cards\/([^/]+)$/);
    if (cardMatch && method === "PATCH") {
      const card = state.board.columns.flatMap((column) => column.cards)
        .find((item) => item.id === cardMatch[1]);
      if (!card) return json({ message: "No se encontró la tarjeta." }, 404);
      Object.assign(card, body);
      if (typeof body?.want === "string" && typeof body.title !== "string") {
        card.title = body.want;
      }
      const assignee = state.users.find((item) => item.id === card.assigneeId);
      card.assignee = assignee ? { id: assignee.id, name: assignee.name } : null;
      return json(card);
    }

    return json({ message: `Mock API route not implemented: ${method} ${path}` }, 404);
  });
}

export const test = base.extend<{ mockApi: MockApiState }>({
  mockApi: [
    async ({ page }, use) => {
      const state: MockApiState = {
        board: structuredClone(mockBoard),
        projects: [{
          id: mockBoard.projectId,
          code: mockBoard.projectCode,
          name: mockBoard.projectName,
          description: "Historias y avance del proyecto de prueba",
          totalStories: 0,
          completedStories: 0,
          progress: 0,
        }],
        users: structuredClone(users),
      };
      await installMockApi(page, state);
      await use(state);
    },
    { auto: true },
  ],
});

export { expect };
