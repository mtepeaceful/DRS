CREATE TABLE "carteiras" (
	"usuario_id" text PRIMARY KEY NOT NULL,
	"creditos" integer NOT NULL,
	"inventario" jsonb NOT NULL,
	"atualizada_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "carteiras_creditos_positivos" CHECK ("carteiras"."creditos" >= 0)
);
--> statement-breakpoint
ALTER TABLE "carteiras" ADD CONSTRAINT "carteiras_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;