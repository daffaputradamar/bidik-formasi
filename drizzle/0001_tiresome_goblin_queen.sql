CREATE TABLE "ai_pemakaian" (
	"user_id" text NOT NULL,
	"tanggal" date NOT NULL,
	"jumlah" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "ai_pemakaian_user_id_tanggal_pk" PRIMARY KEY("user_id","tanggal")
);
--> statement-breakpoint
CREATE TABLE "profil" (
	"user_id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"diubah" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- Shortlist menjadi milik tiap pengguna. Baris lama (sebelum ada login) tidak punya pemilik, jadi dibuang.
DELETE FROM "shortlist";--> statement-breakpoint
ALTER TABLE "shortlist" DROP CONSTRAINT "shortlist_pkey";--> statement-breakpoint
ALTER TABLE "shortlist" ADD COLUMN "user_id" text NOT NULL;--> statement-breakpoint
ALTER TABLE "shortlist" ADD CONSTRAINT "shortlist_user_id_formasi_id_pk" PRIMARY KEY("user_id","formasi_id");
