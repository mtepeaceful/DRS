CREATE TABLE "corridas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo" varchar(12) NOT NULL,
	"criada_em" timestamp with time zone DEFAULT now() NOT NULL,
	"circuito" varchar(40) NOT NULL,
	"semente" integer NOT NULL,
	"piloto_id" text,
	"adversario_id" text,
	"carros" jsonb NOT NULL,
	"vencedor" smallint NOT NULL,
	"pontos" smallint
);
--> statement-breakpoint
ALTER TABLE "carteiras" ADD COLUMN "pontos" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "carteiras" ADD COLUMN "vitorias" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "carteiras" ADD COLUMN "corridas_valendo" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "corridas" ADD CONSTRAINT "corridas_piloto_id_usuarios_id_fk" FOREIGN KEY ("piloto_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "corridas" ADD CONSTRAINT "corridas_adversario_id_usuarios_id_fk" FOREIGN KEY ("adversario_id") REFERENCES "public"."usuarios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "corridas_piloto_idx" ON "corridas" USING btree ("piloto_id","criada_em");--> statement-breakpoint
CREATE INDEX "corridas_adversario_idx" ON "corridas" USING btree ("adversario_id","criada_em");