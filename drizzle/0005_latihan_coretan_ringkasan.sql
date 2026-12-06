ALTER TABLE "latihan_percobaan" ADD COLUMN "coretan" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "latihan_percobaan" ADD COLUMN "ringkasan" jsonb;