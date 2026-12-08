import type { Priority, Role } from "../types";

export const priorityLabels: Record<Priority, string> = {
  high: "Alta",
  medium: "Media",
  low: "Baja",
};

export const roleLabels: Record<Role, string> = {
  admin: "Admin",
  member: "Miembro",
};
