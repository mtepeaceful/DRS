ALTER TABLE "corridas" ADD COLUMN "versao" smallint DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "corridas" ADD COLUMN "voltas" smallint;--> statement-breakpoint
ALTER TABLE "corridas" ADD COLUMN "rival" smallint;--> statement-breakpoint
ALTER TABLE "corridas" ADD COLUMN "decisoes" jsonb;