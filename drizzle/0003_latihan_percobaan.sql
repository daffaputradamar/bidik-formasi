CREATE TABLE "latihan_percobaan" (
	"latihan_id" uuid NOT NULL,
	"ke" integer NOT NULL,
	"mulai" timestamp with time zone DEFAULT now() NOT NULL,
	"selesai" timestamp with time zone,
	"jawaban" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"skor" jsonb,
	CONSTRAINT "latihan_percobaan_latihan_id_ke_pk" PRIMARY KEY("latihan_id","ke")
);
--> statement-breakpoint
ALTER TABLE "latihan_percobaan" ADD CONSTRAINT "latihan_percobaan_latihan_id_latihan_id_fk" FOREIGN KEY ("latihan_id") REFERENCES "public"."latihan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
-- Tryouts already started keep their attempt as attempt 1.
INSERT INTO "latihan_percobaan" ("latihan_id", "ke", "mulai", "selesai", "jawaban", "skor")
SELECT "id", 1, "mulai", "selesai", "jawaban", "skor" FROM "latihan" WHERE "mulai" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "latihan" DROP COLUMN "mulai";--> statement-breakpoint
ALTER TABLE "latihan" DROP COLUMN "selesai";--> statement-breakpoint
ALTER TABLE "latihan" DROP COLUMN "jawaban";--> statement-breakpoint
ALTER TABLE "latihan" DROP COLUMN "skor";