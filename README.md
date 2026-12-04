# CRM

Internal task board for the Tecnoros team — a Trello + Jira mix: Kanban columns with draggable
cards, and an admin role that creates, assigns and archives tasks.

- Product spec: [`docs/spec.md`](docs/spec.md)
- API contract: [`docs/api.md`](docs/api.md)
- Build tracking: [`odd/tasks/crm-mvp.md`](odd/tasks/crm-mvp.md)

## Structure

- `client/` — React + Vite + TypeScript SPA (Tailwind 4, dnd-kit).
- `server/` — Node/Express API with Prisma and PostgreSQL.

## Cómo levantar el proyecto

Instalá todas las dependencias desde la raíz la primera vez, y cada vez que cambien los
manifiestos:

```bash
npm install
```

Copiá `server/.env.example` a `server/.env` y completá `DATABASE_URL` y `DIRECT_URL` con tus
URLs de PostgreSQL local, Neon o Supabase. En Supabase, las encontrás en **Project Settings >
Database**; usa la URL del pooler para `DATABASE_URL` y la URL directa para `DIRECT_URL`.
No subas `server/.env` al repositorio ni compartas sus credenciales.

Creá las tablas y el tablero inicial:

```bash
npm run db:migrate -- --name init
npm run db:seed
```

Levantá backend y cliente en paralelo desde la raíz:

```bash
npm run dev
```

- Cliente: <http://localhost:5173>
- API: <http://localhost:3001/api/health>

`GET /api/health` comprueba la conexión a la base y `GET /api/board` devuelve el tablero inicial
y sus columnas. Prisma se conecta a PostgreSQL directamente; no requiere `@supabase/supabase-js`.
Sin configurar `server/.env`, el servidor inicia, pero `/api/health` devuelve `503`.

El cliente está hecho con React, TypeScript y Vite; por ahora sigue usando datos mock hasta
completar la integración con la API. Para ejecutar su linter: `npm run lint -w client`.

## Comandos útiles

- `npm run build` — compila el cliente.
- `npm run prisma:generate -w server` — genera el cliente Prisma.
- `npm run db:migrate -- --name <nombre>` — crea y aplica una migración.
- `npm run db:seed` — inicializa el tablero.
