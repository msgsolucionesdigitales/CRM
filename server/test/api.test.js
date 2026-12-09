import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { test } from "node:test";
import { ApiError, createApiRouter } from "../api.js";

function createPrismaMock() {
  const user = {
    id: "00000000-0000-4000-8000-000000000001",
    name: "CRM Admin",
    email: "admin@example.com",
    role: "admin",
    active: true,
  };
  const project = {
    id: "00000000-0000-4000-8000-000000000010",
    number: 1,
    name: "Proyecto de prueba",
    description: "",
    nextStoryNumber: 1,
    board: { id: "00000000-0000-4000-8000-000000000011" },
  };
  let projectCreationArgs;
  const column = {
    id: "00000000-0000-4000-8000-000000000012",
    boardId: project.board.id,
    name: "Por hacer",
  };
  const state = { user: null, session: null };
  const userModel = {
    count: async () => Number(Boolean(state.user)),
    findUnique: async ({ where }) => (
      where.id === state.user?.id || where.email === state.user?.email ? state.user : null
    ),
    create: async ({ data }) => {
      state.user = { ...user, ...data };
      return state.user;
    },
  };
  const projectModel = {
    findMany: async () => [{ ...project, board: undefined }],
    findUnique: async () => project,
    create: async (args) => {
      projectCreationArgs = args;
      return {
        id: "00000000-0000-4000-8000-000000000020",
        number: 2,
        name: args.data.name,
        description: args.data.description,
      };
    },
    update: async ({ data }) => {
      project.nextStoryNumber += data.nextStoryNumber.increment;
      return { number: project.number, nextStoryNumber: project.nextStoryNumber };
    },
  };
  const createdCards = [];
  const cardModel = {
    findMany: async () => [
      { projectId: project.id, column: { stage: "done" } },
      { projectId: project.id, column: { stage: "todo" } },
      { projectId: project.id, column: { stage: "todo" } },
    ],
    aggregate: async () => ({ _max: { position: createdCards.length - 1 } }),
    create: async ({ data }) => {
      const card = {
        id: `card-${createdCards.length + 1}`,
        ...data,
        dueDate: null,
        assignee: null,
        project: { number: project.number },
      };
      createdCards.push(card);
      return card;
    },
  };
  const boardColumnModel = {
    findUnique: async () => column,
  };
  const sessionModel = {
    create: async ({ data }) => {
      state.session = { id: "session-id", ...data, user: state.user };
      return state.session;
    },
    findUnique: async ({ where }) =>
      state.session?.tokenHash === where.tokenHash ? state.session : null,
    delete: async () => { state.session = null; },
    deleteMany: async () => { state.session = null; },
  };
  const prisma = {
    user: userModel,
    session: sessionModel,
    project: projectModel,
    card: cardModel,
    boardColumn: boardColumnModel,
    $transaction: async (callback) => callback({
      user: userModel,
      session: sessionModel,
      project: projectModel,
      card: cardModel,
      boardColumn: boardColumnModel,
    }),
  };
  return { prisma, state, project, column, getProjectCreationArgs: () => projectCreationArgs };
}

test("local setup creates one admin session; protected routes require its cookie", async (t) => {
  const { prisma, state, project, column, getProjectCreationArgs } = createPrismaMock();
  const app = express();
  app.use(express.json());
  app.use("/api", createApiRouter(prisma, { isProduction: false }));
  app.use((error, _req, res, _next) => {
    res.status(error instanceof ApiError ? error.status : 500).json({
      error: error.code ?? "internal_server_error",
      message: error.message,
    });
  });

  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  const setupStatus = await fetch(`${baseUrl}/auth/setup-status`);
  assert.deepEqual(await setupStatus.json(), { setupRequired: true });

  const unauthorized = await fetch(`${baseUrl}/board`);
  assert.equal(unauthorized.status, 401);

  const setupResponse = await fetch(`${baseUrl}/auth/setup`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "CRM Admin",
      email: "admin@example.com",
      password: "correct horse battery staple",
    }),
  });
  assert.equal(setupResponse.status, 201);
  assert.deepEqual((await setupResponse.json()).user, {
    id: "00000000-0000-4000-8000-000000000001",
    name: "CRM Admin",
    email: "admin@example.com",
    role: "admin",
    active: true,
  });
  const setCookie = setupResponse.headers.get("set-cookie");
  assert.match(setCookie, /HttpOnly/i);
  const cookie = setCookie.split(";")[0];

  const projectsResponse = await fetch(`${baseUrl}/projects`, { headers: { cookie } });
  assert.equal(projectsResponse.status, 200);
  assert.deepEqual(await projectsResponse.json(), [{
    id: project.id,
    code: "PROY-01",
    name: project.name,
    description: "",
    totalStories: 3,
    completedStories: 1,
    progress: 33,
  }]);

  const createStory = () => fetch(`${baseUrl}/cards`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({
      projectId: project.id,
      columnId: column.id,
      title: "Historia de prueba",
      asA: "Como usuario",
      want: "quiero una función",
      soThat: "para completar el flujo",
    }),
  });
  const firstStory = await createStory();
  assert.equal(firstStory.status, 201);
  assert.equal((await firstStory.json()).storyCode, "PROY-01-HU-001");
  const secondStory = await createStory();
  assert.equal(secondStory.status, 201);
  assert.equal((await secondStory.json()).storyCode, "PROY-01-HU-002");

  const createProjectResponse = await fetch(`${baseUrl}/projects`, {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify({ name: "Proyecto nuevo", description: "Primera etapa" }),
  });
  assert.equal(createProjectResponse.status, 201);
  assert.deepEqual(await createProjectResponse.json(), {
    id: "00000000-0000-4000-8000-000000000020",
    code: "PROY-02",
    name: "Proyecto nuevo",
    description: "Primera etapa",
    totalStories: 0,
    completedStories: 0,
    progress: 0,
  });
  assert.deepEqual(
    getProjectCreationArgs().data.board.create.columns.create.map(({ name, stage }) => [name, stage]),
    [["Por hacer", "todo"], ["En proceso", "in_progress"], ["Completado", "done"]],
  );

  const currentUser = await fetch(`${baseUrl}/auth/me`, { headers: { cookie } });
  assert.equal(currentUser.status, 200);
  assert.deepEqual(await currentUser.json(), {
    user: {
      id: userId(),
      name: "CRM Admin",
      email: "admin@example.com",
      role: "admin",
      active: true,
    },
  });
  assert.equal(state.session.user.passwordHash.length > 0, true);

  const secondSetup = await fetch(`${baseUrl}/auth/setup`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "Another Admin",
      email: "other@example.com",
      password: "correct horse battery staple",
    }),
  });
  assert.equal(secondSetup.status, 409);

  const logout = await fetch(`${baseUrl}/auth/logout`, {
    method: "POST",
    headers: { cookie },
  });
  assert.equal(logout.status, 204);
  assert.equal(state.session, null);
});

function userId() {
  return "00000000-0000-4000-8000-000000000001";
}
