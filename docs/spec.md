# CRM — Especificación de producto (v0.1)

Documento de trabajo. Origen: pedido de Sofi (Tecnoros) del 03/12/2026.
Estado: BORRADOR — pendiente de revisión y de confirmar los supuestos de la sección 8.

## 1. Pedido original (verbatim)

- "Que sea un CRM"
- "historias de usuario / requerimientos"
- "que se muevan las tarjetas"
- "nada muy complicado"
- "y yo como admin pueda poner las tareas"
- "Que sea una mezcla entre Trello y Jira"

## 2. Objetivo

Sistema web interno para organizar el trabajo del equipo: un tablero Kanban donde el admin
crea y asigna las tareas y el equipo las mueve según su avance. La mezcla pedida se traduce
así: de Trello, el tablero visual con tarjetas arrastrables; de Jira, el detalle de tarea con
estado, prioridad y responsable.

## 3. Alcance v1

- Login de usuarios del equipo (sin registro público: el admin crea las cuentas).
- Roles: **Admin** (gestiona tareas, columnas y usuarios) y **Miembro** (trabaja el tablero).
- Un tablero con columnas configurables por el admin (ej.: Pendiente / En curso / Listo).
- Tarjetas con: título, descripción, prioridad, asignado y fecha límite.
- Drag & drop de tarjetas entre columnas, persistido en base de datos.
- Detalle de tarjeta editable.
- UI en español, responsive (se usa también desde el celular).

## 4. Fuera de alcance v1 (a confirmar)

- Módulo CRM de clientes / leads / pipeline de ventas (ver pregunta abierta 1).
- Comentarios, adjuntos, notificaciones, historial de actividad y reportes.
- Multi-organización (varias empresas en la misma instalación).

## 5. Historias de usuario

| #  | Rol     | Historia                                                                 | Criterio de aceptación (resumen)                                                        |
|----|---------|--------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|
| S1 | Admin   | Crear una tarea con título, descripción, prioridad, asignado y fecha     | La tarea aparece en la primera columna y la ven todos los usuarios                       |
| S2 | Admin   | Asignar una tarea a un miembro                                           | El asignado se muestra en la tarjeta                                                    |
| S3 | Admin   | Crear, renombrar y ordenar columnas                                      | Las columnas se reflejan para todos los usuarios                                        |
| S4 | Admin   | Archivar una tarea                                                       | La tarea desaparece del tablero sin borrarse de la base                                 |
| S5 | Miembro | Ver el tablero completo con todas las tareas y su estado                 | Cada columna muestra sus tarjetas en el orden definido                                  |
| S6 | Miembro | Mover una tarjeta entre columnas con drag & drop                         | Al soltar se persiste; se mantiene tras recargar y el resto la ve actualizada           |
| S7 | Miembro | Abrir el detalle de una tarjeta y editarlo                               | Los cambios se guardan y se reflejan en la tarjeta del tablero                          |
| S8 | Admin   | Gestionar las cuentas del equipo (crear usuarios, asignar rol)           | Un usuario nuevo puede iniciar sesión; un desactivado no                              |

## 6. Modelo de datos (borrador)

- **User**: id, name, email, password_hash, role (`admin` | `member`), active, created_at
- **Board**: id, name
- **Column**: id, board_id, name, position
- **Card**: id, column_id, title, description, priority (`low` | `medium` | `high`),
  assignee_id?, due_date?, position, archived, created_by, updated_by, created_at, updated_at

## 7. Reglas de negocio

- Solo el admin crea y archiva tarjetas, y crea/renombra columnas.
- Los miembros pueden mover tarjetas y editar el detalle (confirmar en pregunta abierta 2).
- El orden de las tarjetas dentro de una columna se persiste.

## 8. Requerimientos no funcionales (v1)

- Contraseñas hasheadas; sesión con cookie httpOnly; HTTPS en producción.
- Auditoría mínima: quién creó y quién movió cada tarjeta (`created_by` / `updated_by`).
- Drag & drop fluido con persistencia inmediata; sin recarga de página.
- Deploy: a definir (stack B: SPA React estática + API Node/Express + Postgres gestionado).

## 9. Preguntas abiertas

1. **¿"CRM" es literal?** Sofi dijo "que sea un CRM", pero todo lo demás describe gestión de
   tareas estilo Trello/Jira. Supuesto v1: tablero de tareas del equipo, sin clientes. Si
   también quieren clientes/leads, es otro módulo y cambia el alcance.
2. ¿Los miembros pueden crear tareas, o solo mover y editar las asignadas?
3. ¿Notificaciones (email / WhatsApp) al asignar o mover una tarjeta?
4. ¿Cuántos usuarios y cuántos tableros se esperan?
5. ¿Fechas límite y prioridad entran en v1, o algo más simple?
