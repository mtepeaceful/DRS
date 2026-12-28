CREATE TABLE "trocas_de_cartas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"de_id" text NOT NULL,
	"para_id" text NOT NULL,
	"da" varchar(60) NOT NULL,
	"quer" varchar(60) NOT NULL,
	"criada_em" timestamp with time zone DEFAULT now() NOT NULL,
	"feita_em" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "trocas_de_cartas" ADD CONSTRAINT "trocas_de_cartas_de_id_usuarios_id_fk" FOREIGN KEY ("de_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trocas_de_cartas" ADD CONSTRAINT "trocas_de_cartas_para_id_usuarios_id_fk" FOREIGN KEY ("para_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "trocas_de_cartas_de" ON "trocas_de_cartas" USING btree ("de_id");--> statement-breakpoint
CREATE INDEX "trocas_de_cartas_para" ON "trocas_de_cartas" USING btree ("para_id");