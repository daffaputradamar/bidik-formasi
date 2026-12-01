import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"
import * as schema from "./schema"
import { urlDatabase } from "./url"

// Driver `pg` biasa: jalan di Postgres lokal (Docker) maupun Neon, cukup ganti DATABASE_URL.
// Satu pool dipakai ulang lintas hot-reload di mode dev.
const g = globalThis as unknown as { __sscasnPool?: Pool }

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL belum diisi. Salin .env.example menjadi .env lalu jalankan `pnpm db:up`.")
}

const pool = (g.__sscasnPool ??= new Pool({ connectionString: urlDatabase(process.env.DATABASE_URL), max: 5 }))

export const db = drizzle({ client: pool, schema })
export { schema }
