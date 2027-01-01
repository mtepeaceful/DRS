CREATE TABLE "curtidas" (
	"quem_id" text NOT NULL,
	"dono_id" text NOT NULL,
	"criada_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "curtidas_quem_id_dono_id_pk" PRIMARY KEY("quem_id","dono_id"),
	CONSTRAINT "curtidas_de_outra_pessoa" CHECK ("curtidas"."quem_id" <> "curtidas"."dono_id")
);
--> statement-breakpoint
ALTER TABLE "curtidas" ADD CONSTRAINT "curtidas_quem_id_usuarios_id_fk" FOREIGN KEY ("quem_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curtidas" ADD CONSTRAINT "curtidas_dono_id_usuarios_id_fk" FOREIGN KEY ("dono_id") REFERENCES "public"."usuarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "curtidas_dono" ON "curtidas" USING btree ("dono_id");