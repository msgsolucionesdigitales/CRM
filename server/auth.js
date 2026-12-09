import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt);
export const SESSION_COOKIE = "crm_session";
export const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const derivedKey = await scryptAsync(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });

  return `scrypt$32768$8$1$${salt.toString("base64url")}$${derivedKey.toString("base64url")}`;
}

export async function verifyPassword(password, encoded) {
  const [algorithm, nText, rText, pText, saltText, keyText] = encoded.split("$");
  if (algorithm !== "scrypt" || !saltText || !keyText) return false;

  const n = Number(nText);
  const r = Number(rText);
  const p = Number(pText);
  const salt = Buffer.from(saltText, "base64url");
  const expectedKey = Buffer.from(keyText, "base64url");
  if (
    n !== 32768 ||
    r !== 8 ||
    p !== 1 ||
    salt.length !== 16 ||
    expectedKey.length !== 64
  ) {
    return false;
  }

  const actualKey = await scryptAsync(password, salt, expectedKey.length, {
    N: n,
    r,
    p,
    maxmem: 64 * 1024 * 1024,
  });
  return timingSafeEqual(expectedKey, actualKey);
}

export function hashSessionToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function newSessionToken() {
  return randomBytes(32).toString("base64url");
}

export function readSessionCookie(req) {
  const cookies = req.headers.cookie?.split(";") ?? [];
  const value = cookies
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));

  return value?.slice(SESSION_COOKIE.length + 1) ?? null;
}

export function setSessionCookie(res, token, isProduction) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_MS,
  });
}

export function clearSessionCookie(res, isProduction) {
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
  });
}

export function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    active: user.active,
  };
}

export function createAuthMiddleware(prisma, isProduction) {
  return async (req, res, next) => {
    const token = readSessionCookie(req);
    if (!token) {
      res.status(401).json({ error: "unauthenticated", message: "Iniciá sesión." });
      return;
    }

    try {
      const session = await prisma.session.findUnique({
        where: { tokenHash: hashSessionToken(token) },
        include: { user: true },
      });

      if (!session || session.expiresAt <= new Date() || !session.user.active) {
        if (session) await prisma.session.delete({ where: { id: session.id } });
        clearSessionCookie(res, isProduction);
        res.status(401).json({ error: "unauthenticated", message: "La sesión venció." });
        return;
      }

      req.user = publicUser(session.user);
      req.sessionId = session.id;
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") {
    res.status(403).json({
      error: "forbidden",
      message: "Se requiere el rol de administrador.",
    });
    return;
  }

  next();
}
