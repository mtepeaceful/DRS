CREATE TABLE "garagens" (
	"usuario_id" text PRIMARY KEY NOT NULL,
	"vagas" jsonb NOT NULL,
	"exposto" smallint,
	"atualizada_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "garagens_exposto_valido" CHECK ("garagens"."exposto" is null or "garagens"."exposto" >= 0)
);
--> statement-breakpoint
ALTER TABLE "garagens" ADD CONSTRAINT "garagens_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;