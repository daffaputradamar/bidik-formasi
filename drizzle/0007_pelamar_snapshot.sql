CREATE TABLE "pelamar_snapshot" (
	"id" serial PRIMARY KEY NOT NULL,
	"event" text NOT NULL,
	"waktu" timestamp with time zone NOT NULL,
	"per" text NOT NULL,
	"sumber_nama" text NOT NULL,
	"sumber_url" text NOT NULL,
	"per_instansi" jsonb NOT NULL,
	"total_pelamar" integer NOT NULL,
	"total_submit" integer NOT NULL,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "pelamar_snapshot_event_waktu" ON "pelamar_snapshot" USING btree ("event","waktu");