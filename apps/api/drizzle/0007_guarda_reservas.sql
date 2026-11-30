CREATE TABLE "reservas" (
	"chave" varchar(60) PRIMARY KEY NOT NULL,
	"dados" jsonb NOT NULL,
	"atualizada_em" timestamp with time zone DEFAULT now() NOT NULL
);
