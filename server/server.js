
import "dotenv/config";
import express from "express";
import { createServer } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { ApiError, createApiRouter } from "./api.js";
import { createPasswordResetMailer } from "./mail.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);
// The remote database adds significant per-query latency; give interactive
// transactions headroom beyond the 5s default.
const prisma = new PrismaClient({
  transactionOptions: { maxWait: 10000, timeout: 15000 },
});

const port = Number(process.env.PORT ?? 3001);
const isProduction = process.env.NODE_ENV === "production";
const clientPath = path.resolve(__dirname, "../client");
const distPath = path.join(clientPath, "dist");

let vite;

app.use(express.json({ limit: "1mb" }));

// =====================================================
// API
// =====================================================

app.use("/api", createApiRouter(prisma, {
  isProduction,
  sendPasswordResetEmail: createPasswordResetMailer(),
}));
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "not_found", message: "Ruta API no encontrada." });
});

// =====================================================
// FRONTEND
// =====================================================

async function configurarFrontend() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");

    vite = await createViteServer({
      configFile: path.join(clientPath, "vite.config.ts"),
      root: clientPath,
      server: {
        middlewareMode: true,
        hmr: {
          server: httpServer,
        },
      },
      appType: "spa",
    });

    app.use(vite.middlewares);

    console.log("Frontend integrado mediante Vite middleware.");
  } else {
    app.use(express.static(distPath));

    app.use((req, res, next) => {
      if (
        req.method === "GET" &&
        req.accepts("html") &&
        !req.path.startsWith("/api/")
      ) {
        res.sendFile(path.join(distPath, "index.html"));
        return;
      }

      next();
    });
  }
}

// =====================================================
// MANEJO DE ERRORES
// =====================================================

app.use((error, _req, res, _next) => {
  if (res.headersSent) return;

  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    res.status(400).json({ error: "invalid_json", message: "El cuerpo debe contener JSON válido." });
    return;
  }
  if (error?.type === "entity.too.large") {
    res.status(413).json({ error: "body_too_large", message: "El cuerpo supera el tamaño permitido." });
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.status).json({ error: error.code, message: error.message });
    return;
  }

  if (error?.code === "P2002") {
    res.status(409).json({ error: "already_exists", message: "Ya existe un registro con esos datos." });
    return;
  }
  if (error?.code === "P2025") {
    res.status(404).json({ error: "not_found", message: "No se encontró el registro." });
    return;
  }
  if (error?.code === "P2034") {
    res.status(409).json({ error: "write_conflict", message: "La operación entró en conflicto. Intentá de nuevo." });
    return;
  }

  console.error("Unhandled application error:", error);
  res.status(500).json({
    error: "internal_server_error",
    message: "Ocurrió un error interno.",
  });
});

// =====================================================
// INICIO DEL SERVIDOR
// =====================================================

async function iniciarServidor() {
  try {
    await configurarFrontend();

    httpServer.listen(port, () => {
      console.log(`CRM disponible en http://localhost:${port}`);
      console.log(`Entorno: ${isProduction ? "Producción" : "Desarrollo"}`);
    });
  } catch (error) {
    console.error("Error al iniciar CRM:", error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

// =====================================================
// CIERRE SEGURO
// =====================================================

let cerrando = false;

async function shutdown() {
  if (cerrando) return;
  cerrando = true;

  console.log("\nCerrando CRM...");

  try {
    if (vite) {
      await vite.close();
    }

    if (httpServer.listening) {
      await new Promise((resolve) => {
        httpServer.close(resolve);
      });
    }

    await prisma.$disconnect();

    console.log("CRM detenido correctamente.");
    process.exit(0);
  } catch (error) {
    console.error("Error al cerrar CRM:", error);
    process.exit(1);
  }
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);

iniciarServidor();
