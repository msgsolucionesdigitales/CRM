import { Router } from "express";
import {
  clearSessionCookie,
  createAuthMiddleware,
  hashPassword,
  hashSessionToken,
  newSessionToken,
  publicUser,
  requireAdmin,
  SESSION_COOKIE,
  SESSION_MAX_AGE_MS,
  setSessionCookie,
  verifyPassword,
} from "./auth.js";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const loginAttempts = new Map();
const loginWindowMs = 15 * 60 * 1000;
const maxLoginAttempts = 10;
const dummyPasswordHash = hashPassword(newSessionToken());

export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function assertObject(value, label = "El cuerpo") {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ApiError(400, "invalid_body", `${label} debe ser un objeto JSON.`);
  }
}

function assertKeys(value, allowed) {
  const unexpected = Object.keys(value).find((key) => !allowed.includes(key));
  if (unexpected) {
    throw new ApiError(400, "invalid_field", `El campo ${unexpected} no está permitido.`);
  }
}

function requiredString(value, label, maxLength) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maxLength) {
    throw new ApiError(400, "invalid_field", `${label} es obligatorio y debe tener hasta ${maxLength} caracteres.`);
  }
  return value.trim();
}

function validateEmail(value) {
  const email = requiredString(value, "El email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ApiError(400, "invalid_email", "Ingresá un email válido.");
  }
  return email;
}

function validatePassword(value) {
  if (typeof value !== "string" || value.length < 10 || value.length > 256) {
    throw new ApiError(400, "invalid_password", "La contraseña debe tener entre 10 y 256 caracteres.");
  }
  return value;
}

function validateUuid(value, label) {
  if (typeof value !== "string" || !uuidPattern.test(value)) {
    throw new ApiError(400, "invalid_id", `${label} no es válido.`);
  }
  return value;
}

function validatePriority(value) {
  if (value !== "low" && value !== "medium" && value !== "high") {
    throw new ApiError(400, "invalid_priority", "La prioridad no es válida.");
  }
  return value;
}

function validateColumnStage(value) {
  if (value !== "todo" && value !== "in_progress" && value !== "done" && value !== null) {
    throw new ApiError(400, "invalid_stage", "La etapa de la columna no es válida.");
  }
  return value;
}

function optionalStoryField(value, label, maxLength) {
  if (typeof value !== "string" || value.length > maxLength) {
    throw new ApiError(400, "invalid_story_field", `${label} debe tener hasta ${maxLength} caracteres.`);
  }
  return value.trim();
}

function validatePosition(value) {
  if (!Number.isInteger(value) || value < 0) {
    throw new ApiError(400, "invalid_position", "La posición debe ser un entero no negativo.");
  }
  return value;
}

function validateDueDate(value) {
  if (value === null) return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new ApiError(400, "invalid_due_date", "La fecha debe tener formato YYYY-MM-DD.");
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new ApiError(400, "invalid_due_date", "La fecha debe tener formato YYYY-MM-DD.");
  }
  return date;
}

function serializeCard(card) {
  const projectNumber = card.project?.number;
  const projectCode = Number.isInteger(projectNumber)
    ? `PROY-${String(projectNumber).padStart(2, "0")}`
    : null;
  return {
    id: card.id,
    columnId: card.columnId,
    storyNumber: card.storyNumber,
    storyCode: projectCode
      ? `${projectCode}-HU-${String(card.storyNumber).padStart(3, "0")}`
      : null,
    title: card.title,
    description: card.description,
    asA: card.asA,
    want: card.want,
    soThat: card.soThat,
    priority: card.priority,
    assigneeId: card.assigneeId,
    assignee: card.assignee,
    dueDate: card.dueDate?.toISOString().slice(0, 10) ?? null,
    position: card.position,
    archived: card.archived,
  };
}

function isLoopback(req) {
  return ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress);
}

function loginRateLimitKey(req) {
  return req.socket.remoteAddress ?? "unknown";
}

function checkLoginLimit(key) {
  const attempt = loginAttempts.get(key);
  if (!attempt || attempt.resetAt <= Date.now()) {
    loginAttempts.delete(key);
    return true;
  }
  return attempt.count < maxLoginAttempts;
}

function recordLoginFailure(key) {
  const now = Date.now();
  const attempt = loginAttempts.get(key);
  if (!attempt || attempt.resetAt <= now) {
    loginAttempts.set(key, { count: 1, resetAt: now + loginWindowMs });
    return;
  }
  attempt.count += 1;
}

function clearLoginFailures(key) {
  loginAttempts.delete(key);
}

async function findProject(prisma, value) {
  const id = validateUuid(value, "El proyecto");
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      board: {
        include: {
          columns: {
            orderBy: { position: "asc" },
            include: {
              cards: {
                where: { archived: false },
                orderBy: { position: "asc" },
                include: {
                  assignee: { select: { id: true, name: true } },
                  project: { select: { number: true } },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!project?.board) {
    throw new ApiError(404, "project_not_found", "No se encontró el proyecto.");
  }
  return project;
}

async function validateAssignee(prisma, assigneeId) {
  if (assigneeId === null) return null;
  const id = validateUuid(assigneeId, "El usuario asignado");
  const user = await prisma.user.findUnique({ where: { id }, select: { id: true, active: true } });
  if (!user || !user.active) {
    throw new ApiError(400, "invalid_assignee", "El usuario asignado no existe o está inactivo.");
  }
  return id;
}

function createSessionRecord(prisma, userId) {
  const token = newSessionToken();
  return prisma.session.create({
    data: {
      tokenHash: hashSessionToken(token),
      userId,
      expiresAt: new Date(Date.now() + SESSION_MAX_AGE_MS),
    },
  }).then(() => token);
}

export function createApiRouter(prisma, {
  isProduction,
  appUrl = process.env.APP_URL,
  sendPasswordResetEmail = async () => {
    throw new Error("El envío de correo para recuperación no está configurado.");
  },
}) {
  const router = Router();
  const requireAuth = createAuthMiddleware(prisma, isProduction);

  router.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ok", database: "connected" });
    } catch (error) {
      console.error("Database health check failed:", error);
      res.status(503).json({ status: "error", database: "disconnected" });
    }
  });

  router.get("/auth/setup-status", async (_req, res) => {
    const userCount = await prisma.user.count();
    res.json({ setupRequired: !isProduction && userCount === 0 });
  });

  router.post("/auth/setup", async (req, res) => {
    if (isProduction || !isLoopback(req)) {
      throw new ApiError(404, "not_found", "Ruta no encontrada.");
    }

    assertObject(req.body);
    assertKeys(req.body, ["name", "email", "password"]);
    const name = requiredString(req.body.name, "El nombre", 120);
    const email = validateEmail(req.body.email);
    const password = validatePassword(req.body.password);
    const passwordHash = await hashPassword(password);
    const token = newSessionToken();

    const user = await prisma.$transaction(
      async (tx) => {
        if ((await tx.user.count()) !== 0) {
          throw new ApiError(409, "setup_complete", "La configuración inicial ya fue completada.");
        }

        const created = await tx.user.create({
          data: { name, email, passwordHash, role: "admin" },
        });
        await tx.session.create({
          data: {
            tokenHash: hashSessionToken(token),
            userId: created.id,
            expiresAt: new Date(Date.now() + SESSION_MAX_AGE_MS),
          },
        });
        return created;
      },
      { isolationLevel: "Serializable" },
    );

    setSessionCookie(res, token, isProduction);
    res.status(201).json({ user: publicUser(user) });
  });

  router.post("/auth/login", async (req, res) => {
    assertObject(req.body);
    assertKeys(req.body, ["email", "password"]);
    const email = validateEmail(req.body.email);
    if (
      typeof req.body.password !== "string" ||
      !req.body.password ||
      req.body.password.length > 256
    ) {
      throw new ApiError(400, "invalid_password", "La contraseña es obligatoria.");
    }

    const attemptKey = loginRateLimitKey(req);
    if (!checkLoginLimit(attemptKey)) {
      throw new ApiError(429, "too_many_attempts", "Demasiados intentos. Esperá 15 minutos.");
    }

    const user = await prisma.user.findUnique({ where: { email } });
    const passwordHash = user?.active ? user.passwordHash : await dummyPasswordHash;
    const passwordMatches = await verifyPassword(req.body.password, passwordHash);
    if (!user || !user.active || !passwordMatches) {
      recordLoginFailure(attemptKey);
      throw new ApiError(401, "invalid_credentials", "Email o contraseña incorrectos.");
    }

    clearLoginFailures(attemptKey);
    const token = await createSessionRecord(prisma, user.id);
    setSessionCookie(res, token, isProduction);
    res.json({ user: publicUser(user) });
  });

  router.post("/auth/forgot-password", async (req, res) => {
    assertObject(req.body);
    assertKeys(req.body, ["email"]);
    const email = validateEmail(req.body.email);
    const attemptKey = `password-reset:${loginRateLimitKey(req)}`;
    if (!checkLoginLimit(attemptKey)) {
      throw new ApiError(429, "too_many_attempts", "Demasiadas solicitudes. Intentá de nuevo más tarde.");
    }
    recordLoginFailure(attemptKey);

    const user = await prisma.user.findUnique({ where: { email } });
    if (user?.active) {
      const token = newSessionToken();
      const tokenHash = hashSessionToken(token);
      await prisma.passwordReset.deleteMany({ where: { userId: user.id } });
      await prisma.passwordReset.create({
        data: {
          tokenHash,
          userId: user.id,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });

      try {
        if (!appUrl?.trim()) throw new Error("APP_URL no está configurado.");
        const resetUrl = new URL("/", appUrl);
        resetUrl.searchParams.set("resetToken", token);
        await sendPasswordResetEmail({ email: user.email, resetUrl: resetUrl.toString() });
      } catch (error) {
        await prisma.passwordReset.deleteMany({ where: { tokenHash } });
        console.error("Password reset email delivery failed:", error);
      }
    }

    res.status(202).json({
      message: "Si existe una cuenta activa con ese email, recibirá instrucciones para recuperar la contraseña.",
    });
  });

  router.post("/auth/reset-password", async (req, res) => {
    assertObject(req.body);
    assertKeys(req.body, ["token", "password"]);
    if (typeof req.body.token !== "string" || req.body.token.length < 20 || req.body.token.length > 200) {
      throw new ApiError(400, "invalid_reset_token", "El enlace de recuperación no es válido o venció.");
    }
    const password = validatePassword(req.body.password);
    const attemptKey = `password-reset-complete:${loginRateLimitKey(req)}`;
    if (!checkLoginLimit(attemptKey)) {
      throw new ApiError(429, "too_many_attempts", "Demasiados intentos. Intentá de nuevo más tarde.");
    }
    recordLoginFailure(attemptKey);
    const tokenHash = hashSessionToken(req.body.token);
    const existing = await prisma.passwordReset.findUnique({
      where: { tokenHash },
      include: { user: true },
    });
    if (!existing || existing.expiresAt <= new Date() || !existing.user.active) {
      throw new ApiError(400, "invalid_reset_token", "El enlace de recuperación no es válido o venció.");
    }
    const passwordHash = await hashPassword(password);

    await prisma.$transaction(async (tx) => {
      const record = await tx.passwordReset.findUnique({
        where: { tokenHash },
        include: { user: true },
      });
      if (!record || record.expiresAt <= new Date() || !record.user.active) {
        throw new ApiError(400, "invalid_reset_token", "El enlace de recuperación no es válido o venció.");
      }
      await tx.user.update({ where: { id: record.userId }, data: { passwordHash } });
      await tx.passwordReset.deleteMany({ where: { userId: record.userId } });
      await tx.session.deleteMany({ where: { userId: record.userId } });
    }, { isolationLevel: "Serializable" });

    res.json({ message: "La contraseña se actualizó. Ya podés iniciar sesión." });
  });

  router.post("/auth/logout", async (req, res) => {
    const cookies = req.headers.cookie?.split(";") ?? [];
    const cookie = cookies.map((part) => part.trim()).find((part) => part.startsWith(`${SESSION_COOKIE}=`));
    const token = cookie?.slice(SESSION_COOKIE.length + 1);
    if (token) {
      await prisma.session.deleteMany({ where: { tokenHash: hashSessionToken(token) } });
    }
    clearSessionCookie(res, isProduction);
    res.status(204).end();
  });

  router.get("/auth/me", requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  router.use(requireAuth);

  router.get("/projects", async (_req, res) => {
    const projects = await prisma.project.findMany({
      orderBy: { number: "asc" },
      select: { id: true, number: true, name: true, description: true },
    });
    const cards = await prisma.card.findMany({
      where: { archived: false },
      select: { projectId: true, column: { select: { stage: true } } },
    });
    const progressByProject = new Map();
    for (const card of cards) {
      const progress = progressByProject.get(card.projectId) ?? { total: 0, completed: 0 };
      progress.total += 1;
      if (card.column.stage === "done") progress.completed += 1;
      progressByProject.set(card.projectId, progress);
    }

    res.json(projects.map((project) => {
      const progress = progressByProject.get(project.id) ?? { total: 0, completed: 0 };
      return {
        id: project.id,
        code: `PROY-${String(project.number).padStart(2, "0")}`,
        name: project.name,
        description: project.description,
        totalStories: progress.total,
        completedStories: progress.completed,
        progress: progress.total === 0 ? 0 : Math.round((progress.completed / progress.total) * 100),
      };
    }));
  });

  router.post("/projects", requireAdmin, async (req, res) => {
    assertObject(req.body);
    assertKeys(req.body, ["name", "description"]);
    const name = requiredString(req.body.name, "El nombre del proyecto", 160);
    const description = req.body.description ?? "";
    if (typeof description !== "string" || description.length > 2000) {
      throw new ApiError(400, "invalid_description", "La descripción debe tener hasta 2000 caracteres.");
    }
    const project = await prisma.project.create({
      data: {
        name,
        description,
        board: {
          create: {
            name,
            columns: {
              create: [
                { name: "Por hacer", position: 0, stage: "todo" },
                { name: "En proceso", position: 1, stage: "in_progress" },
                { name: "Completado", position: 2, stage: "done" },
              ],
            },
          },
        },
      },
    });
    res.status(201).json({
      id: project.id,
      code: `PROY-${String(project.number).padStart(2, "0")}`,
      name: project.name,
      description: project.description,
      totalStories: 0,
      completedStories: 0,
      progress: 0,
    });
  });

  router.get("/projects/:id/board", async (req, res) => {
    const project = await findProject(prisma, req.params.id);
    const board = project.board;
    res.json({
      id: board.id,
      name: board.name,
      projectId: project.id,
      projectCode: `PROY-${String(project.number).padStart(2, "0")}`,
      projectName: project.name,
      columns: board.columns.map((column) => ({
        id: column.id,
        name: column.name,
        position: column.position,
        stage: column.stage,
        cards: column.cards.map(serializeCard),
      })),
    });
  });

  router.get("/users", async (req, res) => {
    const users = await prisma.user.findMany({
      where: req.user.role === "admin" ? {} : { active: true },
      orderBy: [{ name: "asc" }, { email: "asc" }],
      select: { id: true, name: true, email: true, role: true, active: true },
    });
    res.json(users);
  });

  router.post("/users", requireAdmin, async (req, res) => {
    assertObject(req.body);
    assertKeys(req.body, ["name", "email", "password", "role"]);
    const name = requiredString(req.body.name, "El nombre", 120);
    const email = validateEmail(req.body.email);
    const password = validatePassword(req.body.password);
    const role = req.body.role ?? "member";
    if (role !== "admin" && role !== "member") {
      throw new ApiError(400, "invalid_role", "El rol no es válido.");
    }
    const passwordHash = await hashPassword(password);
    const user = await prisma.user.create({
      data: { name, email, passwordHash, role },
      select: { id: true, name: true, email: true, role: true, active: true },
    });
    res.status(201).json(user);
  });

  router.patch("/users/:id", requireAdmin, async (req, res) => {
    const id = validateUuid(req.params.id, "El usuario");
    assertObject(req.body);
    assertKeys(req.body, ["name", "email", "role", "active", "password"]);
    const data = {};
    if (Object.hasOwn(req.body, "name")) data.name = requiredString(req.body.name, "El nombre", 120);
    if (Object.hasOwn(req.body, "email")) data.email = validateEmail(req.body.email);
    if (Object.hasOwn(req.body, "role")) {
      if (req.body.role !== "admin" && req.body.role !== "member") {
        throw new ApiError(400, "invalid_role", "El rol no es válido.");
      }
      data.role = req.body.role;
    }
    if (Object.hasOwn(req.body, "active")) {
      if (typeof req.body.active !== "boolean") {
        throw new ApiError(400, "invalid_active", "El estado activo debe ser booleano.");
      }
      data.active = req.body.active;
    }
    if (Object.hasOwn(req.body, "password")) {
      data.passwordHash = await hashPassword(validatePassword(req.body.password));
    }
    if (Object.keys(data).length === 0) {
      throw new ApiError(400, "empty_patch", "No se recibieron cambios.");
    }

    const user = await prisma.$transaction(async (tx) => {
      const current = await tx.user.findUnique({ where: { id } });
      if (!current) throw new ApiError(404, "user_not_found", "No se encontró el usuario.");

      const removesActiveAdmin =
        current.role === "admin" &&
        current.active &&
        (data.role === "member" || data.active === false);
      if (removesActiveAdmin) {
        const otherAdmins = await tx.user.count({
          where: { id: { not: id }, role: "admin", active: true },
        });
        if (otherAdmins === 0) {
          throw new ApiError(409, "last_admin", "Debe quedar al menos un administrador activo.");
        }
      }

      const updated = await tx.user.update({
        where: { id },
        data,
        select: { id: true, name: true, email: true, role: true, active: true },
      });
      if (data.passwordHash || data.active === false) {
        await tx.session.deleteMany({ where: { userId: id } });
      }
      if (data.passwordHash || data.email || data.active === false) {
        await tx.passwordReset.deleteMany({ where: { userId: id } });
      }
      return updated;
    }, { isolationLevel: "Serializable" });
    res.json(user);
  });

  router.post("/columns", requireAdmin, async (req, res) => {
    assertObject(req.body);
    assertKeys(req.body, ["projectId", "name", "position", "stage"]);
    const project = await findProject(prisma, req.body.projectId);
    const name = requiredString(req.body.name, "El nombre de la columna", 80);
    const stage = req.body.stage === undefined ? null : validateColumnStage(req.body.stage);
    const requestedPosition = req.body.position === undefined
      ? undefined
      : validatePosition(req.body.position);

    const column = await prisma.$transaction(async (tx) => {
      const aggregate = await tx.boardColumn.aggregate({
        where: { boardId: project.board.id },
        _max: { position: true },
      });
      const position = requestedPosition === undefined
        ? (aggregate._max.position ?? -1) + 1
        : Math.min(requestedPosition, (aggregate._max.position ?? -1) + 1);
      await tx.boardColumn.updateMany({
        where: { boardId: project.board.id, position: { gte: position } },
        data: { position: { increment: 1 } },
      });
      return tx.boardColumn.create({
        data: { boardId: project.board.id, name, position, stage },
      });
    }, { isolationLevel: "Serializable" });
    res.status(201).json({ ...column, cards: [] });
  });

  router.patch("/columns/reorder", requireAdmin, async (req, res) => {
    assertObject(req.body);
    assertKeys(req.body, ["projectId", "order"]);
    const project = await findProject(prisma, req.body.projectId);
    if (!Array.isArray(req.body.order) || !req.body.order.every((id) => typeof id === "string")) {
      throw new ApiError(400, "invalid_order", "order debe ser una lista de IDs de columnas.");
    }
    const order = req.body.order.map((id) => validateUuid(id, "El ID de columna"));
    if (new Set(order).size !== order.length) {
      throw new ApiError(400, "invalid_order", "La lista contiene columnas repetidas.");
    }
    const columns = await prisma.boardColumn.findMany({
      where: { boardId: project.board.id },
      select: { id: true },
    });
    if (
      order.length !== columns.length ||
      columns.some((column) => !order.includes(column.id))
    ) {
      throw new ApiError(400, "invalid_order", "La lista debe incluir todas las columnas del tablero.");
    }

    await prisma.$transaction(
      order.map((id, position) =>
        prisma.boardColumn.update({ where: { id }, data: { position } }),
      ),
    );
    res.json({ ok: true });
  });

  router.patch("/columns/:id", requireAdmin, async (req, res) => {
    const id = validateUuid(req.params.id, "La columna");
    assertObject(req.body);
    assertKeys(req.body, ["name", "position", "stage"]);
    const data = {};
    if (Object.hasOwn(req.body, "name")) {
      data.name = requiredString(req.body.name, "El nombre de la columna", 80);
    }
    if (Object.hasOwn(req.body, "position")) data.position = validatePosition(req.body.position);
    if (Object.hasOwn(req.body, "stage")) data.stage = validateColumnStage(req.body.stage);
    if (Object.keys(data).length === 0) {
      throw new ApiError(400, "empty_patch", "No se recibieron cambios.");
    }
    const current = await prisma.boardColumn.findUnique({ where: { id } });
    if (!current) throw new ApiError(404, "column_not_found", "No se encontró la columna.");
    const column = await prisma.$transaction(async (tx) => {
      if (data.position !== undefined) {
        const aggregate = await tx.boardColumn.aggregate({
          where: { boardId: current.boardId },
          _max: { position: true },
        });
        const target = Math.min(data.position, aggregate._max.position ?? current.position);
        if (target !== current.position) {
          if (target < current.position) {
            await tx.boardColumn.updateMany({
              where: {
                boardId: current.boardId,
                position: { gte: target, lt: current.position },
                id: { not: id },
              },
              data: { position: { increment: 1 } },
            });
          } else {
            await tx.boardColumn.updateMany({
              where: {
                boardId: current.boardId,
                position: { gt: current.position, lte: target },
                id: { not: id },
              },
              data: { position: { decrement: 1 } },
            });
          }
        }
        data.position = target;
      }
      return tx.boardColumn.update({
        where: { id },
        data,
        include: {
          cards: {
            where: { archived: false },
            orderBy: { position: "asc" },
            include: { project: { select: { number: true } } },
          },
        },
      });
    }, { isolationLevel: "Serializable" });
    res.json({ ...column, cards: column.cards.map(serializeCard) });
  });

  router.delete("/columns/:id", requireAdmin, async (req, res) => {
    const id = validateUuid(req.params.id, "La columna");
    await prisma.$transaction(async (tx) => {
      const column = await tx.boardColumn.findUnique({ where: { id } });
      if (!column) throw new ApiError(404, "column_not_found", "No se encontró la columna.");
      const cardCount = await tx.card.count({ where: { columnId: id } });
      if (cardCount > 0) {
        throw new ApiError(409, "column_not_empty", "La columna todavía tiene tarjetas.");
      }
      await tx.boardColumn.delete({ where: { id } });
      await tx.boardColumn.updateMany({
        where: { boardId: column.boardId, position: { gt: column.position } },
        data: { position: { decrement: 1 } },
      });
    }, { isolationLevel: "Serializable" });
    res.status(204).end();
  });

  router.post("/cards", requireAdmin, async (req, res) => {
    assertObject(req.body);
    assertKeys(req.body, [
      "projectId", "columnId", "title", "description", "asA", "want", "soThat",
      "priority", "assigneeId", "dueDate",
    ]);
    const projectId = validateUuid(req.body.projectId, "El proyecto");
    const columnId = validateUuid(req.body.columnId, "La columna");
    const title = requiredString(req.body.title, "El título", 200);
    const description = req.body.description ?? "";
    if (typeof description !== "string" || description.length > 5000) {
      throw new ApiError(400, "invalid_description", "La descripción debe tener hasta 5000 caracteres.");
    }
    const asA = requiredString(req.body.asA, "El campo Como", 300);
    const want = requiredString(req.body.want, "El campo Quiero", 1000);
    const soThat = requiredString(req.body.soThat, "El campo Para", 1000);
    const priority = req.body.priority === undefined ? "medium" : validatePriority(req.body.priority);
    const assigneeId = await validateAssignee(prisma, req.body.assigneeId ?? null);
    const dueDate = req.body.dueDate === undefined ? null : validateDueDate(req.body.dueDate);
    const column = await prisma.boardColumn.findUnique({ where: { id: columnId } });
    if (!column) throw new ApiError(404, "column_not_found", "No se encontró la columna.");
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, board: { select: { id: true } } },
    });
    if (!project?.board || column.boardId !== project.board.id) {
      throw new ApiError(404, "column_not_found", "No se encontró la columna.");
    }

    const card = await prisma.$transaction(async (tx) => {
      const updatedProject = await tx.project.update({
        where: { id: projectId },
        data: { nextStoryNumber: { increment: 1 } },
        select: { number: true, nextStoryNumber: true },
      });
      const aggregate = await tx.card.aggregate({
        where: { columnId, archived: false },
        _max: { position: true },
      });
      return tx.card.create({
        data: {
          projectId,
          storyNumber: updatedProject.nextStoryNumber - 1,
          columnId,
          title,
          description,
          asA,
          want,
          soThat,
          priority,
          assigneeId,
          dueDate,
          position: (aggregate._max.position ?? -1) + 1,
          createdBy: req.user.id,
        },
        include: {
          assignee: { select: { id: true, name: true } },
          project: { select: { number: true } },
        },
      });
    }, { isolationLevel: "Serializable" });
    res.status(201).json(serializeCard(card));
  });

  router.patch("/cards/:id/move", async (req, res) => {
    const id = validateUuid(req.params.id, "La tarjeta");
    assertObject(req.body);
    assertKeys(req.body, ["columnId", "position"]);
    const columnId = validateUuid(req.body.columnId, "La columna");
    const requestedPosition = validatePosition(req.body.position);

    const moved = await prisma.$transaction(async (tx) => {
      const card = await tx.card.findUnique({ where: { id } });
      if (!card || card.archived) throw new ApiError(404, "card_not_found", "No se encontró la tarjeta.");
      const targetColumn = await tx.boardColumn.findUnique({ where: { id: columnId } });
      if (!targetColumn) throw new ApiError(404, "column_not_found", "No se encontró la columna.");
      const sourceColumn = await tx.boardColumn.findUnique({
        where: { id: card.columnId },
        select: { boardId: true },
      });
      if (sourceColumn?.boardId !== targetColumn.boardId) {
        throw new ApiError(400, "invalid_column", "La tarjeta y la columna deben pertenecer al mismo tablero.");
      }
      const sourceCards = await tx.card.findMany({
        where: { columnId: card.columnId, archived: false },
        orderBy: { position: "asc" },
      });
      const sourceRemaining = sourceCards.filter((item) => item.id !== id);
      const targetCards = card.columnId === columnId
        ? sourceRemaining
        : await tx.card.findMany({
          where: { columnId, archived: false },
          orderBy: { position: "asc" },
        });
      targetCards.splice(Math.min(requestedPosition, targetCards.length), 0, card);

      const updates = targetCards.map((item, position) =>
        tx.card.update({
          where: { id: item.id },
          data: { columnId, position, updatedBy: req.user.id },
          include: {
            assignee: { select: { id: true, name: true } },
            project: { select: { number: true } },
          },
        }),
      );
      if (card.columnId !== columnId) {
        updates.push(...sourceRemaining.map((item, position) =>
          tx.card.update({
            where: { id: item.id },
            data: { position, updatedBy: req.user.id },
            include: {
              assignee: { select: { id: true, name: true } },
              project: { select: { number: true } },
            },
          }),
        ));
      }
      const results = await Promise.all(updates);
      return results.find((item) => item.id === id);
    }, { isolationLevel: "Serializable" });

    res.json(serializeCard(moved));
  });

  router.patch("/cards/:id", async (req, res) => {
    const id = validateUuid(req.params.id, "La tarjeta");
    assertObject(req.body);
    assertKeys(req.body, [
      "title", "description", "asA", "want", "soThat", "priority", "assigneeId", "dueDate",
    ]);
    const data = {};
    if (Object.hasOwn(req.body, "title")) data.title = requiredString(req.body.title, "El título", 200);
    if (Object.hasOwn(req.body, "description")) {
      if (typeof req.body.description !== "string" || req.body.description.length > 5000) {
        throw new ApiError(400, "invalid_description", "La descripción debe tener hasta 5000 caracteres.");
      }
      data.description = req.body.description;
    }
    if (Object.hasOwn(req.body, "asA")) data.asA = optionalStoryField(req.body.asA, "Como", 300);
    if (Object.hasOwn(req.body, "want")) {
      data.want = optionalStoryField(req.body.want, "Quiero", 1000);
      if (!Object.hasOwn(req.body, "title")) data.title = data.want;
    }
    if (Object.hasOwn(req.body, "soThat")) data.soThat = optionalStoryField(req.body.soThat, "Para", 1000);
    if (Object.hasOwn(req.body, "priority")) data.priority = validatePriority(req.body.priority);
    if (Object.hasOwn(req.body, "dueDate")) data.dueDate = validateDueDate(req.body.dueDate);
    const existing = await prisma.card.findUnique({
      where: { id },
      include: { column: { select: { boardId: true } } },
    });
    if (!existing || existing.archived) {
      throw new ApiError(404, "card_not_found", "No se encontró la tarjeta.");
    }
    if (Object.hasOwn(req.body, "assigneeId")) {
      data.assigneeId = req.body.assigneeId === existing.assigneeId
        ? existing.assigneeId
        : await validateAssignee(prisma, req.body.assigneeId);
    }
    if (Object.keys(data).length === 0) {
      throw new ApiError(400, "empty_patch", "No se recibieron cambios.");
    }
    const card = await prisma.card.update({
      where: { id },
      data: { ...data, updatedBy: req.user.id },
      include: {
        assignee: { select: { id: true, name: true } },
        project: { select: { number: true } },
      },
    });
    res.json(serializeCard(card));
  });

  router.post("/cards/:id/archive", requireAdmin, async (req, res) => {
    const id = validateUuid(req.params.id, "La tarjeta");
    await prisma.$transaction(async (tx) => {
      const card = await tx.card.findUnique({ where: { id } });
      if (!card || card.archived) throw new ApiError(404, "card_not_found", "No se encontró la tarjeta.");
      await tx.card.update({
        where: { id },
        data: { archived: true, updatedBy: req.user.id },
      });
      const remaining = await tx.card.findMany({
        where: { columnId: card.columnId, archived: false },
        orderBy: { position: "asc" },
        select: { id: true },
      });
      await Promise.all(remaining.map((item, position) =>
        tx.card.update({ where: { id: item.id }, data: { position } }),
      ));
    }, { isolationLevel: "Serializable" });
    res.status(204).end();
  });

  return router;
}
