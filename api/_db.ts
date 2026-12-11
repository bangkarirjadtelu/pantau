import type { IncomingMessage, ServerResponse } from "node:http"
import pg from "pg"

const { Pool } = pg
type PoolType = InstanceType<typeof Pool>

const globalForPg = globalThis as typeof globalThis & {
  __pantauPgPool?: PoolType
}

export function getPool(): PoolType {
  if (!globalForPg.__pantauPgPool) {
    const connectionString = process.env.DATABASE_URL
    if (!connectionString) {
      throw new Error("DATABASE_URL is not configured.")
    }
    globalForPg.__pantauPgPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 10000,
    })
  }
  return globalForPg.__pantauPgPool
}

export async function readJsonBody<T = Record<string, any>>(
  req: IncomingMessage & { body?: unknown },
): Promise<T> {
  if (req.body && typeof req.body === "object") {
    return req.body as T
  }
  if (typeof req.body === "string" && req.body.trim()) {
    return JSON.parse(req.body) as T
  }
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim()
  if (!raw) return {} as T
  return JSON.parse(raw) as T
}

export function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
): void {
  res.statusCode = status
  res.setHeader("Content-Type", "application/json; charset=utf-8")
  res.end(JSON.stringify(payload))
}
