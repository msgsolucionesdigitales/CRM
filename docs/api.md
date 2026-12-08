# API contract (v0.1 draft)

Base URL: `/api`. JSON in/out. Session cookie (httpOnly). Roles enforced server-side:
requests that require admin return `403` for members. Errors: `{ "error": "code", "message": "..." }`.

The client mock (`client/src/data/mock.ts`) must mirror `GET /api/board` so the frontend can be
built in parallel with the backend.

## Auth

- `POST /api/auth/login` — body `{ email, password }` → `200 { user }` + session cookie · `401` on bad credentials.
- `POST /api/auth/logout` → `204`.
- `GET /api/auth/me` → `200 { user }` · `401` if no session.

`user`: `{ id, name, email, role: "admin" | "member", active: boolean }`.

## Board

- `GET /api/board` → `200 Board` (single board for v1).

```jsonc
// Board
{
  "id": "b1",
  "name": "Equipo Tecnoros",
  "columns": [
    {
      "id": "c1",
      "name": "Pendiente",
      "position": 0,
      "cards": [
        {
          "id": "k1",
          "columnId": "c1",
          "title": "Definir identidad visual",
          "description": "Logo, paleta y tipografías",
          "priority": "medium",        // "low" | "medium" | "high"
          "assigneeId": "u3",          // nullable
          "assignee": { "id": "u3", "name": "Marco" }, // nullable, read convenience
          "dueDate": "2026-12-12",     // ISO date, nullable
          "position": 0,
          "archived": false
        }
      ]
    }
  ]
}
```

Cards are returned non-archived only, ordered by `position` inside each column.

## Users (admin)

- `GET /api/users` → `200 User[]`
- `POST /api/users` — body `{ name, email, password, role }` → `201 User`
- `PATCH /api/users/:id` — body `{ name?, role?, active?, password? }` → `200 User`

## Columns (admin)

- `POST /api/columns` — body `{ name, position? }` → `201 Column`
- `PATCH /api/columns/:id` — body `{ name?, position? }` → `200 Column`
- `DELETE /api/columns/:id` → `204` · `409` if the column still has cards

## Cards

- `POST /api/cards` — admin · body `{ columnId, title, description?, priority?, assigneeId?, dueDate? }`
  → `201 Card` (appended at the end of the column).
- `PATCH /api/cards/:id` — member or admin (confirm rule with Sofi, spec §9) ·
  body `{ title?, description?, priority?, assigneeId?, dueDate? }` → `200 Card`.
- `PATCH /api/cards/:id/move` — member or admin · body `{ columnId, position }` →
  `200 Card` (S6: drag & drop persistence).
- `POST /api/cards/:id/archive` — admin → `204` (S4: archive, never hard delete).
