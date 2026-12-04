import "dotenv/config";
import cors from "cors";
import express from "express";
import { PrismaClient } from "@prisma/client";

const app = express();
const prisma = new PrismaClient();
const port = Number(process.env.PORT ?? 3001);

app.use(cors({
  origin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  credentials: true,
}));
app.use(express.json());

app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Database health check failed:", error);
    res.status(503).json({ status: "error", database: "disconnected" });
  }
});

app.get("/api/board", async (_req, res) => {
  const board = await prisma.board.findFirst({
    orderBy: { name: "asc" },
    include: {
      columns: {
        orderBy: { position: "asc" },
        include: {
          cards: {
            where: { archived: false },
            orderBy: { position: "asc" },
            include: { assignee: { select: { id: true, name: true } } },
          },
        },
      },
    },
  });

  if (!board) {
    res.status(404).json({
      error: "board_not_found",
      message: "No hay un tablero configurado. Ejecutá npm run db:seed.",
    });
    return;
  }

  res.json({
    id: board.id,
    name: board.name,
    columns: board.columns.map((column) => ({
      id: column.id,
      name: column.name,
      position: column.position,
      cards: column.cards.map((card) => ({
        id: card.id,
        columnId: card.columnId,
        title: card.title,
        description: card.description,
        priority: card.priority,
        assigneeId: card.assigneeId,
        assignee: card.assignee,
        dueDate: card.dueDate?.toISOString().slice(0, 10) ?? null,
        position: card.position,
        archived: card.archived,
      })),
    })),
  });
});

app.use((error, _req, res, _next) => {
  console.error("Unhandled API error:", error);
  res.status(500).json({
    error: "internal_server_error",
    message: "Ocurrió un error interno.",
  });
});

const server = app.listen(port, () => {
  console.log(`CRM API listening on http://localhost:${port}`);
});

const shutdown = () => {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
