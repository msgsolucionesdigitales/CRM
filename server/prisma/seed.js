import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const boardId = "00000000-0000-4000-8000-000000000001";
const columns = [
  { id: "00000000-0000-4000-8000-000000000002", name: "Pendiente", position: 0 },
  { id: "00000000-0000-4000-8000-000000000003", name: "En curso", position: 1 },
  { id: "00000000-0000-4000-8000-000000000004", name: "Listo", position: 2 },
];

async function seed() {
  await prisma.board.upsert({
    where: { id: boardId },
    update: {},
    create: { id: boardId, name: "Equipo Tecnoros" },
  });

  for (const column of columns) {
    await prisma.boardColumn.upsert({
      where: { id: column.id },
      update: { name: column.name, position: column.position },
      create: { ...column, boardId },
    });
  }

  console.log("Tablero inicial creado.");
}

seed()
  .catch((error) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
