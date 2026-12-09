import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../auth.js";

const prisma = new PrismaClient();
const boardId = "00000000-0000-4000-8000-000000000001";
const columns = [
  { id: "00000000-0000-4000-8000-000000000002", name: "Por hacer", position: 0, stage: "todo" },
  { id: "00000000-0000-4000-8000-000000000003", name: "En proceso", position: 1, stage: "in_progress" },
  { id: "00000000-0000-4000-8000-000000000004", name: "Completado", position: 2, stage: "done" },
];

async function seed() {
  const project = await prisma.project.upsert({
    where: { id: boardId },
    update: { name: "Equipo Tecnoros" },
    create: { id: boardId, name: "Equipo Tecnoros" },
  });

  await prisma.board.upsert({
    where: { id: boardId },
    update: { name: "Equipo Tecnoros", projectId: project.id },
    create: { id: boardId, name: "Equipo Tecnoros", projectId: project.id },
  });

  for (const column of columns) {
    await prisma.boardColumn.upsert({
      where: { id: column.id },
      update: { name: column.name, position: column.position, stage: column.stage },
      create: { ...column, boardId },
    });
  }

  const adminName = process.env.ADMIN_NAME?.trim();
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  const suppliedAdminValues = [adminName, adminEmail, adminPassword].filter(Boolean).length;
  if (suppliedAdminValues > 0 && suppliedAdminValues < 3) {
    throw new Error("Set ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD together to seed an admin.");
  }
  if (suppliedAdminValues === 3) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
      throw new Error("ADMIN_EMAIL must be a valid email address.");
    }
    if (adminPassword.length < 10) {
      throw new Error("ADMIN_PASSWORD must contain at least 10 characters.");
    }
    const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (existingAdmin && (existingAdmin.role !== "admin" || !existingAdmin.active)) {
      throw new Error("ADMIN_EMAIL belongs to an inactive or non-admin user.");
    }
    if (!existingAdmin) {
      await prisma.user.create({
        data: {
          name: adminName,
          email: adminEmail,
          passwordHash: await hashPassword(adminPassword),
          role: "admin",
        },
      });
      console.log("Bootstrap admin created.");
    } else {
      console.log("Bootstrap admin already exists; no user credentials were changed.");
    }
  }

  console.log("Proyecto inicial listo.");
}

seed()
  .catch((error) => {
    console.error("Database seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
