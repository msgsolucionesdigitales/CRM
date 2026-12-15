import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import { test } from "node:test";
import { ApiError, createApiRouter } from "../api.js";
import { hashPassword, hashSessionToken, newSessionToken, verifyPassword } from "../auth.js";

test("password recovery uses a one-time email token and user email can be edited", async (t) => {
  const user = {
    id: "00000000-0000-4000-8000-000000000001",
    name: "CRM Admin",
    email: "admin@example.com",
    passwordHash: await hashPassword("original password"),
    role: "admin",
    active: true,
  };
  const sessions = new Map();
  const resets = new Map();
  const cookieToken = newSessionToken();
  sessions.set(hashSessionToken(cookieToken), {
    id: "session-id",
    expiresAt: new Date(Date.now() + 60_000),
    user,
  });
  let sentEmail;

  const prisma = {
    user: {
      findUnique: async ({ where }) =>
        where.id === user.id || where.email === user.email ? user : null,
      update: async ({ data }) => Object.assign(user, data),
      count: async () => 1,
    },
    passwordReset: {
      create: async ({ data }) => {
        const record = { id: "reset-id", ...data };
        resets.set(record.tokenHash, record);
        return record;
      },
      findUnique: async ({ where }) => {
        const record = resets.get(where.tokenHash);
        return record ? { ...record, user } : null;
      },
      deleteMany: async ({ where }) => {
        for (const [hash, record] of resets) {
          if (where.tokenHash === hash || where.userId === record.userId) resets.delete(hash);
        }
      },
    },
    session: {
      findUnique: async ({ where }) => sessions.get(where.tokenHash) ?? null,
      deleteMany: async ({ where }) => {
        for (const [hash, record] of sessions) {
          if (!where.userId || record.user.id === where.userId) sessions.delete(hash);
        }
      },
    },
    $transaction: async (callback) => callback(prisma),
  };
  const app = express();
  app.use(express.json());
  app.use("/api", createApiRouter(prisma, {
    isProduction: false,
    appUrl: "https://crm.example.com",
    sendPasswordResetEmail: async (message) => { sentEmail = message; },
  }));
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
  const post = (path, body, authenticated = false) => fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(authenticated ? { cookie: `crm_session=${cookieToken}` } : {}),
    },
    body: JSON.stringify(body),
  });

  const editResponse = await fetch(`${baseUrl}/users/${user.id}`, {
    method: "PATCH",
    headers: {
      "content-type": "application/json",
      cookie: `crm_session=${cookieToken}`,
    },
    body: JSON.stringify({ email: "new-admin@example.com" }),
  });
  assert.equal(editResponse.status, 200);
  assert.equal((await editResponse.json()).email, "new-admin@example.com");

  const forgotResponse = await post("/auth/forgot-password", { email: user.email });
  assert.equal(forgotResponse.status, 202);
  assert.match((await forgotResponse.json()).message, /Si existe una cuenta activa/);
  assert.equal(sentEmail.email, "new-admin@example.com");
  assert.equal(new URL(sentEmail.resetUrl).origin, "https://crm.example.com");
  const token = new URL(sentEmail.resetUrl).searchParams.get("resetToken");

  const resetResponse = await post("/auth/reset-password", {
    token,
    password: "a new secure password",
  });
  assert.equal(resetResponse.status, 200);
  assert.equal(await verifyPassword("a new secure password", user.passwordHash), true);
  assert.equal(sessions.size, 0);
  assert.equal(resets.size, 0);

  const replayResponse = await post("/auth/reset-password", {
    token,
    password: "another secure password",
  });
  assert.equal(replayResponse.status, 400);

  await post("/auth/forgot-password", { email: user.email });
  const expiredToken = new URL(sentEmail.resetUrl).searchParams.get("resetToken");
  for (const record of resets.values()) record.expiresAt = new Date(Date.now() - 1);
  const expiredResponse = await post("/auth/reset-password", {
    token: expiredToken,
    password: "expired reset password",
  });
  assert.equal(expiredResponse.status, 400);
  assert.equal(await verifyPassword("a new secure password", user.passwordHash), true);

  const missingUserResponse = await post("/auth/forgot-password", { email: "missing@example.com" });
  assert.equal(missingUserResponse.status, forgotResponse.status);
  assert.deepEqual(await missingUserResponse.json(), {
    message: "Si existe una cuenta activa con ese email, recibirá instrucciones para recuperar la contraseña.",
  });
});
