import type { Board, User } from "../types";

export const users: User[] = [
  { id: "u1", name: "Sofi", email: "sofi@tecnoros.ar", role: "admin", active: true },
  { id: "u2", name: "Abel", email: "abel@tecnoros.ar", role: "member", active: true },
  { id: "u3", name: "Marco", email: "marco@tecnoros.ar", role: "member", active: true },
];

// Mirrors GET /api/board (see docs/api.md) until the API exists.
export const mockBoard: Board = {
  id: "b1",
  name: "Equipo Tecnoros",
  columns: [
    {
      id: "c1",
      name: "Pendiente",
      cards: [
        {
          id: "k1",
          title: "Definir identidad visual",
          description: "Logo, paleta y tipografías para la marca",
          priority: "medium",
          assigneeId: "u3",
          dueDate: "2026-12-12",
          archived: false,
        },
        {
          id: "k2",
          title: "Presupuesto para cliente nuevo",
          description: "Armar propuesta de landing + campaña",
          priority: "high",
          assigneeId: "u1",
          dueDate: "2026-12-10",
          archived: false,
        },
      ],
    },
    {
      id: "c2",
      name: "En curso",
      cards: [
        {
          id: "k3",
          title: "Campaña de Instagram",
          description: "Contenido de diciembre: 8 piezas",
          priority: "medium",
          assigneeId: "u2",
          dueDate: "2026-12-15",
          archived: false,
        },
        {
          id: "k4",
          title: "Migrar hosting del sitio",
          description: "Pasar el sitio de la agencia al servidor nuevo",
          priority: "low",
          assigneeId: "u2",
          dueDate: null,
          archived: false,
        },
      ],
    },
    {
      id: "c3",
      name: "Listo",
      cards: [
        {
          id: "k5",
          title: "Reunión con cliente Tecnoros",
          description: "Relevamiento inicial de requerimientos",
          priority: "low",
          assigneeId: "u1",
          dueDate: null,
          archived: false,
        },
      ],
    },
  ],
};
