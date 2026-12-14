CREATE TABLE "carreiras" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" text NOT NULL,
	"vaga" smallint NOT NULL,
	"carro" varchar(40) NOT NULL,
	"semente" integer NOT NULL,
	"calendario" jsonb NOT NULL,
	"rival" jsonb NOT NULL,
	"gp" smallint DEFAULT 0 NOT NULL,
	"pontos" jsonb NOT NULL,
	"nomes" jsonb NOT NULL,
	"resultados" jsonb NOT NULL,
	"objetivo" jsonb,
	"terminada" boolean DEFAULT false NOT NULL,
	"posicao_final" smallint,
	"criada_em" timestamp with time zone DEFAULT now() NOT NULL,
	"terminada_em" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "semanas_premiadas" (
	"semana" char(10) PRIMARY KEY NOT NULL,
	"premiada_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tentativas_da_semana" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"semana" char(10) NOT NULL,
	"usuario_id" text NOT NULL,
	"posicao" smallint NOT NULL,
	"diferenca" real NOT NULL,
	"carro" varchar(40) NOT NULL,
	"criada_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "carreiras" ADD CONSTRAINT "carreiras_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tentativas_da_semana" ADD CONSTRAINT "tentativas_da_semana_usuario_id_usuarios_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "carreiras_usuario_idx" ON "carreiras" USING btree ("usuario_id","terminada");--> statement-breakpoint
CREATE INDEX "carreiras_campeoes_idx" ON "carreiras" USING btree ("terminada","posicao_final");--> statement-breakpoint
CREATE INDEX "tentativas_da_semana_idx" ON "tentativas_da_semana" USING btree ("semana","usuario_id");