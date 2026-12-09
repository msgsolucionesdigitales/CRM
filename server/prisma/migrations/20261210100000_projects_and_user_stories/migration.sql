CREATE TYPE "ColumnStage" AS ENUM ('todo', 'in_progress', 'done');

CREATE TABLE "projects" (
    "id" UUID NOT NULL,
    "number" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "next_story_number" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "boards" ADD COLUMN "project_id" UUID;
ALTER TABLE "columns" ADD COLUMN "stage" "ColumnStage";
ALTER TABLE "cards"
    ADD COLUMN "project_id" UUID,
    ADD COLUMN "story_number" INTEGER,
    ADD COLUMN "as_a" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "want" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "so_that" TEXT NOT NULL DEFAULT '';

INSERT INTO "projects" ("id", "number", "name")
SELECT
    "id",
    ROW_NUMBER() OVER (ORDER BY "id")::INTEGER,
    "name"
FROM "boards";

UPDATE "boards" SET "project_id" = "id";

UPDATE "columns"
SET
    "stage" = CASE LOWER("name")
        WHEN 'pendiente' THEN 'todo'::"ColumnStage"
        WHEN 'por hacer' THEN 'todo'::"ColumnStage"
        WHEN 'to do' THEN 'todo'::"ColumnStage"
        WHEN 'en curso' THEN 'in_progress'::"ColumnStage"
        WHEN 'en proceso' THEN 'in_progress'::"ColumnStage"
        WHEN 'in progress' THEN 'in_progress'::"ColumnStage"
        WHEN 'listo' THEN 'done'::"ColumnStage"
        WHEN 'completado' THEN 'done'::"ColumnStage"
        WHEN 'done' THEN 'done'::"ColumnStage"
        ELSE NULL
    END,
    "name" = CASE
        WHEN LOWER("name") IN ('pendiente', 'to do') THEN 'Por hacer'
        WHEN LOWER("name") IN ('en curso', 'in progress') THEN 'En proceso'
        WHEN LOWER("name") IN ('listo', 'done') THEN 'Completado'
        ELSE "name"
    END;

WITH numbered_cards AS (
    SELECT
        "cards"."id",
        "boards"."project_id",
        ROW_NUMBER() OVER (
            PARTITION BY "boards"."project_id"
            ORDER BY "cards"."created_at", "cards"."id"
        )::INTEGER AS "story_number"
    FROM "cards"
    JOIN "columns" ON "columns"."id" = "cards"."column_id"
    JOIN "boards" ON "boards"."id" = "columns"."board_id"
)
UPDATE "cards"
SET
    "project_id" = "numbered_cards"."project_id",
    "story_number" = "numbered_cards"."story_number",
    "want" = "cards"."title",
    "so_that" = "cards"."description"
FROM "numbered_cards"
WHERE "cards"."id" = "numbered_cards"."id";

UPDATE "projects"
SET "next_story_number" = COALESCE(
    (SELECT MAX("story_number") + 1 FROM "cards" WHERE "cards"."project_id" = "projects"."id"),
    1
);

ALTER TABLE "boards" ALTER COLUMN "project_id" SET NOT NULL;
ALTER TABLE "cards"
    ALTER COLUMN "project_id" SET NOT NULL,
    ALTER COLUMN "story_number" SET NOT NULL;

CREATE UNIQUE INDEX "projects_number_key" ON "projects"("number");
CREATE UNIQUE INDEX "boards_project_id_key" ON "boards"("project_id");
CREATE UNIQUE INDEX "cards_project_id_story_number_key" ON "cards"("project_id", "story_number");
ALTER TABLE "boards"
    ADD CONSTRAINT "boards_project_id_fkey"
    FOREIGN KEY ("project_id") REFERENCES "projects"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "cards"
    ADD CONSTRAINT "cards_project_id_fkey"
    FOREIGN KEY ("project_id") REFERENCES "projects"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

SELECT setval(
    pg_get_serial_sequence('"projects"', 'number'),
    COALESCE(MAX("number"), 1),
    COUNT(*) > 0
)
FROM "projects";
