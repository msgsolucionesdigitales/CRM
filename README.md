# CRM

Internal task board for the Tecnoros team — a Trello + Jira mix: Kanban columns with draggable
cards, and an admin role that creates, assigns and archives tasks.

- Product spec: [`docs/spec.md`](docs/spec.md)
- API contract: [`docs/api.md`](docs/api.md)
- Build tracking: [`odd/tasks/crm-mvp.md`](odd/tasks/crm-mvp.md)

## Structure

- `client/` — React + Vite + TypeScript SPA (Tailwind 4, dnd-kit).
- `server/` — Node/Express API (pending; see `docs/api.md`).

## Run the client

```bash
cd client
npm install
npm run dev
```

The board currently runs on mock data (`client/src/data/mock.ts`) with local demo persistence
(localStorage). Real persistence arrives with the API.
