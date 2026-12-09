# CRM — Especificación de producto

## Objetivo

CRM interno para organizar el trabajo por proyectos, con tableros estilo Kanban e historias
de usuario movibles. La pantalla general organiza proyectos; no muestra tareas sueltas.

## Flujo principal

1. El tablero general muestra los proyectos y el porcentaje completado de cada uno.
2. El porcentaje se calcula como historias de usuario completadas / historias activas totales.
   Un proyecto sin historias muestra 0%.
3. Al abrir un proyecto, se ve su propio tablero y sus historias.
4. Cada historia se mueve entre **Por hacer**, **En proceso** y **Completado**.
5. Cada historia contiene el formato:
   - **N.º H.U.**: automático y único dentro del proyecto (`PROY-01-HU-001`).
   - **Como**: rol o persona que necesita algo.
   - **Quiero**: acción o capacidad solicitada.
   - **Para**: beneficio o resultado esperado.
   - Además: prioridad, responsable y fecha límite.

## Roles

- **Admin**: crea proyectos e historias, gestiona columnas y usuarios, y archiva historias.
- **Miembro**: ve proyectos, mueve historias y edita su detalle.
- El servidor aplica permisos; ocultar controles en el cliente no sustituye la autorización.

## Modelo de dominio

- Un proyecto tiene un identificador de proyecto, nombre, descripción y exactamente un tablero.
- Un tablero pertenece a un único proyecto y contiene columnas.
- Una historia pertenece a un proyecto y a una columna de su tablero. Su número se genera de
  forma segura y secuencial dentro del proyecto.
- El progreso cuenta historias no archivadas; solo las ubicadas en una columna con etapa
  `Completado` cuentan como completas.
- Las historias existentes se conservan al migrar: título pasa a **Quiero**, descripción
  pasa a **Para**, y **Como** queda vacío para completar después.

## Fuera de alcance

- Clientes, leads y pipeline de ventas.
- Comentarios, adjuntos, notificaciones e historial de actividad.
- Multi-organización.
