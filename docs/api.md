# API contract (v1)

Base URL: `/api`. JSON in/out. Authenticated requests use an `HttpOnly`, `SameSite=Lax`
session cookie; it is `Secure` in production. Sessions expire after seven days and are stored
as SHA-256 token hashes. Admin permissions are checked server-side. Errors use
`{ "error": "code", "message": "..." }`.

## Auth

- `GET /api/auth/setup-status` → `200 { setupRequired }`. Setup is available only in local
  development and only while there are no users.
- `POST /api/auth/setup` — local development only; body `{ name, email, password }`
  → `201 { user }` + session cookie. Creates the first admin once.
- `POST /api/auth/login` — body `{ email, password }` → `200 { user }` + session cookie · `401` on bad credentials.
- `POST /api/auth/forgot-password` — body `{ email }` → `202` with generic instructions. If
  the account is active, sends a single-use link valid for one hour.
- `POST /api/auth/reset-password` — body `{ token, password }` → `200` · `400` for invalid or
  expired links. Revokes existing sessions after a successful reset.
- `POST /api/auth/logout` → `204`.
- `GET /api/auth/me` → `200 { user }` · `401` if no session.
- Login is rate-limited per client IP. Passwords require at least 10 characters and use scrypt.
Password recovery requests and token submissions are also rate-limited per client IP.

`user`: `{ id, name, email, role: "admin" | "member", active: boolean }`.

## Projects and boards

- `GET /api/health` → `200 { status: "ok", database: "connected" }` · `503` if DB is down.
- `GET /api/projects` — authenticated → `200 Project[]`, with progress calculated from
  non-archived user stories in columns whose stage is `done`.
- `POST /api/projects` — admin; body `{ name, description? }` → `201 Project`. Creates its
  board and the default columns **Por hacer**, **En proceso**, and **Completado**.
- `GET /api/projects/:id/board` — authenticated → `200 Board` with only that project's stories.

```jsonc
// Project list item
{
  "id": "p1",
  "code": "PROY-01",
  "name": "Implementación CRM",
  "description": "Primera etapa",
  "totalStories": 5,
  "completedStories": 2,
  "progress": 40
}

// Project board
{
  "id": "b1",
  "name": "Implementación CRM",
  "projectId": "p1",
  "projectCode": "PROY-01",
  "projectName": "Implementación CRM",
  "columns": [
    {
      "id": "c1",
      "name": "Por hacer",
      "position": 0,
      "stage": "todo",
      "cards": [
        {
          "id": "k1",
          "storyNumber": 1,
          "storyCode": "PROY-01-HU-001",
          "columnId": "c1",
          "title": "Definir identidad visual",
          "asA": "Como equipo",
          "want": "definir la identidad visual",
          "soThat": "para mantener una marca consistente",
          "description": "",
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

Projects use sequential codes (`PROY-01`, `PROY-02`, ...). Each project's user-story numbers are
generated atomically within that project (`PROY-01-HU-001`, `PROY-01-HU-002`, ...). Cards are
returned non-archived only, ordered by `position` inside each column. The mock in
`client/src/data/mock.ts` is used only by tests.

## Users

- `GET /api/users` — authenticated → `200 User[]`; members see active accounts only.
- `POST /api/users` — admin; body `{ name, email, password, role? }` → `201 User`.
- `PATCH /api/users/:id` — admin; body `{ name?, email?, role?, active?, password? }` → `200 User`.
- The last active admin cannot be demoted or deactivated. Deactivation and password changes
  revoke the user's sessions.

Password recovery email requires `RESEND_API_KEY`, `EMAIL_FROM` (a verified Resend sender), and
`APP_URL` to be set in the server environment (including Render). The build
generates the Prisma client before building the frontend; deployed services must also apply
pending Prisma migrations before serving traffic.

## Columns (admin)

- `POST /api/columns` — body `{ projectId, name, position?, stage? }` → `201 Column`.
  `stage` is `todo`, `in_progress`, `done`, or `null`.
- `PATCH /api/columns/:id` — body `{ name?, position?, stage? }` → `200 Column`
- `PATCH /api/columns/reorder` — body `{ projectId, order: string[] }` containing every column ID once
  → `200 { ok: true }`.
- `DELETE /api/columns/:id` → `204` · `409` if the column still has cards

## User stories

- `POST /api/cards` — admin · body `{ projectId, columnId, title, asA, want, soThat, description?, priority?, assigneeId?, dueDate? }`
  → `201 Card` (appended at the end of the column; HU number assigned by the server).
- `PATCH /api/cards/:id` — member or admin ·
  body `{ title?, asA?, want?, soThat?, description?, priority?, assigneeId?, dueDate? }` → `200 Card`.
- `PATCH /api/cards/:id/move` — member or admin · body `{ columnId, position }` →
  `200 Card` (S6: drag & drop persistence).
- `POST /api/cards/:id/archive` — admin → `204` (S4: archive, never hard delete).

Cards cannot be assigned to missing or inactive users, and only non-negative integer positions
are accepted.
