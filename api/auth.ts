import type { IncomingMessage, ServerResponse } from "node:http"
import { getPool, readJsonBody, sendJson } from "./_db.js"

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
) {
  if (req.method !== "POST") {
    return sendJson(res, 405, { error: "Method not allowed" })
  }

  try {
    const body = await readJsonBody<{
      action?: string
      email?: string
      password?: string
      userId?: string
    }>(req)

    const pool = getPool()

    if (body.action === "login") {
      const email = String(body.email || "").trim().toLowerCase()
      const password = String(body.password || "").trim()

      if (!email || !password) {
        return sendJson(res, 400, {
          user: null,
          error: "Email dan kata sandi wajib diisi.",
        })
      }

      const result = await pool.query(
        `SELECT id, email, full_name, role, is_active,
                (password_hash = crypt($2, password_hash)) AS password_ok
         FROM public.app_users
         WHERE lower(email) = $1
         LIMIT 1`,
        [email, password],
      )

      const row = result.rows[0]
      if (!row || !row.password_ok) {
        return sendJson(res, 401, {
          user: null,
          error: "Email atau kata sandi salah.",
        })
      }

      if (!row.is_active) {
        return sendJson(res, 403, {
          user: null,
          error: "Akun ini sedang dinonaktifkan oleh administrator.",
        })
      }

      return sendJson(res, 200, {
        user: {
          id: row.id,
          email: row.email,
          fullName: row.full_name,
          role: row.role,
        },
        error: null,
      })
    }

    if (body.action === "session" && body.userId) {
      const result = await pool.query(
        `SELECT id, email, full_name, role, is_active
         FROM public.app_users
         WHERE id = $1
         LIMIT 1`,
        [String(body.userId)],
      )
      const row = result.rows[0]
      if (!row || !row.is_active) {
        return sendJson(res, 200, { user: null })
      }
      return sendJson(res, 200, {
        user: {
          id: row.id,
          email: row.email,
          fullName: row.full_name,
          role: row.role,
        },
      })
    }

    return sendJson(res, 400, { error: "Unknown auth action" })
  } catch (err: any) {
    console.error("Neon auth API error:", err)
    return sendJson(res, 500, {
      user: null,
      error: "Gagal menghubungi server autentikasi Neon.",
    })
  }
}
