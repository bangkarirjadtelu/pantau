import type { IncomingMessage, ServerResponse } from "node:http"
import { getPool, readJsonBody, sendJson } from "./_db.js"

const MASTER_ADMIN_EMAIL = "admin@univ.ac.id"

const ALLOWED_ROLES = new Set([
  "Superadmin",
  "Kaur",
  "Kabag",
  "Direktur Karir dan Pengembangan Alumni",
])

function mapUserRow(row: any) {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    picShortName: row.pic_short_name || undefined,
    phone: row.phone || undefined,
    isDrafter: Boolean(row.is_drafter),
    isActive: row.is_active !== false,
    createdAt: row.created_at ? String(row.created_at) : undefined,
  }
}

async function verifyMasterAdmin(
  pool: ReturnType<typeof getPool>,
  actorId: string,
  actorEmail?: string,
) {
  const emailCandidate =
    String(actorEmail || "").trim().toLowerCase() ||
    (actorId.startsWith("local-") ? actorId.slice(6).toLowerCase() : "")
  if (!actorId && !emailCandidate) return false
  const res = await pool.query(
    `SELECT email, is_active
     FROM public.app_users
     WHERE id = $1 OR ($2 <> '' AND lower(email) = $2)
     LIMIT 1`,
    [actorId || "", emailCandidate],
  )
  const actor = res.rows[0]
  return Boolean(
    actor &&
      actor.is_active &&
      String(actor.email || "").toLowerCase() === MASTER_ADMIN_EMAIL,
  )
}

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
      actorId?: string
      actorEmail?: string
      targetUserId?: string
      fullName?: string
      picShortName?: string
      phone?: string
      role?: string
      isDrafter?: boolean
      isActive?: boolean
      newPassword?: string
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
        `SELECT id, email, full_name, pic_short_name, phone, role, is_drafter, is_active, created_at,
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
        user: mapUserRow(row),
        error: null,
      })
    }

    if (body.action === "session" && (body.userId || body.email)) {
      const uid = String(body.userId || "").trim()
      const emailLookup = String(
        body.email || (uid.startsWith("local-") ? uid.slice(6) : ""),
      )
        .trim()
        .toLowerCase()
      const result = await pool.query(
        `SELECT id, email, full_name, pic_short_name, phone, role, is_drafter, is_active, created_at
         FROM public.app_users
         WHERE id = $1 OR ($2 <> '' AND lower(email) = $2)
         LIMIT 1`,
        [uid, emailLookup],
      )
      const row = result.rows[0]
      if (!row || !row.is_active) {
        return sendJson(res, 200, { user: null })
      }
      return sendJson(res, 200, { user: mapUserRow(row) })
    }

    if (body.action === "updateProfile") {
      const userId = String(body.userId || "").trim()
      const emailLookup = String(
        body.email || (userId.startsWith("local-") ? userId.slice(6) : ""),
      )
        .trim()
        .toLowerCase()
      const fullName = String(body.fullName || "").trim()
      const phone = String(body.phone || "").trim() || null
      const newPassword = String(body.newPassword || "").trim()

      if ((!userId && !emailLookup) || !fullName) {
        return sendJson(res, 400, { error: "Nama tampilan wajib diisi." })
      }
      if (newPassword && newPassword.length < 6) {
        return sendJson(res, 400, {
          error: "Kata sandi baru minimal 6 karakter.",
        })
      }

      const result = newPassword
        ? await pool.query(
            `UPDATE public.app_users
             SET full_name = $3,
                 phone = COALESCE($4, phone),
                 password_hash = crypt($5, gen_salt('bf')),
                 updated_at = now()
             WHERE (id = $1 OR ($2 <> '' AND lower(email) = $2)) AND is_active = true
             RETURNING id, email, full_name, pic_short_name, phone, role, is_drafter, is_active, created_at`,
            [userId, emailLookup, fullName, phone, newPassword],
          )
        : await pool.query(
            `UPDATE public.app_users
             SET full_name = $3,
                 phone = COALESCE($4, phone),
                 updated_at = now()
             WHERE (id = $1 OR ($2 <> '' AND lower(email) = $2)) AND is_active = true
             RETURNING id, email, full_name, pic_short_name, phone, role, is_drafter, is_active, created_at`,
            [userId, emailLookup, fullName, phone],
          )

      if (!result.rows[0]) {
        return sendJson(res, 404, { error: "Akun pengguna tidak ditemukan." })
      }
      return sendJson(res, 200, { user: mapUserRow(result.rows[0]), error: null })
    }

    if (body.action === "listUsers") {
      const allowed = await verifyMasterAdmin(
        pool,
        String(body.actorId || ""),
        body.actorEmail,
      )
      if (!allowed) {
        return sendJson(res, 403, {
          error: "Hanya admin@univ.ac.id yang dapat mengelola daftar akun.",
        })
      }
      const result = await pool.query(
        `SELECT id, email, full_name, pic_short_name, phone, role, is_drafter, is_active, created_at
         FROM public.app_users
         ORDER BY created_at ASC, email ASC`,
      )
      return sendJson(res, 200, {
        users: result.rows.map(mapUserRow),
        error: null,
      })
    }

    if (body.action === "createUser") {
      const allowed = await verifyMasterAdmin(
        pool,
        String(body.actorId || ""),
        body.actorEmail,
      )
      if (!allowed) {
        return sendJson(res, 403, {
          error: "Hanya admin@univ.ac.id yang dapat menambah akun baru.",
        })
      }
      const email = String(body.email || "").trim().toLowerCase()
      const fullName = String(body.fullName || "").trim()
      const picShortName = String(body.picShortName || "").trim() || null
      const phone = String(body.phone || "").trim() || null
      const role = String(body.role || "Superadmin").trim()
      const password = String(body.password || "").trim()
      const isDrafter = body.isDrafter !== undefined ? Boolean(body.isDrafter) : role === "Superadmin"

      if (!email || !email.includes("@")) {
        return sendJson(res, 400, { error: "Format email tidak valid." })
      }
      if (!fullName) {
        return sendJson(res, 400, { error: "Nama lengkap wajib diisi." })
      }
      if (!ALLOWED_ROLES.has(role)) {
        return sendJson(res, 400, { error: "Peran pengguna tidak valid." })
      }
      if (password.length < 6) {
        return sendJson(res, 400, { error: "Kata sandi minimal 6 karakter." })
      }

      const dup = await pool.query(
        `SELECT id FROM public.app_users WHERE lower(email) = $1 LIMIT 1`,
        [email],
      )
      if (dup.rows.length > 0) {
        return sendJson(res, 409, {
          error: "Email tersebut sudah terdaftar.",
        })
      }

      const newId = `u-${crypto.randomUUID().slice(0, 8)}`
      const inserted = await pool.query(
        `INSERT INTO public.app_users (
          id, email, password_hash, full_name, pic_short_name, phone, role, is_drafter, is_active
        ) VALUES (
          $1, $2, crypt($3, gen_salt('bf')), $4, $5, $6, $7, $8, true
        )
        RETURNING id, email, full_name, pic_short_name, phone, role, is_drafter, is_active, created_at`,
        [newId, email, password, fullName, picShortName, phone, role, isDrafter],
      )
      return sendJson(res, 200, {
        user: mapUserRow(inserted.rows[0]),
        error: null,
      })
    }

    if (body.action === "updateUser") {
      const allowed = await verifyMasterAdmin(
        pool,
        String(body.actorId || ""),
        body.actorEmail,
      )
      if (!allowed) {
        return sendJson(res, 403, {
          error: "Hanya admin@univ.ac.id yang dapat mengubah akun pengguna.",
        })
      }
      const targetUserId = String(body.targetUserId || "").trim()
      const fullName = String(body.fullName || "").trim()
      const picShortName = String(body.picShortName || "").trim() || null
      const phone = String(body.phone || "").trim() || null
      const role = String(body.role || "").trim()
      const isDrafter = Boolean(body.isDrafter)
      const isActive = body.isActive !== false
      const newPassword = String(body.newPassword || "").trim()

      if (!targetUserId || !fullName) {
        return sendJson(res, 400, { error: "Nama pengguna wajib diisi." })
      }
      if (!ALLOWED_ROLES.has(role)) {
        return sendJson(res, 400, { error: "Peran pengguna tidak valid." })
      }
      if (newPassword && newPassword.length < 6) {
        return sendJson(res, 400, {
          error: "Kata sandi baru minimal 6 karakter.",
        })
      }

      const updated = newPassword
        ? await pool.query(
            `UPDATE public.app_users
             SET full_name = $2,
                 pic_short_name = $3,
                 phone = $4,
                 role = $5,
                 is_drafter = $6,
                 is_active = $7,
                 password_hash = crypt($8, gen_salt('bf')),
                 updated_at = now()
             WHERE id = $1
             RETURNING id, email, full_name, pic_short_name, phone, role, is_drafter, is_active, created_at`,
            [targetUserId, fullName, picShortName, phone, role, isDrafter, isActive, newPassword],
          )
        : await pool.query(
            `UPDATE public.app_users
             SET full_name = $2,
                 pic_short_name = $3,
                 phone = $4,
                 role = $5,
                 is_drafter = $6,
                 is_active = $7,
                 updated_at = now()
             WHERE id = $1
             RETURNING id, email, full_name, pic_short_name, phone, role, is_drafter, is_active, created_at`,
            [targetUserId, fullName, picShortName, phone, role, isDrafter, isActive],
          )

      if (!updated.rows[0]) {
        return sendJson(res, 404, { error: "Akun tidak ditemukan." })
      }
      return sendJson(res, 200, {
        user: mapUserRow(updated.rows[0]),
        error: null,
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
