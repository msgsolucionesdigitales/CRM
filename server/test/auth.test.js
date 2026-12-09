import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clearSessionCookie,
  createAuthMiddleware,
  hashPassword,
  hashSessionToken,
  newSessionToken,
  requireAdmin,
  setSessionCookie,
  verifyPassword,
} from "../auth.js";

test("passwords are salted and can be verified without matching wrong passwords", async () => {
  const firstHash = await hashPassword("correct horse battery staple");
  const secondHash = await hashPassword("correct horse battery staple");

  assert.notEqual(firstHash, secondHash);
  assert.equal(await verifyPassword("correct horse battery staple", firstHash), true);
  assert.equal(await verifyPassword("incorrect password", firstHash), false);
  assert.equal(await verifyPassword("password", "invalid-format"), false);
});

test("session tokens are random and stored as one-way hashes", () => {
  const firstToken = newSessionToken();
  const secondToken = newSessionToken();

  assert.notEqual(firstToken, secondToken);
  assert.notEqual(hashSessionToken(firstToken), firstToken);
  assert.equal(hashSessionToken(firstToken), hashSessionToken(firstToken));
});

test("authentication rejects absent and expired sessions and accepts active users", async () => {
  const user = {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Admin",
    email: "admin@example.com",
    role: "admin",
    active: true,
    passwordHash: "never returned",
  };
  const token = newSessionToken();
  let deletedSessionId;
  const prisma = {
    session: {
      findUnique: async ({ where }) => where.tokenHash === hashSessionToken(token)
        ? { id: "session-id", expiresAt: new Date(Date.now() + 60_000), user }
        : { id: "expired-id", expiresAt: new Date(Date.now() - 1), user },
      delete: async ({ where }) => { deletedSessionId = where.id; },
    },
  };
  const middleware = createAuthMiddleware(prisma, false);
  const response = {
    statusCode: 200,
    body: null,
    cleared: false,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    clearCookie() { this.cleared = true; },
  };
  let nextCalled = false;

  await middleware({ headers: {} }, response, () => { nextCalled = true; });
  assert.equal(response.statusCode, 401);
  assert.equal(nextCalled, false);

  await middleware({ headers: { cookie: "crm_session=expired" } }, response, () => {});
  assert.equal(response.statusCode, 401);
  assert.equal(response.cleared, true);
  assert.equal(deletedSessionId, "expired-id");

  const authenticatedRequest = { headers: { cookie: `crm_session=${token}` } };
  await middleware(authenticatedRequest, response, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.deepEqual(authenticatedRequest.user, {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active,
  });
});

test("admin authorization denies members and session cookies are HttpOnly", () => {
  const response = {
    statusCode: 200,
    body: null,
    cookieOptions: null,
    clearedOptions: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    cookie(_name, _token, options) { this.cookieOptions = options; },
    clearCookie(_name, options) { this.clearedOptions = options; },
  };
  let nextCalled = false;

  requireAdmin({ user: { role: "member" } }, response, () => { nextCalled = true; });
  assert.equal(response.statusCode, 403);
  assert.equal(nextCalled, false);

  setSessionCookie(response, "token", true);
  assert.equal(response.cookieOptions.httpOnly, true);
  assert.equal(response.cookieOptions.secure, true);
  assert.equal(response.cookieOptions.sameSite, "lax");
  clearSessionCookie(response, true);
  assert.equal(response.clearedOptions.path, "/");
});
