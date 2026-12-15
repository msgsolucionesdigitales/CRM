# CRM

CRM interno del equipo Tecnoros: tablero general de proyectos con progreso y tableros Kanban
por proyecto, donde las tarjetas representan historias de usuario con formato Como/Quiero/Para.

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
URLs de PostgreSQL local, Neon o Supabase. En Supabase, usa una URL del pooler transaccional
para `DATABASE_URL` y la URL de sesión/directa para `DIRECT_URL`. No subas `server/.env` al
repositorio ni compartas sus credenciales.

Aplicá las migraciones incluidas y crea el proyecto inicial:

```bash
npm run db:deploy -w server
npm run db:seed
```

En desarrollo, el primer acceso local crea el administrador inicial (mínimo 10 caracteres).
En producción, configura `ADMIN_NAME`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` en el entorno antes
de ejecutar el seed; la ruta de configuración inicial está deshabilitada.

Para recuperar contraseñas en producción, configura `RESEND_API_KEY`, `EMAIL_FROM` (un remitente
verificado en Resend) y `APP_URL` en el servicio de Render. Aplicá las migraciones pendientes
con `npm run db:deploy -w server` después de desplegar cambios de esquema.

Levantá la aplicación desde la raíz:

```bash
npm run dev
```

- Aplicación: <http://localhost:3001>
- Health check: <http://localhost:3001/api/health>

El servidor sirve React mediante Vite middleware durante el desarrollo y `client/dist` en
producción. `GET /api/health` comprueba la conexión a la base. El tablero general muestra
proyectos y su avance; cada proyecto tiene un tablero propio de historias numeradas
automáticamente (`PROY-01-HU-001`). Proyectos, historias, columnas y usuarios requieren
sesión; los permisos se verifican también en el servidor. Prisma se conecta a PostgreSQL;
no requiere `@supabase/supabase-js`.

Las pruebas unitarias no usan la base real. La suite e2e intercepta `/api` con un backend de
prueba en memoria:

## Comandos útiles

- `npm run build` — compila el cliente.
- `npm test` — pruebas de cliente y servidor.
- `npm run test:e2e` — pruebas de navegador con API simulada.
- `npm run lint -w client` — linter del cliente.
- `npm run prisma:generate -w server` — genera el cliente Prisma.
- `npm run db:migrate -- --name <nombre>` — crea y aplica una migración de desarrollo.
- `npm run db:deploy -w server` — aplica migraciones existentes.
- `npm run db:seed` — inicializa el tablero.

**Seguridad:** las credenciales de base de datos compartidas anteriormente en la conversación
deben considerarse expuestas. Rotá la contraseña del proyecto PostgreSQL/Supabase y actualiza
`server/.env` antes de usarlo con datos reales.
