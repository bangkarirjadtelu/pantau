import type { IncomingMessage, ServerResponse } from "node:http"
import type { PoolClient } from "pg"
import { getPool, readJsonBody, sendJson } from "./_db.js"

function normalizeEmpIds(item: any): string[] {
  const arr = Array.isArray(item?.employeeIds) ? item.employeeIds : []
  const merged = [...arr, ...(item?.employeeId ? [item.employeeId] : [])]
    .map((id) => String(id || "").trim())
    .filter(Boolean)
  return Array.from(new Set(merged))
}

async function upsertBA(client: PoolClient, item: any) {
  const empIds = normalizeEmpIds(item)
  await client.query(
    `INSERT INTO public.berita_acara (
      id, nde, nomor, tanggal_disposisi, tanggal_nde, tanggal_eksekusi,
      tanggal_submit, tanggal_terbit, employee_id, employee_ids, posisi_usulan, tmt,
      jenis, catatan, continuation, decision_at, decision_note, ris_id,
      pic_name, pic_phone, assigned_by, assigned_at, updated_at
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23
    )
    ON CONFLICT (id) DO UPDATE SET
      nde = EXCLUDED.nde,
      nomor = EXCLUDED.nomor,
      tanggal_disposisi = EXCLUDED.tanggal_disposisi,
      tanggal_nde = EXCLUDED.tanggal_nde,
      tanggal_eksekusi = EXCLUDED.tanggal_eksekusi,
      tanggal_submit = EXCLUDED.tanggal_submit,
      tanggal_terbit = EXCLUDED.tanggal_terbit,
      employee_id = EXCLUDED.employee_id,
      employee_ids = EXCLUDED.employee_ids,
      posisi_usulan = EXCLUDED.posisi_usulan,
      tmt = EXCLUDED.tmt,
      jenis = EXCLUDED.jenis,
      catatan = EXCLUDED.catatan,
      continuation = EXCLUDED.continuation,
      decision_at = EXCLUDED.decision_at,
      decision_note = EXCLUDED.decision_note,
      ris_id = EXCLUDED.ris_id,
      pic_name = EXCLUDED.pic_name,
      pic_phone = EXCLUDED.pic_phone,
      assigned_by = EXCLUDED.assigned_by,
      assigned_at = EXCLUDED.assigned_at,
      updated_at = EXCLUDED.updated_at`,
    [
      item.id,
      item.nde || "",
      item.nomor || "Belum diisi",
      item.tanggalDisposisi || null,
      item.tanggalNDE || null,
      item.tanggalEksekusi || null,
      item.tanggalSubmit || null,
      item.tanggalTerbit || null,
      empIds[0] || "",
      JSON.stringify(empIds),
      item.posisiUsulan || "Belum diisi",
      item.tmt || null,
      item.jenis || "Belum diisi",
      item.catatan || "",
      item.continuation || "Belum Diputuskan",
      item.decisionAt || null,
      item.decisionNote || null,
      item.risId || null,
      item.picName || null,
      item.picPhone || null,
      item.assignedBy || null,
      item.assignedAt || null,
      item.updated || new Date().toISOString(),
    ],
  )

  await client.query(`DELETE FROM public.ba_handling_history WHERE ba_id = $1`, [
    item.id,
  ])

  const handling = Array.isArray(item.handling) ? item.handling : []
  for (let i = 0; i < handling.length; i++) {
    const h = handling[i]
    await client.query(
      `INSERT INTO public.ba_handling_history (
        id, ba_id, step_order, posisi, mulai, selesai, catatan, author, recorded_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        h.id || `${item.id}-h-${i}-${Date.now()}`,
        item.id,
        i,
        h.posisi || "Drafter",
        h.mulai || item.updated || new Date().toISOString(),
        h.selesai || null,
        h.catatan || "",
        h.author || "Sistem",
        h.recorded || item.updated || new Date().toISOString(),
      ],
    )
  }
}

async function upsertRIS(client: PoolClient, item: any) {
  const empIds = normalizeEmpIds(item)
  await client.query(
    `INSERT INTO public.ris_sk (
      id, nomor, nde, ba_id, employee_id, employee_ids, workflow, category, keputusan, updated_at
    ) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10)
    ON CONFLICT (id) DO UPDATE SET
      nomor = EXCLUDED.nomor,
      nde = EXCLUDED.nde,
      ba_id = EXCLUDED.ba_id,
      employee_id = EXCLUDED.employee_id,
      employee_ids = EXCLUDED.employee_ids,
      workflow = EXCLUDED.workflow,
      category = EXCLUDED.category,
      keputusan = EXCLUDED.keputusan,
      updated_at = EXCLUDED.updated_at`,
    [
      item.id,
      item.nomor,
      item.nde,
      item.baId || null,
      empIds[0] || "",
      JSON.stringify(empIds),
      item.workflow,
      item.category || null,
      item.keputusan,
      item.updated || new Date().toISOString(),
    ],
  )

  const stages = Array.isArray(item.stages) ? item.stages : []
  for (let i = 0; i < stages.length; i++) {
    const s = stages[i]
    await client.query(
      `INSERT INTO public.ris_stages (
        id, ris_id, stage_order, nama, pihak, mulai, selesai,
        persetujuan, catatan, author, recorded_at, history
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb)
      ON CONFLICT (ris_id, stage_order) DO UPDATE SET
        nama = EXCLUDED.nama,
        pihak = EXCLUDED.pihak,
        mulai = EXCLUDED.mulai,
        selesai = EXCLUDED.selesai,
        persetujuan = EXCLUDED.persetujuan,
        catatan = EXCLUDED.catatan,
        author = EXCLUDED.author,
        recorded_at = EXCLUDED.recorded_at,
        history = EXCLUDED.history`,
      [
        s.id || `${item.id}-st-${i + 1}`,
        item.id,
        i + 1,
        s.nama,
        s.pihak,
        s.mulai || null,
        s.selesai || null,
        s.persetujuan || null,
        s.catatan || null,
        s.author || null,
        s.recorded || null,
        JSON.stringify(Array.isArray(s.history) ? s.history : []),
      ],
    )
  }
}

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
) {
  const pool = getPool()

  if (req.method === "GET") {
    try {
      const [empRes, sotkRes, baRes, baHistRes, risRes, risStageRes, actRes] =
        await Promise.all([
          pool.query(
            `SELECT id, nama, nip, loker, unit, jabatan FROM public.employees ORDER BY nama ASC`,
          ),
          pool.query(
            `SELECT id, kode, nama, unit, is_active FROM public.sotk_positions ORDER BY kode ASC, nama ASC`,
          ),
          pool.query(
            `SELECT id, nde, nomor, tanggal_disposisi, tanggal_nde, tanggal_eksekusi,
                    tanggal_submit, tanggal_terbit, employee_id, employee_ids, posisi_usulan, tmt,
                    jenis, catatan, continuation, decision_at, decision_note, ris_id,
                    pic_name, pic_phone, assigned_by, assigned_at, updated_at
             FROM public.berita_acara
             ORDER BY created_at DESC, updated_at DESC`,
          ),
          pool.query(
            `SELECT id, ba_id, step_order, posisi, mulai, selesai, catatan, author, recorded_at
             FROM public.ba_handling_history
             ORDER BY step_order ASC, mulai ASC`,
          ),
          pool.query(
            `SELECT id, nomor, nde, ba_id, employee_id, employee_ids, workflow, category, keputusan, updated_at
             FROM public.ris_sk
             ORDER BY created_at DESC, updated_at DESC`,
          ),
          pool.query(
            `SELECT id, ris_id, stage_order, nama, pihak, mulai, selesai,
                    persetujuan, catatan, author, recorded_at, history
             FROM public.ris_stages
             ORDER BY stage_order ASC`,
          ),
          pool.query(
            `SELECT id, user_email, user_role, action, target, description, created_at
             FROM public.audit_logs
             ORDER BY created_at DESC
             LIMIT 100`,
          ),
        ])

      const handlingByBa = new Map<string, any[]>()
      for (const h of baHistRes.rows) {
        const arr = handlingByBa.get(h.ba_id) || []
        arr.push({
          id: h.id,
          posisi: h.posisi,
          mulai: h.mulai,
          selesai: h.selesai || undefined,
          catatan: h.catatan || "",
          author: h.author,
          recorded: h.recorded_at,
        })
        handlingByBa.set(h.ba_id, arr)
      }

      const stagesByRis = new Map<string, any[]>()
      for (const s of risStageRes.rows) {
        const arr = stagesByRis.get(s.ris_id) || []
        arr.push({
          id: s.id,
          nama: s.nama,
          pihak: s.pihak,
          mulai: s.mulai || undefined,
          selesai: s.selesai || undefined,
          persetujuan: s.persetujuan || undefined,
          catatan: s.catatan || undefined,
          author: s.author || undefined,
          recorded: s.recorded_at || undefined,
          history:
            Array.isArray(s.history) && s.history.length ? s.history : undefined,
        })
        stagesByRis.set(s.ris_id, arr)
      }

      return sendJson(res, 200, {
        employees: empRes.rows.map((e) => ({
          id: e.id,
          nama: e.nama,
          nip: e.nip,
          loker: e.loker,
          unit: e.unit,
          jabatan: e.jabatan || undefined,
        })),
        sotkPositions: sotkRes.rows.map((s) => ({
          id: s.id,
          kode: s.kode || "",
          nama: s.nama,
          unit: s.unit || "",
          isActive: s.is_active ?? true,
        })),
        baList: baRes.rows.map((b) => {
          const empIds = normalizeEmpIds({
            employeeId: b.employee_id,
            employeeIds: b.employee_ids,
          })
          return {
            id: b.id,
            nde: b.nde,
            nomor: b.nomor,
            tanggalDisposisi: b.tanggal_disposisi || undefined,
            tanggalNDE: b.tanggal_nde || undefined,
            tanggalEksekusi: b.tanggal_eksekusi || undefined,
            tanggalSubmit: b.tanggal_submit || undefined,
            tanggalTerbit: b.tanggal_terbit || undefined,
            employeeId: empIds[0] || "",
            employeeIds: empIds,
            posisiUsulan: b.posisi_usulan || "Belum diisi",
            tmt: b.tmt || undefined,
            jenis: b.jenis || "Belum diisi",
            catatan: b.catatan || "",
            continuation: b.continuation,
            decisionAt: b.decision_at || undefined,
            decisionNote: b.decision_note || undefined,
            risId: b.ris_id || undefined,
            picName: b.pic_name || undefined,
            picPhone: b.pic_phone || undefined,
            assignedBy: b.assigned_by || undefined,
            assignedAt: b.assigned_at || undefined,
            handling: handlingByBa.get(b.id) || [],
            updated: b.updated_at,
          }
        }),
        risList: risRes.rows.map((r) => {
          const empIds = normalizeEmpIds({
            employeeId: r.employee_id,
            employeeIds: r.employee_ids,
          })
          return {
            id: r.id,
            nomor: r.nomor,
            nde: r.nde,
            baId: r.ba_id || undefined,
            employeeId: empIds[0] || "",
            employeeIds: empIds,
            workflow: r.workflow,
            category: r.category || undefined,
            keputusan: r.keputusan,
            stages: stagesByRis.get(r.id) || [],
            updated: r.updated_at,
          }
        }),
        activities: actRes.rows.map((a) => ({
          id: a.id,
          user: a.user_email,
          role: a.user_role || undefined,
          action: a.action,
          target: a.target,
          description: a.description,
          at: a.created_at,
        })),
      })
    } catch (err: any) {
      console.error("Neon GET /api/data error:", err)
      return sendJson(res, 500, { error: "Gagal memuat data dari Neon DB." })
    }
  }

  if (req.method === "POST") {
    try {
      const body = await readJsonBody<{
        entity?: string
        action?: string
        item?: any
        payload?: any
      }>(req)

      const { entity, action = "upsert", item, payload } = body

      if (entity === "bootstrap" && payload) {
        const client = await pool.connect()
        try {
          await client.query("BEGIN")
          for (const e of payload.employees || []) {
            await client.query(
              `INSERT INTO public.employees (id, nama, nip, loker, unit, jabatan)
               VALUES ($1,$2,$3,$4,$5,$6)
               ON CONFLICT (id) DO NOTHING`,
              [e.id, e.nama, e.nip, e.loker, e.unit, e.jabatan || null],
            )
          }
          for (const s of payload.sotkPositions || []) {
            await client.query(
              `INSERT INTO public.sotk_positions (id, kode, nama, unit, is_active)
               VALUES ($1,$2,$3,$4,$5)
               ON CONFLICT (nama) DO NOTHING`,
              [s.id, s.kode || "", s.nama, s.unit || "", s.isActive ?? true],
            )
          }
          for (const b of payload.baList || []) {
            const exists = await client.query(
              `SELECT 1 FROM public.berita_acara WHERE id = $1`,
              [b.id],
            )
            if (exists.rowCount === 0) {
              await upsertBA(client, b)
            }
          }
          for (const r of payload.risList || []) {
            const exists = await client.query(
              `SELECT 1 FROM public.ris_sk WHERE id = $1`,
              [r.id],
            )
            if (exists.rowCount === 0) {
              await upsertRIS(client, r)
            }
          }
          for (const a of payload.activities || []) {
            await client.query(
              `INSERT INTO public.audit_logs (id, user_email, user_role, action, target, description, created_at)
               VALUES ($1,$2,$3,$4,$5,$6,$7)
               ON CONFLICT (id) DO NOTHING`,
              [
                a.id,
                a.user,
                a.role || null,
                a.action,
                a.target,
                a.description,
                a.at,
              ],
            )
          }
          await client.query("COMMIT")
          return sendJson(res, 200, { ok: true })
        } catch (err) {
          await client.query("ROLLBACK")
          throw err
        } finally {
          client.release()
        }
      }

      if (entity === "employee" && item) {
        if (action === "delete") {
          await pool.query(`DELETE FROM public.employees WHERE id = $1`, [
            item.id,
          ])
        } else {
          await pool.query(
            `INSERT INTO public.employees (id, nama, nip, loker, unit, jabatan, updated_at)
             VALUES ($1,$2,$3,$4,$5,$6,now())
             ON CONFLICT (id) DO UPDATE SET
               nama = EXCLUDED.nama,
               nip = EXCLUDED.nip,
               loker = EXCLUDED.loker,
               unit = EXCLUDED.unit,
               jabatan = EXCLUDED.jabatan,
               updated_at = now()`,
            [
              item.id,
              item.nama,
              item.nip,
              item.loker,
              item.unit,
              item.jabatan || null,
            ],
          )
        }
        return sendJson(res, 200, { ok: true })
      }

      if (entity === "sotk" && item) {
        if (action === "delete") {
          await pool.query(`DELETE FROM public.sotk_positions WHERE id = $1`, [
            item.id,
          ])
        } else {
          await pool.query(
            `INSERT INTO public.sotk_positions (id, kode, nama, unit, is_active, updated_at)
             VALUES ($1,$2,$3,$4,$5,now())
             ON CONFLICT (id) DO UPDATE SET
               kode = EXCLUDED.kode,
               nama = EXCLUDED.nama,
               unit = EXCLUDED.unit,
               is_active = EXCLUDED.is_active,
               updated_at = now()`,
            [
              item.id,
              item.kode || "",
              item.nama,
              item.unit || "",
              item.isActive ?? true,
            ],
          )
        }
        return sendJson(res, 200, { ok: true })
      }

      if (entity === "ba" && item) {
        const client = await pool.connect()
        try {
          await client.query("BEGIN")
          await upsertBA(client, item)
          await client.query("COMMIT")
        } catch (err) {
          await client.query("ROLLBACK")
          throw err
        } finally {
          client.release()
        }
        return sendJson(res, 200, { ok: true })
      }

      if (entity === "ris" && item) {
        const client = await pool.connect()
        try {
          await client.query("BEGIN")
          await upsertRIS(client, item)
          await client.query("COMMIT")
        } catch (err) {
          await client.query("ROLLBACK")
          throw err
        } finally {
          client.release()
        }
        return sendJson(res, 200, { ok: true })
      }

      if (entity === "activity" && item) {
        await pool.query(
          `INSERT INTO public.audit_logs (id, user_email, user_role, action, target, description, created_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7)
           ON CONFLICT (id) DO NOTHING`,
          [
            item.id,
            item.user,
            item.role || "Superadmin",
            item.action,
            item.target,
            item.description,
            item.at,
          ],
        )
        return sendJson(res, 200, { ok: true })
      }

      return sendJson(res, 400, { error: "Unsupported entity or missing item" })
    } catch (err: any) {
      console.error("Neon POST /api/data error:", err)
      return sendJson(res, 500, { error: "Gagal menyimpan data ke Neon DB." })
    }
  }

  return sendJson(res, 405, { error: "Method not allowed" })
}
