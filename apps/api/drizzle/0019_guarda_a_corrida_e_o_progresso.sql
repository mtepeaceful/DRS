CREATE TABLE "corridas_em_andamento" (
	"usuario_id" text PRIMARY KEY NOT NULL,
	"id" uuid NOT NULL,
	"dados" jsonb NOT NULL,
	"atualizada_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "progresso_dos_jogadores" (
	"usuario_id" text PRIMARY KEY NOT NULL,
	"xp" integer DEFAULT 0 NOT NULL,
	"sequencia" integer DEFAULT 0 NOT NULL,
	"ultimo_dia" varchar(10),
	"missoes" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"creditos_do_dia" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "carreiras" ADD COLUMN "carro_guardado" jsonb;--> statement-breakpoint
ALTER TABLE "corridas_em_andamento" ADD CONSTRAINT "corridas_em_andamento_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "progresso_dos_jogadores" ADD CONSTRAINT "progresso_dos_jogadores_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;