ALTER TABLE "carteiras" ADD COLUMN "dia" varchar(10);--> statement-breakpoint
ALTER TABLE "carteiras" ADD COLUMN "corridas_hoje" smallint DEFAULT 0 NOT NULL;