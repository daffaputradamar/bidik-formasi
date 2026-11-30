CREATE TABLE "formasi" (
	"id" text PRIMARY KEY NOT NULL,
	"event" text NOT NULL,
	"instansi" text NOT NULL,
	"pengadaan" text NOT NULL,
	"jenis" text NOT NULL,
	"jabatan_kode" text NOT NULL,
	"jabatan" text NOT NULL,
	"jenjang" text[] NOT NULL,
	"pendidikan" text[] NOT NULL,
	"lokasi" text NOT NULL,
	"unit" text NOT NULL,
	"disabilitas" boolean DEFAULT false NOT NULL,
	"jumlah" integer NOT NULL,
	"usia_min" integer,
	"usia_max" integer,
	"jobdesc" text,
	"gaji_min" integer,
	"gaji_max" integer,
	"butuh_str" boolean DEFAULT false NOT NULL,
	"syarat" text[] NOT NULL
);
--> statement-breakpoint
CREATE TABLE "persyaratan" (
	"id" text PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"wajib" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shortlist" (
	"formasi_id" text PRIMARY KEY NOT NULL,
	"catatan" text DEFAULT '' NOT NULL,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sinkronisasi" (
	"id" serial PRIMARY KEY NOT NULL,
	"sumber" text NOT NULL,
	"diambil" timestamp with time zone DEFAULT now() NOT NULL,
	"total_formasi" integer NOT NULL,
	"total_kebutuhan" integer NOT NULL,
	"total_instansi" integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX "formasi_instansi_idx" ON "formasi" USING btree ("instansi");