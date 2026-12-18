CREATE TABLE "jornada_do_piloto" (
	"usuario_id" text PRIMARY KEY NOT NULL,
	"divisao" varchar(4) DEFAULT 'kart' NOT NULL,
	"contratos" jsonb NOT NULL,
	"rival" jsonb,
	"atualizada_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "carreiras" ADD COLUMN "divisao" varchar(4) DEFAULT 'f1' NOT NULL;--> statement-breakpoint
ALTER TABLE "carreiras" ADD COLUMN "promocao" varchar(10) DEFAULT 'nenhuma' NOT NULL;--> statement-breakpoint
ALTER TABLE "jornada_do_piloto" ADD CONSTRAINT "jornada_do_piloto_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;