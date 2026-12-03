# CRM MVP — team task board (Trello + Jira mix)

Objective: internal web app to organize the Tecnoros team's work: a Kanban board where the admin
(Sofi) creates and assigns tasks and the team moves cards as work advances.
Branch: `feat/crm-mvp` (main holds the initial commit; nothing pushed to GitHub yet).
Delivery strategy: ask-on-risk (decide PR slicing at the first push/PR).
Test runner: `npm run build` (tsc + vite); Playwright smoke used for the drag & drop check.

## Specs

Source of truth: `docs/spec.md` (v0.1). IDs below are stable.

- S1 — Admin creates a task (title, description, priority, assignee, due date); it appears in the first column, visible to all users.
- S2 — Admin assigns a task to a member; the assignee shows on the card.
- S3 — Admin creates, renames and reorders columns; reflected for all users.
- S4 — Admin archives a task; it disappears from the board without hard delete.
- S5 — Member sees the full board with all tasks and their state, ordered per column.
- S6 — Member moves a card between columns via drag & drop; persisted on drop, survives reload, other users see it updated.
- S7 — Member opens the card detail and edits it; changes save and reflect on the board card.
- S8 — Admin manages team accounts (create users, set role); a new user can log in, a deactivated one cannot.

Quoted from Sofi (verbatim): "historias de usuario", "requerimientos", "que se muevan las tarjetas",
"nada muy complicado", "y yo como admin pueda poner las tareas", "Que sea una mezcla entre Trello y jira".

## Tasks

| #  | Task | S# | Route | Status | Commit / evidence |
|----|------|----|-------|--------|-------------------|
| T1 | Repo layout + Vite React client scaffold (stack B) | — | inline | done | feat commit |
| T2 | API contract draft (`docs/api.md`) | S1-S8 | inline | done | feat commit |
| T3 | Kanban board UI + drag & drop with mock data | S5, S6 | inline | done | build + Playwright drag check (card moved, survived reload) |
| T4 | Server scaffold: Express + Prisma + Postgres | S1-S8 | delegated | pending | colleague's, from `docs/api.md` |
| T5 | Auth API + roles | S1, S8 | pending | pending | |
| T6 | Board / columns / cards API | S1-S5 | pending | pending | |
| T7 | Client ↔ API integration (replace mocks and localStorage) | S5, S6 | pending | pending | |
| T8 | Card detail view and edit | S7 | pending | pending | |
| T9 | User management for admin | S8 | pending | pending | |
| T10 | Deploy prep (Postgres, env, static client build) | — | pending | pending | |

## Decisions

- Stack chosen by Abel: **B — React SPA (Vite) + Node/Express API + Postgres** ("la B").
- Two developers expected to work on the repo (Abel + colleague), so `docs/api.md` is the
  coordination contract: frontend is built against it with mock data until the API exists.
- DnD: dnd-kit. Movement is applied on `onDragEnd` (drop), not `onDragOver`: mutating
  `SortableContext` items mid-drag made dnd-kit re-measure while dragging and could loop
  ("Maximum update depth exceeded") on fast cross-column drags. Trade-off: no live
  cross-column preview; the card follows the pointer via `DragOverlay` and lands on drop.
  Column `items` ids are memoized.
- Drag & drop persists in `localStorage` during the mock stage only; real persistence lands
  with T7.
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
