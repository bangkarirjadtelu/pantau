import { requestSeed } from "../data"
import { INITIAL_SOTK_POSITIONS } from "./sotk_data"
import type {
  Activity,
  BA,
  Employee,
  Request,
  RIS,
  Role,
  SOTKPosition,
  UserProfile,
} from "../types"

const STORAGE_KEYS = {
  SESSION: "pantau_auth_session",
  EMPLOYEES: "pantau_db_employees",
  SOTK: "pantau_db_sotk",
  BA: "pantau_db_ba",
  RIS: "pantau_db_ris",
  REQUESTS: "pantau_db_requests",
  ACTIVITIES: "pantau_db_activities",
}

// Offline fallback profiles if API is temporarily unreachable
export const DEMO_PROFILES: Record<string, { role: Role; fullName: string }> = {
  "admin@univ.ac.id": { role: "Superadmin", fullName: "Aulia Rahma (Mba Aul)" },
  "kaur@univ.ac.id": { role: "Kaur", fullName: "Kaur Pengembangan Karir" },
  "wahyu@univ.ac.id": { role: "Superadmin", fullName: "Wahyu Pratama (Mas Wahyu)" },
  "kabag@univ.ac.id": { role: "Kabag", fullName: "Kepala Bagian (Kabag)" },
  "direktur@univ.ac.id": {
    role: "Direktur Karir dan Pengembangan Alumni",
    fullName: "Direktur Karir & Pengembangan Alumni",
  },
  "admin@instansi.ac.id": { role: "Superadmin", fullName: "Aulia Rahma (Mba Aul)" },
  "admin@demo.local": { role: "Superadmin", fullName: "Aulia Rahma (Mba Aul)" },
  "kaur@demo.local": { role: "Kaur", fullName: "Kaur Pengembangan Karir" },
  "kaur@instansi.ac.id": { role: "Kaur", fullName: "Kaur Pengembangan Karir" },
  "kabag@demo.local": { role: "Kabag", fullName: "Kepala Bagian (Kabag)" },
  "kabag@instansi.ac.id": { role: "Kabag", fullName: "Kepala Bagian (Kabag)" },
  "direktur@demo.local": {
    role: "Direktur Karir dan Pengembangan Alumni",
    fullName: "Direktur Karir & Pengembangan Alumni",
  },
  "direktur@instansi.ac.id": {
    role: "Direktur Karir dan Pengembangan Alumni",
    fullName: "Direktur Karir & Pengembangan Alumni",
  },
}

function getLocal<T>(key: string, defaultVal: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return defaultVal
    return JSON.parse(raw)
  } catch {
    return defaultVal
  }
}

function setLocal<T>(key: string, val: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(val))
  } catch (err) {
    console.error("Local storage write error:", err)
  }
}

function sanitizeBAList(rawBaList: BA[]): BA[] {
  return rawBaList.map((item, idx) => {
    const safeHandling = (item.handling || []).map((h) => ({
      ...h,
      mulai:
        !h.mulai || h.mulai === "null" || h.mulai === "undefined"
          ? item.updated || new Date().toISOString()
          : h.mulai,
    }))

    const safeTanggalNDE =
      item.tanggalNDE === "null" || item.tanggalNDE === "undefined"
        ? undefined
        : item.tanggalNDE

    const safeTanggalDisposisi =
      item.tanggalDisposisi === "null" || item.tanggalDisposisi === "undefined"
        ? undefined
        : item.tanggalDisposisi

    const safeTanggalEksekusi =
      item.tanggalEksekusi === "null" || item.tanggalEksekusi === "undefined"
        ? undefined
        : item.tanggalEksekusi

    const sanitizedItem: BA = {
      ...item,
      tanggalNDE: safeTanggalNDE,
      tanggalDisposisi: safeTanggalDisposisi,
      tanggalEksekusi: safeTanggalEksekusi,
      handling: safeHandling.length
        ? safeHandling
        : [
            {
              posisi: "Drafter",
              mulai: item.updated || new Date().toISOString(),
              catatan: "Penyusunan berkas BA",
              author: item.assignedBy || "Admin",
              recorded: item.updated || new Date().toISOString(),
            },
          ],
    }

    if (!sanitizedItem.picName) {
      return {
        ...sanitizedItem,
        picName: idx % 2 === 0 ? "Mba Aul" : "Mas Wahyu",
        picPhone: idx % 2 === 0 ? "081234567890" : "089876543210",
        assignedBy: "Kaur Pengembangan Karir",
      }
    }
    return sanitizedItem
  })
}

async function fetchWithTimeout(
  url: string,
  options?: RequestInit,
  timeoutMs = 6000,
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, { ...options, signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

// ============================================================================
// AUTHENTICATION API (Neon Postgres via /api/auth)
// ============================================================================

export async function loginUser(
  emailInput: string,
  passwordInput: string,
): Promise<{ user: UserProfile | null; error: string | null }> {
  const email = emailInput.trim().toLowerCase()
  const password = passwordInput.trim()

  if (!email || !password) {
    return { user: null, error: "Email dan kata sandi wajib diisi." }
  }

  try {
    const res = await fetchWithTimeout(
      "/api/auth",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login", email, password }),
      },
      6000,
    )

    const data = await res.json()
    if (res.status === 401 || res.status === 403 || res.status === 400) {
      return { user: null, error: data.error || "Email atau kata sandi salah." }
    }
    if (res.ok && data.user) {
      setLocal(STORAGE_KEYS.SESSION, data.user)
      return { user: data.user, error: null }
    }
  } catch (err) {
    console.warn("Neon auth API unreachable, falling back to local auth:", err)
  }

  // Offline / fallback authentication
  const matched = DEMO_PROFILES[email]
  if (!matched || password !== "bangkarir2026") {
    return {
      user: null,
      error: "Email atau kata sandi salah.",
    }
  }

  const user: UserProfile = {
    id: `local-${email}`,
    email,
    fullName: matched.fullName,
    role: matched.role,
  }

  setLocal(STORAGE_KEYS.SESSION, user)
  return { user, error: null }
}

export async function logoutUser(): Promise<void> {
  localStorage.removeItem(STORAGE_KEYS.SESSION)
}

export async function restoreSession(): Promise<UserProfile | null> {
  const stored = getLocal<UserProfile | null>(STORAGE_KEYS.SESSION, null)
  if (!stored) return null

  if (!stored.fullName || stored.fullName === "Administrator Utama") {
    stored.fullName = "Aulia Rahma (Mba Aul)"
  }

  // Refresh (and auto-upgrade legacy local-* sessions) from Neon Postgres
  if (stored.id || stored.email) {
    try {
      const res = await fetchWithTimeout(
        "/api/auth",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "session",
            userId: stored.id,
            email: stored.email,
          }),
        },
        3500,
      )
      if (res.ok) {
        const data = await res.json()
        if (data.user) {
          setLocal(STORAGE_KEYS.SESSION, data.user)
          return data.user
        }
      }
    } catch {
      // keep stored session on temporary offline error
    }
  }

  return stored
}

// ============================================================================
// DATA REPOSITORY API (Neon Lakebase Postgres + LocalStorage Cache/Migration)
// ============================================================================

export type InitialDatasets = {
  employees: Employee[]
  sotkPositions: SOTKPosition[]
  baList: BA[]
  risList: RIS[]
  requests: Request[]
  activities: Activity[]
}

export async function loadInitialDatasets(): Promise<InitialDatasets> {
  const localEmployees = getLocal<Employee[]>(STORAGE_KEYS.EMPLOYEES, [])
  const localSotk = getLocal<SOTKPosition[]>(STORAGE_KEYS.SOTK, [])
  const localBa = sanitizeBAList(getLocal<BA[]>(STORAGE_KEYS.BA, []))
  const localRis = getLocal<RIS[]>(STORAGE_KEYS.RIS, [])
  const localRequests = getLocal<Request[]>(STORAGE_KEYS.REQUESTS, requestSeed)
  const localActivities = getLocal<Activity[]>(STORAGE_KEYS.ACTIVITIES, [])

  try {
    const res = await fetchWithTimeout("/api/data", { method: "GET" }, 8000)
    if (res.ok) {
      const db = await res.json()
      const dbBa = sanitizeBAList(db.baList || [])
      const dbRis = (db.risList || []) as RIS[]
      const dbEmployees = (db.employees || []) as Employee[]
      const dbSotk = (db.sotkPositions || []) as SOTKPosition[]
      const dbActivities = (db.activities || []) as Activity[]

      // Auto-migrate ONLY real existing browser localStorage data when Neon DB has no BA/RIS yet.
      // Never upload fake seed data from a fresh browser (e.g. first visit on Vercel),
      // so real data from another browser/laptop won't be blocked from migrating.
      const hasLocalData =
        localBa.length > 0 || localRis.length > 0 || localEmployees.length > 0

      if (dbBa.length === 0 && dbRis.length === 0 && hasLocalData) {
        const bootstrapPayload = {
          employees: localEmployees,
          sotkPositions: localSotk.length ? localSotk : INITIAL_SOTK_POSITIONS,
          baList: localBa,
          risList: localRis,
          activities: localActivities,
        }

        try {
          await fetchWithTimeout(
            "/api/data",
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                entity: "bootstrap",
                payload: bootstrapPayload,
              }),
            },
            10000,
          )
        } catch (bootErr) {
          console.warn("Bootstrap upload to Neon failed:", bootErr)
        }

        const mergedSotk = dbSotk.length ? dbSotk : bootstrapPayload.sotkPositions
        setLocal(STORAGE_KEYS.EMPLOYEES, bootstrapPayload.employees)
        setLocal(STORAGE_KEYS.SOTK, mergedSotk)
        setLocal(STORAGE_KEYS.BA, bootstrapPayload.baList)
        setLocal(STORAGE_KEYS.RIS, bootstrapPayload.risList)
        setLocal(STORAGE_KEYS.ACTIVITIES, bootstrapPayload.activities)

        return {
          employees: bootstrapPayload.employees,
          sotkPositions: mergedSotk,
          baList: bootstrapPayload.baList,
          risList: bootstrapPayload.risList,
          requests: localRequests,
          activities: bootstrapPayload.activities,
        }
      }

      // If Neon has BA/RIS data, backfill employees only if browser actually has local employees
      let finalEmployees = dbEmployees
      if (finalEmployees.length === 0 && localEmployees.length > 0) {
        finalEmployees = localEmployees
        fetchWithTimeout("/api/data", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            entity: "bootstrap",
            payload: { employees: finalEmployees },
          }),
        }).catch(() => {})
      }

      const finalSotk = dbSotk.length ? dbSotk : INITIAL_SOTK_POSITIONS
      setLocal(STORAGE_KEYS.EMPLOYEES, finalEmployees)
      setLocal(STORAGE_KEYS.SOTK, finalSotk)
      setLocal(STORAGE_KEYS.BA, dbBa)
      setLocal(STORAGE_KEYS.RIS, dbRis)
      setLocal(STORAGE_KEYS.ACTIVITIES, dbActivities)

      return {
        employees: finalEmployees,
        sotkPositions: finalSotk,
        baList: dbBa,
        risList: dbRis,
        requests: localRequests,
        activities: dbActivities,
      }
    }
  } catch (err) {
    console.warn("Neon API load failed, falling back to local storage:", err)
  }

  return {
    employees: localEmployees,
    sotkPositions: localSotk.length ? localSotk : INITIAL_SOTK_POSITIONS,
    baList: localBa,
    risList: localRis,
    requests: localRequests,
    activities: localActivities,
  }
}

async function postSync(body: Record<string, unknown>): Promise<void> {
  try {
    const res = await fetchWithTimeout(
      "/api/data",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      },
      8000,
    )
    if (!res.ok) {
      console.error("Neon sync HTTP error:", res.status)
    }
  } catch (err) {
    console.error("Neon sync request error:", err)
  }
}

export async function syncEmployees(
  list: Employee[],
  itemToSave?: Employee,
  isDelete?: boolean,
): Promise<void> {
  setLocal(STORAGE_KEYS.EMPLOYEES, list)
  if (itemToSave) {
    await postSync({
      entity: "employee",
      action: isDelete ? "delete" : "upsert",
      item: itemToSave,
    })
  }
}

export async function syncSOTKPositions(
  list: SOTKPosition[],
  itemToSave?: SOTKPosition,
  isDelete?: boolean,
): Promise<void> {
  setLocal(STORAGE_KEYS.SOTK, list)
  if (itemToSave) {
    await postSync({
      entity: "sotk",
      action: isDelete ? "delete" : "upsert",
      item: itemToSave,
    })
  }
}

export async function syncBA(list: BA[], updatedBA?: BA): Promise<void> {
  setLocal(STORAGE_KEYS.BA, list)
  if (updatedBA) {
    await postSync({
      entity: "ba",
      action: "upsert",
      item: updatedBA,
    })
  }
}

export async function syncRIS(list: RIS[], updatedRIS?: RIS): Promise<void> {
  setLocal(STORAGE_KEYS.RIS, list)
  if (updatedRIS) {
    await postSync({
      entity: "ris",
      action: "upsert",
      item: updatedRIS,
    })
  }
}

export async function syncRequests(
  list: Request[],
  _updatedRequest?: Request,
  _newHistoryItem?: Request["history"][0],
): Promise<void> {
  setLocal(STORAGE_KEYS.REQUESTS, list)
}

export async function syncActivities(
  list: Activity[],
  newActivity?: Activity,
): Promise<void> {
  setLocal(STORAGE_KEYS.ACTIVITIES, list)
  if (newActivity) {
    await postSync({
      entity: "activity",
      action: "upsert",
      item: newActivity,
    })
  }
}

export async function updateMyProfile(payload: {
  userId: string
  email?: string
  fullName: string
  phone?: string
  newPassword?: string
}): Promise<{ user: UserProfile | null; error: string | null }> {
  try {
    const res = await fetchWithTimeout(
      "/api/auth",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "updateProfile", ...payload }),
      },
      7000,
    )
    const data = await res.json()
    if (!res.ok || !data.user) {
      return { user: null, error: data.error || "Gagal memperbarui profil." }
    }
    setLocal(STORAGE_KEYS.SESSION, data.user)
    return { user: data.user, error: null }
  } catch {
    return { user: null, error: "Gagal terhubung ke server Neon." }
  }
}

export async function fetchManagedUsers(
  actorId: string,
  actorEmail?: string,
): Promise<{ users: UserProfile[]; error: string | null }> {
  try {
    const res = await fetchWithTimeout(
      "/api/auth",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "listUsers", actorId, actorEmail }),
      },
      7000,
    )
    const data = await res.json()
    if (!res.ok) {
      return { users: [], error: data.error || "Gagal memuat daftar akun." }
    }
    return { users: data.users || [], error: null }
  } catch {
    return { users: [], error: "Gagal terhubung ke server Neon." }
  }
}

export async function createManagedUser(
  actorId: string,
  input: {
    actorEmail?: string
    email: string
    fullName: string
    picShortName?: string
    phone?: string
    role: Role
    password: string
    isDrafter?: boolean
  },
): Promise<{ user: UserProfile | null; error: string | null }> {
  try {
    const res = await fetchWithTimeout(
      "/api/auth",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "createUser", actorId, ...input }),
      },
      7000,
    )
    const data = await res.json()
    if (!res.ok || !data.user) {
      return { user: null, error: data.error || "Gagal menambah akun baru." }
    }
    return { user: data.user, error: null }
  } catch {
    return { user: null, error: "Gagal terhubung ke server Neon." }
  }
}

export async function updateManagedUser(
  actorId: string,
  targetUserId: string,
  input: {
    actorEmail?: string
    fullName: string
    picShortName?: string
    phone?: string
    role: Role
    isDrafter: boolean
    isActive: boolean
    newPassword?: string
  },
): Promise<{ user: UserProfile | null; error: string | null }> {
  try {
    const res = await fetchWithTimeout(
      "/api/auth",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "updateUser",
          actorId,
          targetUserId,
          ...input,
        }),
      },
      7000,
    )
    const data = await res.json()
    if (!res.ok || !data.user) {
      return { user: null, error: data.error || "Gagal memperbarui akun." }
    }
    return { user: data.user, error: null }
  } catch {
    return { user: null, error: "Gagal terhubung ke server Neon." }
  }
}
