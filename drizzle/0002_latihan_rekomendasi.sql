CREATE TABLE "latihan" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL,
	"durasi_menit" integer NOT NULL,
	"mulai" timestamp with time zone,
	"selesai" timestamp with time zone,
	"jawaban" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"skor" jsonb
);
--> statement-breakpoint
CREATE TABLE "latihan_bagian" (
	"latihan_id" uuid NOT NULL,
	"urutan" integer NOT NULL,
	"subtes" text NOT NULL,
	"topik" text NOT NULL,
	"jumlah" integer NOT NULL,
	"soal" jsonb,
	"diklaim" timestamp with time zone,
	"galat" text,
	CONSTRAINT "latihan_bagian_latihan_id_urutan_pk" PRIMARY KEY("latihan_id","urutan")
);
--> statement-breakpoint
CREATE TABLE "rekomendasi" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL,
	"ringkasan" text NOT NULL,
	"hasil" jsonb NOT NULL,
	"dinilai" integer NOT NULL,
	"saringan" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
ALTER TABLE "latihan_bagian" ADD CONSTRAINT "latihan_bagian_latihan_id_latihan_id_fk" FOREIGN KEY ("latihan_id") REFERENCES "public"."latihan"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "latihan_user_idx" ON "latihan" USING btree ("user_id","dibuat");--> statement-breakpoint
CREATE INDEX "rekomendasi_user_idx" ON "rekomendasi" USING btree ("user_id","dibuat");