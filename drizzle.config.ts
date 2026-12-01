import { defineConfig } from "drizzle-kit"
import * as dotenv from "dotenv"
import { urlDatabase } from "./src/db/url"

dotenv.config({ path: ".env" })

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: urlDatabase(process.env.DATABASE_URL!) },
})
