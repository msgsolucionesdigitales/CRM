# CRM MVP — project-based user-story boards (Trello + Jira mix)

Objective: internal web app to organize the Tecnoros team's work by project. The general view
shows projects and their user-story progress; each project has a Kanban board where the team
moves assigned stories through their stages.
Branch: `main` (shared with the colleague; pushed to GitHub).
Delivery strategy: ask-on-risk (decide PR slicing at the first push/PR).
Test runner: `npm run build` (tsc + vite); browser smoke checks (Playwright MCP) used until Vitest + Playwright land.

## Specs

Source of truth: `docs/spec.md`. IDs below are stable.

- S1 — Admin creates a task (title, description, priority, assignee, due date); it appears in the first column, visible to all users.
- S2 — Admin assigns a task to a member; the assignee shows on the card.
- S3 — Admin creates, renames and reorders columns; reflected for all users.
- S4 — Admin archives a task; it disappears from the board without hard delete.
- S5 — Member sees the full board with all tasks and their state, ordered per column.
- S6 — Member moves a card between columns via drag & drop; persisted on drop, survives reload, other users see it updated.
- S7 — Member opens the card detail and edits it; changes save and reflect on the board card.
- S8 — Admin manages team accounts (create users, set role); a new user can log in, a deactivated one cannot.
- S9 — The general view shows projects, not loose tasks, with completion based on active user stories.
- S10 — Each project has its own board with **Por hacer**, **En proceso**, and **Completado** stages.
- S11 — Each story has an automatically generated project-scoped HU number and Como/Quiero/Para fields.

Quoted from Sofi (verbatim): "historias de usuario", "requerimientos", "que se muevan las tarjetas",
"nada muy complicado", "y yo como admin pueda poner las tareas", "Que sea una mezcla entre Trello y jira".

## Tasks

| #  | Task | S# | Route | Status | Commit / evidence |
|----|------|----|-------|--------|-------------------|
| T1 | Repo layout + Vite React client scaffold (stack B) | — | inline | done | feat commit |
| T2 | API contract draft (`docs/api.md`) | S1-S8 | inline | done | feat commit |
| T3 | Kanban board UI + drag & drop with mock data | S5, S6 | inline | done | build + Playwright drag check (card moved, survived reload) |
| T4 | Server scaffold: Express + Prisma + Postgres | S1-S8 | delegated | done | Express, Prisma and Postgres are wired |
| T5 | Auth API + roles | S1, S8 | inline | done | scrypt, HttpOnly sessions, bootstrap admin and role checks |
| T6 | Board / columns / cards API | S1-S5 | inline | done | validated persistent write endpoints |
| T7 | Client ↔ API integration (replace mocks and localStorage) | S5, S6 | inline | done | authenticated reads and persisted board mutations |
| T8 | Card detail view and edit | S7 | inline | done | build + browser checks: prefill, save→board, reload, cancel/Escape/backdrop, drag regression |
| T9 | User management for admin | S8 | inline | done | user list/create/role/active updates via API |
| T10 | Deploy prep (Postgres, env, static client build) | — | pending | pending | |
| T11 | Test infra: Vitest + RTL (jsdom) and Playwright e2e | — | inline | done | 5 unit + 3 e2e green; S6 drag and S7 detail pinned as regression tests |
| T12 | Create-task UI (admin) with assignee | S1, S2 | inline | done | RED→GREEN: 2 unit + 2 e2e; build green |
| T13 | Column management UI (create, rename, drag reorder) | S3 | inline | done | RED→GREEN: 3 e2e; full suite 7 unit + 8 e2e + build green |
| T14 | Archive card from detail modal (soft delete) | S4 | inline | done | RED→GREEN: 1 unit + 1 e2e; full suite 8 unit + 9 e2e + build green |
| T15 | User management screen (admin) | S8 | inline | done | RED→GREEN: 2 unit + 3 e2e; full suite 10 unit + 12 e2e + build green |
| T16 | Project overview, per-project boards and user-story model | S9-S11 | inline | in progress | Code and mocked end-to-end flows implemented; migrations applied on Supabase; dev stack verified live (2026-12-09) |

## Decisions

- Stack chosen by Abel: **B — React SPA (Vite) + Node/Express API + Postgres** ("la B").
- Two developers expected to work on the repo (Abel + colleague), so `docs/api.md` is the
  coordination contract: frontend is built against it with mock data until the API exists.
- DnD: dnd-kit. Movement is applied on `onDragEnd` (drop), not `onDragOver`: mutating
  `SortableContext` items mid-drag made dnd-kit re-measure while dragging and could loop
  ("Maximum update depth exceeded") on fast cross-column drags. Trade-off: no live
  cross-column preview; the card follows the pointer via `DragOverlay` and lands on drop.
  Column `items` ids are memoized.
- Drag & drop is persisted by `PATCH /api/cards/:id/move`; the Playwright suite uses a
  route-intercepted in-memory API rather than a real database.
- Card detail is a modal (`CardDetail`) reusing the shared `CardFields` form; save applies
  the draft to board state, cancel/Escape/backdrop-close discard it.
- dnd-kit fires a trailing `click` after a drop; a ref guard (`justDraggedRef`, cleared on
  a 0 ms timeout) stops that click from opening the detail modal. Without it, every drop
  would also open the card.
- Mock `dueDate` values are ISO `YYYY-MM-DD` (mirroring `docs/api.md`) so the native date
  input works; display format ("12 dic") is derived with `Intl.DateTimeFormat`.
- Testing: Vitest 5 + @testing-library/react (jsdom) for component tests co-located as
  `*.test.tsx`; Playwright for e2e under `client/e2e/` with `webServer` auto-start.
  Scripts: `npm test` (vitest run), `npm run test:watch`, `npm run test:e2e` (root delegates
  to the client workspace). Vitest excludes `e2e/**`. The build (`tsc -b`) type-checks test files.
- Task creation: "+ Nueva tarea" opens `CreateCardDialog` (reuses `CardFields`); the
  admin-only action persists through `POST /api/cards`.
- Column management: columns are sortable horizontally (outer `SortableContext` +
  `horizontalListSortingStrategy`); dragging starts only from the header grip, reorder
  commits on drop. Rename is inline on the column title (Enter/blur commits, Escape
  cancels). New columns append empty via the "+ Añadir columna" ghost tile. Drags are
  distinguished with `data: { type: "column" | "card" }`, and nested card contexts are
  `disabled` while a column drags.
- Archiving is a soft delete through `POST /api/cards/:id/archive`; the modal closes on
  success and archived records are omitted from board reads.
- User management: "Usuarios" is admin-only and uses authenticated API reads/writes; passwords
  are hashed server-side and deactivated users cannot sign in or be assigned to new tasks.
- Project workflow: a project owns one board, board cards are user stories with Como/Quiero/Para
  fields, and the HU sequence is allocated atomically per project. The staged migration preserves
  existing cards by mapping their title to Quiero and description to Para.
- Vite/React versions: React 19, Vite 8, Tailwind 4 (@tailwindcss/vite).
- Next.js scaffold from the first attempt was removed (never pushed).

## Log

L1 — Original request (WhatsApp, 2026-12-03, verbatim):
"[09:28, 3/12/2026] Sofi tecnoros.ar: Lo haces entonces?
[09:28, 3/12/2026] Sofi tecnoros.ar: Más o menos
[09:28, 3/12/2026] Sofi tecnoros.ar: Que sea un CRM
[10:04, 3/12/2026] Abel: Si pasame las especificaciones
[10:22, 3/12/2026] Sofi tecnoros.ar: historias de usauri
[10:22, 3/12/2026] Sofi tecnoros.ar: requerimientos
[10:22, 3/12/2026] Sofi tecnoros.ar: que se muevan las tarjetas
[10:22, 3/12/2026] Sofi tecnoros.ar: nada muy complicado
[10:22, 3/12/2026] Sofi tecnoros.ar: y yo como amin
[10:22, 3/12/2026] Sofi tecnoros.ar: admin pueda poner las tareas
[10:22, 3/12/2026] Sofi tecnoros.ar: Que sea una mezcla entre
[10:22, 3/12/2026] Sofi tecnoros.ar: Trello y jira  me pidieron esto el repo esta vacio aun esto me dice github …or create a new repository on the command line
… antes de hacer algo dime como deberiamos empesar?"

L2 — Abel confirmed the product is real, not a demo: "no no es una demo es un producto que debemos crear para que organice al equipo de trabajo".

L3 — Abel asked to start with Sofi's core asks while open questions wait; confirmed S1-S8 cover them.

L4 — Abel stopped the first scaffold because the stack had not been agreed: "espero no codees no definimos el stacl". Next.js scaffold discarded; nothing was pushed.

L5 — Abel chose the stack: "la B" (React SPA + Express API + Postgres) and announced a colleague will likely join the project: "seguramente trabaje con otro compañero". Starting point agreed: frontend first, against the API contract.

L6 — T1-T3 implemented and verified: build green, Playwright drag simulated a card move between columns and the state survived a page reload (mock localStorage persistence).

L7 — Verification caught a real dnd-kit bug: a fast cross-column drag crashed the app with "Maximum update depth exceeded" (SortableContext re-measure loop while items mutated mid-drag). Fixed by moving cards only on drop and memoizing sortable item ids; re-verified with rapid drag bursts and reload persistence.

L8 — Open questions from `docs/spec.md` §9 still await Sofi; none blocks the board + drag & drop skeleton.

L9 — Abel confirmed the backend (T4) is built by his colleague and authorized the first push: "si lo hace mi compañero asi que pushea". Repo history was cleaned before the first push (discarded Next.js scaffold removed); `main` starts from the working React client + docs.

L10 — Pulled the colleague's backend (406bda1: npm workspaces, Express + Prisma, unified `npm run dev`, Vite `/api` proxy). Reviewed `GET /api/board`: shape matches `docs/api.md`. Two issues to raise with him: `server/.env.example` is missing from the repo (swallowed by `.gitignore` `.env.*`) and no migrations are committed under `server/prisma/migrations`.

L11 — T8 done per Abel's choice ("arranca por el 1"): card detail modal with editable title, description, priority, assignee and due date, built on a shared `CardFields` form (reused for T6 later). Browser pass verified: prefill, empty-title save disabled, save reflects on the card and survives reload, cancel/Escape/backdrop discard changes, drag still works and no modal opens after drop. Client still has no test runner (build + manual browser checks); adding Vitest + Playwright is a pending suggestion.

L12 — Abel approved the test runners ("ok sumalos"). Added Vitest + Testing Library + jsdom (5 component tests for CardDetail) and Playwright (3 e2e: board render, drag & drop persistence incl. the no-modal-after-drop guard, detail edit persistence). All green; build still passes. Root scripts `test` and `test:e2e` delegate to the client workspace.

L13 — T12 done test-first: wrote the S1/S2 tests first (RED: vitest import failure + 2 e2e failures on the missing "+ Nueva tarea" button), then implemented `CreateCardDialog` + `handleCreateCard`. GREEN: 7 unit + 5 e2e + build. Abel queued column management (S3) as the next frontend slice.

L14 — T13 done test-first (RED: 3 e2e failures on missing column affordances). Columns can now be created ("+ Añadir columna" ghost tile), renamed (click the title, inline input) and reordered by dragging the header grip; all persist to localStorage and survive reload. Nested dnd-kit pattern: outer horizontal SortableContext for columns with `data: { type: "column" }`, cards keep `data: { type: "card" }`, reorder commits on drop only (same loop lesson as L7). GREEN: 7 unit + 8 e2e + build. Note: `docs/spec.md` has uncommitted local edits not made by the agent (table reformat + one word in §9 question 1); left untouched.

L15 — Before pushing S3, Abel asked to pull first and check on the colleague ("primero has un pull ve si mi compañero backend hiso algo"): fetch showed no new commits from the colleague (remote only has `main`, unchanged since a193fca). S3 (`4a83194`) pushed per "si pushea S3"; everything synced.

L16 — T14 done test-first per "si continua" (RED: vitest failure on the missing Archivar button + 1 e2e failure). Cards are now archived from the detail modal footer (soft delete: `archived: true` persisted, filtered from view and counts). GREEN: 8 unit + 9 e2e + build (one tsc slip: the CardDetail test fixture was missing the new `archived` field — fixed). S1-S4 (Sofi's admin basics) are complete on the frontend.

L17 — S4 (`b9eda86`) pushed per "pushea"; GitHub synced.

L18 — T15 done test-first per "arranca" (RED: vitest import failure + 3 e2e failures). New "Usuarios" screen: team table (name, email, role select, active badge + toggle) and a create-user dialog (name/email/password/role; Crear disabled until filled). Users state lifted to App and persisted (`crm-users-v1`); `docs/api.md` user shape now includes `active`. GREEN: 10 unit + 12 e2e + build. Frontend is feature-complete for the mock stage (S1-S4, S7, S8 UI); what remains is API integration (T7) once the backend lands.

L19 — Completed the MVP integration: database-backed sessions and scrypt passwords, first-admin setup, role-checked user/card/column endpoints, and client login with persistent writes. Added the sessions migration and production seed bootstrap variables. Unit and browser tests use mocked/in-memory data; no real Supabase database is used by tests.

L20 — Recovered Sofi's explicit project-board requirements from the conversation. The prior
implementation followed the stale single-board spec instead; project overview, per-project
boards, Como/Quiero/Para and HU numbering are now being added. The new database migration has
not been deployed to Supabase.

L21 — Supabase dev DB configured and verified live from Abel's machine (2026-12-09): all 3
migrations are already applied ("schema is up to date") and the DB holds the team accounts
(Sofia Genta admin; Lisandro and Abel members) plus the "Equipo Tecnoros" project with 5
stories. Fixed the root dev flow: `npm run dev` from the repo root did not load `server/.env`
(dotenv resolves from `process.cwd()`), and the server `--watch` caused an infinite restart
loop with the Vite middleware (every restart recreates a temp config file the watcher picks
up). `dev`/`start` now delegate to the server workspace without `--watch`. Verified live: :3001
serves the app with `database: connected`. Full smoke test pending login credentials for
`abel@tecnoros.ar`.

L22 — Live smoke test (login → projects → board → card move) passed with one bug found:
`PATCH /api/cards/:id/move` failed with P2028 (Prisma's 5s interactive transaction timeout)
because the ~9-query transaction is slower than 5s on the remote Supabase DB (measured
~0.6-1.1s per query round-trip from Argentina; a board read takes ~2.8s). Fixed with a
client-level `transactionOptions` default in `server.js` (maxWait 10s, timeout 15s), which
also covers create/archive/column/user transactions. Verified: card move round-trip works
(Por hacer → En proceso → back, ~13s per move at current latency). Follow-ups: moving the
Supabase project to a closer region (e.g. sa-east-1) is the single biggest win for every
endpoint, and the move transaction could batch its position renumbering (currently one
update per affected card, with includes).
