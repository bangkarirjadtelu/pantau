import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import pg from "pg"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const sqlPath = path.join(__dirname, "neon_schema.sql")
const sql = fs.readFileSync(sqlPath, "utf8")

const connectionString =
  process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
if (!connectionString) {
  console.error("Missing DATABASE_URL_UNPOOLED or DATABASE_URL in environment.")
  process.exit(1)
}

const client = new pg.Client({
  connectionString,
  ssl: { rejectUnauthorized: false },
})

try {
  await client.connect()
  await client.query(sql)
  const tables = await client.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name",
  )
  const sotkCount = await client.query("SELECT count(*)::int AS c FROM public.sotk_positions")
  const userCount = await client.query("SELECT count(*)::int AS c FROM public.app_users")
  console.log("Migration complete.")
  console.log("Tables:", tables.rows.map((r) => r.table_name).join(", "))
  console.log("SOTK positions:", sotkCount.rows[0].c)
  console.log("Seeded users:", userCount.rows[0].c)
} finally {
  await client.end()
}
