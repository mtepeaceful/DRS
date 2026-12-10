CREATE TABLE "desafios" (
	"codigo" varchar(16) PRIMARY KEY NOT NULL,
	"criador_id" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"expira_em" timestamp with time zone NOT NULL,
	"circuito" varchar(40) NOT NULL,
	"carro" jsonb NOT NULL,
	"nota" smallint NOT NULL
);
--> statement-breakpoint
ALTER TABLE "desafios" ADD CONSTRAINT "desafios_criador_id_usuarios_id_fk" FOREIGN KEY ("criador_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "desafios_criador_idx" ON "desafios" USING btree ("criador_id","criado_em");