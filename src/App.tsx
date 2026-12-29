import { useEffect, useMemo, useState } from "react"
import { CATEGORIES, WORKFLOW_A, WORKFLOW_B } from "./data"
import { INITIAL_SOTK_POSITIONS } from "./lib/sotk_data"
import {
  createManagedUser,
  fetchManagedUsers,
  loadInitialDatasets,
  loginUser,
  logoutUser,
  restoreSession,
  syncActivities,
  syncBA,
  syncEmployees,
  syncRequests,
  syncRIS,
  syncSOTKPositions,
  updateManagedUser,
  updateMyProfile,
} from "./lib/supabase"
import {
  DEFAULT_PICS,
  buildWhatsAppReminderMessage,
  buildWhatsAppReminderUrl,
  buildWhatsAppTaskMessage,
  buildWhatsAppTaskUrl,
} from "./lib/whatsapp"
import {
  CAREER_MOVEMENT_CATEGORIES,
  type Activity,
  type BA,
  type BAContinuation,
  type CareerMovementCategory,
  type Employee,
  type Page,
  type Request,
  type RequestStatus,
  type RIS,
  type RISCategory,
  type Role,
  type SOTKPosition,
  type UserProfile,
} from "./types"
import {
  Badge,
  Button,
  Card,
  DatePickerField,
  Empty,
  Field,
  Icon,
  Input,
  Modal,
  MultiSearchableSelect,
  SearchableSelect,
  Select,
  Spinner,
  Textarea,
} from "./ui"

const nav: { id: Page label: string icon: string }[] = [
  { id: "ringkasan", label: "Ringkasan", icon: "grid" },
  { id: "ba", label: "Berita Acara (BA)", icon: "file" },
  { id: "ris", label: "RIS/SK", icon: "layers" },
]

const adminNav: { id: Page label: string icon: string }[] = [
  { id: "pegawai", label: "Data Pegawai", icon: "user" },
  { id: "referensi", label: "Data Referensi SOTK", icon: "layers" },
]

const pageTitles: Record<Page, [string, string]> = {
  ringkasan: ["Ringkasan Monitoring Dokumen", ""],
  ba: [
    "Monitoring Berita Acara",
    "Pantau posisi penanganan dan kelanjutan setiap BA.",
  ],
  ris: [
    "Monitoring RIS/SK",
    "Pantau tahapan persetujuan, penomoran, dan publikasi.",
  ],
  pengajuan: [
    "Pengajuan Lainnya",
    "",
  ],
  pegawai: ["Data Pegawai", "Satu sumber data pegawai untuk seluruh dokumen."],
  referensi: [
    "Data Referensi SOTK",
    "Kelola 63 posisi resmi SOTK dan pembaruan struktur.",
  ],
  akun: [
    "Kelola Akun Pengguna",
    "Ubah nama, peran, kata sandi, atau tambah akun anggota tim baru.",
  ],
  aktivitas: [
    "Riwayat Aktivitas & Audit Log",
    "Jejak perubahan yang dicatat pengguna secara aman dan permanen.",
  ],
  pengaturan: [
    "Pengaturan & Sistem",
    "Status integrasi Supabase, session, dan konfigurasi aplikasi.",
  ],
}

const fmt = (v?: string) => {
  if (!v || v === "null" || v === "undefined") return "Belum diisi"
  try {
    const d = new Date(v)
    if (isNaN(d.getTime())) return "Belum diisi"
    return (
      new Intl.DateTimeFormat("id-ID", {
        dateStyle: "long",
        timeStyle: v.includes("T") ? "medium" : undefined,
        timeZone: "Asia/Jakarta",
      }).format(d) + (v.includes("T") ? " WIB" : "")
    )
  } catch {
    return "Belum diisi"
  }
}

const shortDate = (v?: string) => {
  if (!v || v === "null" || v === "undefined") return "Belum diisi"
  try {
    const d = new Date(v)
    if (isNaN(d.getTime())) return "Belum diisi"
    return new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(d)
  } catch {
    return "Belum diisi"
  }
}

const fmtCompact = (v?: string) => {
  if (!v || v === "null" || v === "undefined") return "Belum diisi"
  try {
    const d = new Date(v)
    if (isNaN(d.getTime())) return "Belum diisi"
    const datePart = new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(d)
    const timePart = v.includes("T")
      ? " · " +
      new Intl.DateTimeFormat("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Jakarta",
      }).format(d) +
      " WIB"
      : ""
    return datePart + timePart
  } catch {
    return "Belum diisi"
  }
}

const nowLocal = () => {
  const d = new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
  return d.toISOString().slice(0, 19)
}

const toDatetimeLocal = (isoString?: string) => {
  if (!isoString) return nowLocal()
  try {
    const d = new Date(isoString)
    if (isNaN(d.getTime())) return nowLocal()
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    return local.toISOString().slice(0, 19)
  } catch {
    return nowLocal()
  }
}

const calcCalendarDuration = (startStr?: string, endStr?: string): string => {
  if (!startStr) return "Belum dimulai"
  const start = new Date(startStr).getTime()
  if (isNaN(start)) return "-"

  const isFinished = Boolean(endStr)
  const end = endStr ? new Date(endStr).getTime() : Date.now()
  if (isNaN(end)) return "-"

  const diffMs = end - start
  if (diffMs < 0) return "Waktu tidak berurutan"

  const totalMinutes = Math.floor(diffMs / (1000 * 60))
  const totalHours = Math.floor(totalMinutes / 60)
  const days = Math.floor(totalHours / 24)
  const remainingHours = totalHours % 24
  const remainingMinutes = totalMinutes % 60

  const parts: string[] = []
  if (days > 0) parts.push(`${days} hari`)
  if (remainingHours > 0) parts.push(`${remainingHours} jam`)
  if (remainingMinutes > 0 || parts.length === 0) {
    parts.push(`${remainingMinutes} menit`)
  }

  const durationText = parts.join(" ")
  return isFinished ? durationText : `${durationText} (sedang berjalan)`
}

const emp = (list: Employee[], id: string) => list.find((x) => x.id === id)

const docEmpIds = (doc?: {
  employeeId?: string
  employeeIds?: string[]
}): string[] => {
  if (!doc) return []
  const raw = [
    ...(doc.employeeIds || []),
    ...(doc.employeeId ? [doc.employeeId] : []),
  ]
    .map((x) => String(x || "").trim())
    .filter(Boolean)
  return Array.from(new Set(raw))
}

const docEmps = (
  list: Employee[],
  doc?: { employeeId?: string; employeeIds?: string[] },
): Employee[] =>
  docEmpIds(doc)
    .map((id) => emp(list, id))
    .filter((e): e is Employee => Boolean(e))

const docEmpLabel = (
  list: Employee[],
  doc?: { employeeId?: string; employeeIds?: string[] },
  fallback = "Belum diisi (PIC)",
): string => {
  const matched = docEmps(list, doc)
  if (matched.length === 0) return fallback
  if (matched.length === 1) return matched[0].nama
  return `${matched[0].nama} (+${matched.length - 1} lainnya)`
}

const docEmpSearchText = (
  list: Employee[],
  doc?: { employeeId?: string; employeeIds?: string[] },
): string =>
  docEmps(list, doc)
    .map((e) => `${e.nama} ${e.nip} ${e.loker}`)
    .join(" ")

const currentStage = (r: RIS) =>
  r.stages.find((s) => s.mulai && !s.selesai) ??
  [...r.stages].reverse().find((s) => s.mulai) ??
  r.stages[0]

const isRektorPosition = (posisi?: string) =>
  (posisi || "").trim().toLowerCase() === "rektor"

const isBAFinished = (r: BA) => {
  const last = r.handling.at(-1)
  return (
    Boolean(last?.selesai) ||
    isRektorPosition(last?.posisi) ||
    r.continuation !== "Belum Diputuskan"
  )
}

const statusTone = (
  s: string,
): "neutral" | "success" | "warning" | "info" | "danger" | "accent" => {
  if (s === "Closed" || s.includes("Selesai") || s === "Dilanjutkan ke RIS/SK")
    return "success"
  if (s === "Pending" || s.includes("Belum")) return "warning"
  if (s === "Tidak Dilanjutkan ke RIS/SK") return "danger"
  return "info"
}

const getRISCategory = (r: {
  category?: RISCategory | string
  keputusan?: string
  workflow?: string
}): string => {
  if (r.category) {
    const c = r.category
    if (
      c.includes("Pemberhentian & Pengangkatan") ||
      c.includes("Pemberhentian dan Pengangkatan")
    )
      return "Pemberhentian & Pengangkatan"
    if (c.includes("Pemberhentian")) return "Pemberhentian"
    if (c.includes("Pengangkatan")) return "Pengangkatan"
    if (c.includes("Rotasi")) return "Rotasi"
    if (c.includes("Lintas Karir") || c.includes("Lintas"))
      return "Lintas Karir"
    if (c.includes("Homebase") || c.includes("Home Base"))
      return "Pindah Homebase"
    // Legacy fallback mapping
    if (c.includes("Promosi")) return "Pengangkatan"
    if (c.includes("Mutasi")) return "Rotasi"
    if (c.includes("Demosi")) return "Pemberhentian"
    return c
  }
  const kep = (r.keputusan || "").toLowerCase()
  if (
    kep.includes("pemberhentian & pengangkatan") ||
    kep.includes("pemberhentian dan pengangkatan")
  )
    return "Pemberhentian & Pengangkatan"
  if (kep.includes("pemberhentian")) return "Pemberhentian"
  if (kep.includes("pengangkatan") || kep.includes("promosi"))
    return "Pengangkatan"
  if (kep.includes("rotasi") || kep.includes("mutasi")) return "Rotasi"
  if (kep.includes("lintas karir") || kep.includes("lintas"))
    return "Lintas Karir"
  if (
    kep.includes("home base") ||
    kep.includes("homebase") ||
    r.workflow === "B"
  )
    return "Pindah Homebase"
  return "Pengangkatan"
}

const risCategoryTone = (
  cat?: string,
): "accent" | "info" | "warning" | "danger" | "success" | "neutral" => {
  if (!cat) return "neutral"
  const c = cat.toLowerCase()
  if (
    c.includes("pemberhentian & pengangkatan") ||
    c.includes("pemberhentian dan pengangkatan")
  )
    return "warning"
  if (c.includes("pemberhentian")) return "danger"
  if (c.includes("pengangkatan")) return "success"
  if (c.includes("rotasi")) return "info"
  if (c.includes("lintas karir") || c.includes("lintas")) return "accent"
  if (c.includes("homebase") || c.includes("home base")) return "success"
  return "neutral"
}

// ============================================================================
// LOGIN COMPONENT
// ============================================================================

function Login({ onLogin }: { onLogin: (user: UserProfile) => void }) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [show, setShow] = useState(false)
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    if (!email || !password) {
      setError("Email dan kata sandi wajib diisi.")
      return
    }
    setLoading(true)
    try {
      const res = await loginUser(email, password)
      if (res.error || !res.user) {
        setError(res.error || "Gagal masuk. Periksa kembali kredensial Anda.")
      } else {
        onLogin(res.user)
      }
    } catch {
      setError("Terjadi kesalahan saat memproses login.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login-shell">
      <section className="login-intro">
        <div className="login-deco-circle login-deco-c1" />
        <div className="login-deco-circle login-deco-c2" />
        <div className="login-deco-circle login-deco-c3" />
        <div className="login-deco-circle login-deco-c4" />
        <div className="login-intro-center">
          <img
            src="/logo-pantau.png"
            alt="Pantau"
            className="login-intro-logo"
          />
        </div>
      </section>
      <section className="login-panel">
        <form className="login-form" onSubmit={submit}>
          <div className="desktop-login-logo">
            <img
              src="/logo-pantau.png"
              alt="Pantau"
              className="login-form-logo"
            />
          </div>
          <div className="mobile-brand">
            <img
              src="/logo-pantau.png"
              alt="Pantau"
              className="login-form-logo"
            />
          </div>
          <span className="eyebrow">SELAMAT DATANG</span>
          <div className="login-title">Masuk ke akun Anda</div>
          <p>Masukkan kredensial yang telah didaftarkan pada sistem.</p>

          {error && (
            <div className="form-alert">
              <Icon name="alert" />
              <span>{error}</span>
            </div>
          )}

          <Field label="Email Pengguna">
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Masukkan email akun"
              autoComplete="email"
              required
            />
          </Field>
          <Field label="Kata Sandi">
            <div className="password-wrap">
              <Input
                type={show ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                aria-label={
                  show ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
                }
                onClick={() => setShow(!show)}
              >
                <Icon name="eye" />
              </button>
            </div>
          </Field>
          <Button type="submit" disabled={loading}>
            {loading ? (
              <>
                <Spinner /> Memeriksa...
              </>
            ) : (
              "Masuk ke Sistem"
            )}
          </Button>
        </form>
        <small className="login-foot">
          Sistem Confidential Monitoring BA & RIS/SK
        </small>
      </section>
    </main>
  )
}

// ============================================================================
// APP HEADER
// ============================================================================

function getAvatarInitials(fullName: string): string {
  const clean = fullName.replace(/\([^)]*\)/g, "").trim()
  const parts = clean.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return (clean || fullName || "U").slice(0, 2).toUpperCase()
}

function AppHeader({
  page,
  setPage,
  user,
  onEditProfile,
  logout,
}: {
  page: Page
  setPage: (p: Page) => void
  user: UserProfile
  onEditProfile: () => void
  logout: () => void
}) {
  const [mobile, setMobile] = useState(false)
  const [profile, setProfile] = useState(false)

  const isMasterAdmin = user.email.toLowerCase() === "admin@univ.ac.id"
  const isAul =
    isMasterAdmin ||
    user.fullName.includes("Aulia") ||
    user.fullName.includes("Mba Aul")
  const isWahyu =
    user.email.includes("wahyu") || user.fullName.includes("Wahyu")

  const userAvatar = getAvatarInitials(user.fullName)

  const userRoleDisplay = isMasterAdmin
    ? "Admin Utama / Drafter"
    : isWahyu
      ? "Staf Drafter"
      : user.role

  return (
    <header className="app-header">
      <div className="header-inner">
        <button
          className="brand brand-button"
          onClick={() => setPage("ringkasan")}
          title="Beranda Pantau"
        >
          <img src="/logo-pantau.png" alt="Pantau" className="brand-logo-img" />
          <span className="brand-divider" />
          <span className="brand-subtext">
            Monitoring Dokumen &amp; Penugasan NDE
          </span>
        </button>

        <nav className="desktop-nav">
          {nav.map((n) => (
            <button
              key={n.id}
              className={`nav-link ${page === n.id ? "active" : ""}`}
              onClick={() => setPage(n.id)}
            >
              {n.label}
            </button>
          ))}
        </nav>

        <div className="header-actions">
          <button
            className="profile-button"
            onClick={() => setProfile(!profile)}
            title="Menu akun"
          >
            <span
              className="avatar"
              style={{
                background: isAul
                  ? "rgba(139, 92, 246, 0.12)"
                  : isWahyu
                    ? "rgba(14, 165, 233, 0.12)"
                    : "var(--primary-soft)",
                color: isAul
                  ? "#7c3aed"
                  : isWahyu
                    ? "#0284c7"
                    : "var(--primary)",
              }}
            >
              {userAvatar}
            </span>
            <span className="profile-copy">
              <strong>{user.fullName}</strong>
              <small>{userRoleDisplay}</small>
            </span>
            <Icon name="down" size={13} />
          </button>

          <button
            className="mobile-menu"
            onClick={() => setMobile(!mobile)}
            aria-label="Menu"
          >
            <Icon name={mobile ? "x" : "menu"} />
          </button>
        </div>

        {profile && (
          <div className="profile-menu" style={{ width: "260px" }}>
            <div className="profile-menu-head">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                }}
              >
                <span
                  className="avatar"
                  style={{
                    width: "36px",
                    height: "36px",
                    background: isAul
                      ? "rgba(139, 92, 246, 0.15)"
                      : isWahyu
                        ? "rgba(14, 165, 233, 0.15)"
                        : "var(--primary-soft)",
                    color: isAul
                      ? "#7c3aed"
                      : isWahyu
                        ? "#0284c7"
                        : "var(--primary)",
                    fontWeight: 700,
                  }}
                >
                  {userAvatar}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <strong
                    style={{
                      display: "block",
                      fontSize: "12px",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {user.fullName}
                  </strong>
                  <small style={{ display: "block" }}>{user.email}</small>
                  <div style={{ marginTop: "4px" }}>
                    <Badge tone="accent">{userRoleDisplay}</Badge>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                setProfile(false)
                onEditProfile()
              }}
            >
              <Icon name="edit" />
              Ubah Nama &amp; Profil
            </button>
            {user.role === "Superadmin" &&
              adminNav.map((n) => (
                <button
                  key={n.id}
                  onClick={() => {
                    setPage(n.id)
                    setProfile(false)
                  }}
                >
                  <Icon name={n.icon} />
                  {n.label}
                </button>
              ))}
            {isMasterAdmin && (
              <button
                onClick={() => {
                  setPage("akun")
                  setProfile(false)
                }}
              >
                <Icon name="user" />
                Kelola Akun Pengguna
              </button>
            )}
            <button onClick={logout}>
              <Icon name="logout" />
              Keluar Sesi
            </button>
          </div>
        )}
      </div>

      {mobile && (
        <nav className="mobile-nav">
          {nav.map((n) => (
            <button
              key={n.id}
              className={page === n.id ? "active" : ""}
              onClick={() => {
                setPage(n.id)
                setMobile(false)
              }}
            >
              <Icon name={n.icon} />
              {n.label}
            </button>
          ))}
          {user.role === "Superadmin" &&
            adminNav.map((n) => (
              <button
                key={n.id}
                className={page === n.id ? "active" : ""}
                onClick={() => {
                  setPage(n.id)
                  setMobile(false)
                }}
              >
                <Icon name={n.icon} />
                {n.label}
              </button>
            ))}
        </nav>
      )}
    </header>
  )
}

function MobileBottomNav({
  page,
  setPage,
  user,
  onEditProfile,
  logout,
}: {
  page: Page
  setPage: (p: Page) => void
  user: UserProfile
  onEditProfile: () => void
  logout: () => void
}) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const isMasterAdmin = user.email.toLowerCase() === "admin@univ.ac.id"
  const isMasterActive = [
    "pegawai",
    "referensi",
    "akun",
  ].includes(page)

  const items: { id: Page label: string icon: string }[] = [
    { id: "ringkasan", label: "Home", icon: "grid" },
    { id: "ba", label: "BA", icon: "file" },
    { id: "ris", label: "RIS/SK", icon: "layers" },
  ]

  return (
    <>
      <nav className="mobile-bottom-nav" aria-label="Navigasi Bawah">
        {items.map((item) => {
          const isActive = page === item.id
          return (
            <button
              key={item.id}
              type="button"
              className={`bottom-nav-item ${isActive ? "active" : ""}`}
              onClick={() => {
                setSheetOpen(false)
                setPage(item.id)
              }}
            >
              <span className="bottom-nav-icon">
                <Icon name={item.icon} size={20} />
              </span>
              <span className="bottom-nav-label">{item.label}</span>
            </button>
          )
        })}

        <button
          type="button"
          className={`bottom-nav-item ${isMasterActive || sheetOpen ? "active" : ""
            }`}
          onClick={() => setSheetOpen(!sheetOpen)}
        >
          <span className="bottom-nav-icon">
            <Icon
              name={user.role === "Superadmin" ? "settings" : "user"}
              size={20}
            />
          </span>
          <span className="bottom-nav-label">
            {user.role === "Superadmin" ? "Master" : "Akun"}
          </span>
        </button>
      </nav>

      {sheetOpen && (
        <div
          className="bottom-sheet-backdrop"
          onClick={() => setSheetOpen(false)}
        >
          <div
            className="bottom-sheet"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="bottom-sheet-handle" />
            <div className="bottom-sheet-head">
              <div>
                <strong>{user.fullName}</strong>
                <small>
                  {user.email} · {user.role}
                </small>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSheetOpen(false)}
                aria-label="Tutup menu"
              >
                <Icon name="x" size={16} />
              </button>
            </div>

            <div className="bottom-sheet-body">
              <button
                type="button"
                className="bottom-sheet-item"
                onClick={() => {
                  setSheetOpen(false)
                  onEditProfile()
                }}
              >
                <span className="bottom-sheet-item-icon">
                  <Icon name="edit" size={18} />
                </span>
                <div className="bottom-sheet-item-text">
                  <strong>Ubah Nama &amp; Profil</strong>
                  <small>Ganti nama tampilan, WA, atau kata sandi</small>
                </div>
                <Icon name="chevron" size={14} />
              </button>
              {isMasterAdmin && (
                <button
                  type="button"
                  className={`bottom-sheet-item ${page === "akun" ? "active" : ""}`}
                  onClick={() => {
                    setPage("akun")
                    setSheetOpen(false)
                  }}
                >
                  <span className="bottom-sheet-item-icon">
                    <Icon name="user" size={18} />
                  </span>
                  <div className="bottom-sheet-item-text">
                    <strong>Kelola Akun Pengguna</strong>
                    <small>Tambah anggota atau ubah akun tim</small>
                  </div>
                  <Icon name="chevron" size={14} />
                </button>
              )}
              {user.role === "Superadmin" && (
                <>
                  <div className="bottom-sheet-subtitle">
                    Menu Kelola Master
                  </div>
                  <button
                    type="button"
                    className={`bottom-sheet-item ${page === "pegawai" ? "active" : ""
                      }`}
                    onClick={() => {
                      setPage("pegawai")
                      setSheetOpen(false)
                    }}
                  >
                    <span className="bottom-sheet-item-icon">
                      <Icon name="user" size={18} />
                    </span>
                    <div className="bottom-sheet-item-text">
                      <strong>Data Pegawai</strong>
                      <small>
                        Satu sumber data pegawai untuk seluruh dokumen
                      </small>
                    </div>
                    <Icon name="chevron" size={14} />
                  </button>

                  <button
                    type="button"
                    className={`bottom-sheet-item ${page === "referensi" ? "active" : ""
                      }`}
                    onClick={() => {
                      setPage("referensi")
                      setSheetOpen(false)
                    }}
                  >
                    <span className="bottom-sheet-item-icon">
                      <Icon name="layers" size={18} />
                    </span>
                    <div className="bottom-sheet-item-text">
                      <strong>Data Referensi SOTK</strong>
                      <small>63 posisi resmi SOTK</small>
                    </div>
                    <Icon name="chevron" size={14} />
                  </button>
                </>
              )}

              <button
                type="button"
                className="bottom-sheet-item danger"
                onClick={() => {
                  setSheetOpen(false)
                  logout()
                }}
              >
                <span className="bottom-sheet-item-icon danger">
                  <Icon name="logout" size={18} />
                </span>
                <div className="bottom-sheet-item-text">
                  <strong>Keluar dari Akun</strong>
                  <small>Akhiri sesi masuk saat ini</small>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function PageHead({ page, action }: { page: Page action?: React.ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <span className="eyebrow">MONITORING ADMINISTRATIF</span>
        <div className="page-title">{pageTitles[page][0]}</div>
        {pageTitles[page][1] ? <p>{pageTitles[page][1]}</p> : null}
      </div>
      {action}
    </div>
  )
}

function Metric({
  label,
  value,
  meta,
  tone = "",
  onClick,
}: {
  label: string
  value: number
  meta: string
  tone?: string
  onClick?: () => void
}) {
  const icon = label.includes("Total")
    ? "file"
    : label.includes("Selesai") || label === "Closed"
      ? "check"
      : label.includes("Penomoran") || label.includes("Publikasi")
        ? "layers"
        : label.includes("Pending") || label.includes("Tindak")
          ? "alert"
          : "user"
  return (
    <button className={`metric ${tone}`} onClick={onClick}>
      <span className="metric-icon">
        <Icon name={icon} />
      </span>
      <span className="metric-copy">
        <span>{label}</span>
        <strong>{value}</strong>
        <small>{meta}</small>
      </span>
      <Icon name="chevron" />
    </button>
  )
}

function SectionHead({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: React.ReactNode
}) {
  return (
    <div className="section-head">
      <div>
        <div className="section-title">{title}</div>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

// ============================================================================
// CHARTS & VISUALIZATIONS
// ============================================================================

function DonutChart({
  total,
  segments,
  centerLabel = "Total",
}: {
  total: number
  centerLabel?: string
  segments: {
    label: string
    value: number
    tone: string
    onClick?: () => void
  }[]
}) {
  let offset = 0
  return (
    <div className="donut-layout">
      <div className="donut">
        <svg
          viewBox="0 0 42 42"
          role="img"
          aria-label={`${centerLabel} ${total}`}
        >
          <defs>
            <linearGradient id="donut-burgundy" x1="0" y1="0" x2="1" y2="1">
              <stop className="gradient-burgundy-start" />
              <stop offset="1" className="gradient-burgundy-end" />
            </linearGradient>
            <linearGradient id="donut-gold" x1="0" y1="0" x2="1" y2="1">
              <stop className="gradient-gold-start" />
              <stop offset="1" className="gradient-gold-end" />
            </linearGradient>
            <linearGradient id="donut-sage" x1="0" y1="0" x2="1" y2="1">
              <stop className="gradient-sage-start" />
              <stop offset="1" className="gradient-sage-end" />
            </linearGradient>
            <linearGradient id="donut-blue" x1="0" y1="0" x2="1" y2="1">
              <stop className="gradient-blue-start" />
              <stop offset="1" className="gradient-blue-end" />
            </linearGradient>
            <linearGradient id="donut-pink" x1="0" y1="0" x2="1" y2="1">
              <stop className="gradient-pink-start" />
              <stop offset="1" className="gradient-pink-end" />
            </linearGradient>
            <linearGradient id="donut-gray" x1="0" y1="0" x2="1" y2="1">
              <stop className="gradient-gray-start" />
              <stop offset="1" className="gradient-gray-end" />
            </linearGradient>
          </defs>
          <circle className="donut-track" cx="21" cy="21" r="15.9155" />
          {segments.map((segment) => {
            const percent = total ? (segment.value / total) * 100 : 0
            const dashOffset = -offset
            offset += percent
            return (
              <circle
                key={segment.label}
                className={`donut-segment chart-${segment.tone}`}
                cx="21"
                cy="21"
                r="15.9155"
                pathLength="100"
                strokeDasharray={`${percent} ${100 - percent}`}
                strokeDashoffset={dashOffset}
                onClick={segment.onClick}
              >
                <title>
                  {segment.label}: {segment.value} ({Math.round(percent)}%)
                </title>
              </circle>
            )
          })}
        </svg>
        <span>
          <strong>{total}</strong>
          <small>{centerLabel}</small>
        </span>
      </div>
      <div className="chart-legend">
        {segments.map((segment) => (
          <button key={segment.label} onClick={segment.onClick}>
            <span className={`legend-dot chart-bg-${segment.tone}`} />
            <span>{segment.label}</span>
            <strong>
              {segment.value}{" "}
              <small>
                ({total ? Math.round((segment.value / total) * 100) : 0}%)
              </small>
            </strong>
          </button>
        ))}
      </div>
    </div>
  )
}

function MonthlyTrend({
  dates,
  tone = "burgundy",
}: {
  dates: (string | undefined)[]
  tone?: "burgundy" | "gold" | "blue"
}) {
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agu",
    "Sep",
    "Okt",
    "Nov",
    "Des",
  ]
  const counts = months.map(
    (_, i) =>
      dates.filter((date) => date && new Date(date).getMonth() === i).length,
  )
  const max = Math.max(...counts, 1)
  const points = counts
    .map((count, i) => `${5 + i * 8.18},${34 - (count / max) * 25}`)
    .join(" ")

  return (
    <div className={`trend-chart trend-${tone}`}>
      <div className="trend-visual-wrap">
        <svg
          viewBox="0 0 100 42"
          preserveAspectRatio="none"
          role="img"
          aria-label="Tren dokumen per bulan"
        >
          <defs>
            <linearGradient
              id={`trend-gradient-${tone}`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop className="trend-gradient-start" />
              <stop offset="1" className="trend-gradient-end" />
            </linearGradient>
          </defs>
          <path className="trend-grid" d="M5 9H95M5 21H95M5 34H95" />
          <polygon
            className="trend-area"
            points={`5,34 ${points} 95,34`}
            fill={`url(#trend-gradient-${tone})`}
          />
          <polyline points={points} />
        </svg>

        <div className="trend-dots-layer">
          {counts.map((count, i) => (
            <div
              key={months[i]}
              className="trend-dot"
              style={{
                left: `${5 + i * 8.18}%`,
                top: `${((34 - (count / max) * 25) / 42) * 100}%`,
              }}
              title={`${months[i]}: ${count} dokumen`}
            />
          ))}
        </div>
      </div>
      <div className="trend-labels">
        {months.map((month) => (
          <span key={month}>{month}</span>
        ))}
      </div>
    </div>
  )
}

function DateRangeFilter({
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  totalRecords,
  filteredCount,
  label = "dokumen",
}: {
  startDate: string
  setStartDate: (d: string) => void
  endDate: string
  setEndDate: (d: string) => void
  totalRecords: number
  filteredCount: number
  label?: string
}) {
  const isFiltered = Boolean(startDate || endDate)

  const setThisMonth = () => {
    const now = new Date()
    const y = now.getFullYear()
    const m = String(now.getMonth() + 1).padStart(2, "0")
    const lastDay = new Date(y, now.getMonth() + 1, 0).getDate()
    setStartDate(`${y}-${m}-01`)
    setEndDate(`${y}-${m}-${String(lastDay).padStart(2, "0")}`)
  }

  const setLast30Days = () => {
    const now = new Date()
    const past = new Date()
    past.setDate(now.getDate() - 30)
    setStartDate(past.toISOString().slice(0, 10))
    setEndDate(now.toISOString().slice(0, 10))
  }

  const setThisYear = () => {
    const y = new Date().getFullYear()
    setStartDate(`${y}-01-01`)
    setEndDate(`${y}-12-31`)
  }

  const reset = () => {
    setStartDate("")
    setEndDate("")
  }

  return (
    <div className="date-filter-toolbar">
      <div className="date-filter-left">
        <span className="date-filter-icon">
          <Icon name="clock" size={14} />
        </span>
        <span className="date-filter-title">Periode Tanggal:</span>
        <div className="date-filter-inputs">
          <DatePickerField
            compact
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            title="Tanggal Mulai"
            placeholder="Tgl mulai"
          />
          <span className="date-filter-sep">s/d</span>
          <DatePickerField
            compact
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            title="Tanggal Akhir"
            placeholder="Tgl akhir"
          />
        </div>
        <div className="date-filter-presets">
          <button
            type="button"
            className={`preset-pill ${!startDate && !endDate ? "active" : ""}`}
            onClick={reset}
          >
            Semua
          </button>
          <button
            type="button"
            className="preset-pill"
            onClick={setThisMonth}
          >
            Bulan Ini
          </button>
          <button
            type="button"
            className="preset-pill"
            onClick={setThisYear}
          >
            Tahun Ini
          </button>
        </div>
      </div>
      <div className="date-filter-right">
        {isFiltered ? (
          <div className="date-filter-status active">
            <span>
              Menampilkan <strong>{filteredCount}</strong> dari {totalRecords} {label}
            </span>
            <button
              type="button"
              className="date-filter-clear-btn"
              onClick={reset}
              title="Reset filter tanggal"
            >
              <Icon name="x" size={12} />
              <span>Reset</span>
            </button>
          </div>
        ) : (
          <div className="date-filter-status">
            <span>Semua data (<strong>{totalRecords}</strong> {label})</span>
          </div>
        )}
      </div>
    </div>
  )
}

function CareerMovementChart({
  items,
  total,
  onSelectCategory,
}: {
  items: { label: string; count: number; tone?: string }[]
  total: number
  onSelectCategory?: (category: string) => void
}) {
  const hasData = items.some((i) => i.count > 0)

  return (
    <div className="career-chart-body">
      {hasData ? (
        <div className="career-list">
          {items.map((item) => {
            const percent = total > 0 ? Math.round((item.count / total) * 100) : 0
            const tone = item.tone || "burgundy"
            return (
              <button
                key={item.label}
                type="button"
                className={`career-item ${item.count > 0 ? "has-data" : "is-zero"}`}
                onClick={() => onSelectCategory?.(item.label)}
                title={`Klik untuk melihat berkas ${item.label} (${item.count} dokumen)`}
              >
                <div className="career-item-head">
                  <span className="career-item-name">
                    <span className={`career-item-badge tone-${tone}`}>
                      {item.label}
                    </span>
                  </span>
                  <span className="career-item-count">
                    <strong>{item.count}</strong>
                    <small>({percent}%)</small>
                  </span>
                </div>
                <div className="career-progress-track">
                  <div
                    className={`career-progress-fill tone-${tone}`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </button>
            )
          })}
        </div>
      ) : (
        <Empty
          title="Tidak ada berkas di periode ini"
          text="Ubah rentang tanggal untuk melihat distribusi mutasi dan karir."
        />
      )}
    </div>
  )
}

// ============================================================================
// DOCUMENT EXPLORER (INTEGRATED)
// ============================================================================

type ExplorerTab = "ba" | "ris" | "pengajuan"

function DocumentExplorer({
  ba,
  ris,
  requests,
  employees,
  go,
}: {
  ba: BA[]
  ris: RIS[]
  requests: Request[]
  employees: Employee[]
  go: (p: Page, filter?: string) => void
}) {
  const [tab, setTab] = useState<ExplorerTab>("ba")
  const [start, setStart] = useState("")
  const [end, setEnd] = useState("")
  const [query, setQuery] = useState("")

  const inRange = (value?: string) => {
    if (!value) return !start && !end
    const date = value.slice(0, 10)
    return (!start || date >= start) && (!end || date <= end)
  }

  const q = query.trim().toLowerCase()
  const baDate = (r: BA) =>
    r.tanggalTerbit || r.tanggalDisposisi || r.handling[0]?.mulai || r.updated
  const risDate = (r: RIS) => currentStage(r).mulai
  const requestDate = (r: Request) => r.tanggal

  const baResults = ba.filter(
    (r) =>
      inRange(baDate(r)) &&
      `${r.nde} ${r.nomor} ${docEmpSearchText(employees, r)} ${r.handling.at(-1)?.posisi}`
        .toLowerCase()
        .includes(q),
  )

  const risResults = ris.filter(
    (r) =>
      inRange(risDate(r)) &&
      `${r.nomor} ${r.nde} ${docEmpSearchText(employees, r)} ${r.workflow
        } ${currentStage(r).nama}`
        .toLowerCase()
        .includes(q),
  )

  const requestResults = requests.filter(
    (r) =>
      inRange(requestDate(r)) &&
      `${r.nomor} ${r.category} ${emp(employees, r.employeeId)?.nama} ${r.status
        }`
        .toLowerCase()
        .includes(q),
  )

  const resultCount =
    tab === "ba"
      ? baResults.length
      : tab === "ris"
        ? risResults.length
        : requestResults.length

  const tabTitles: Record<ExplorerTab, string> = {
    ba: "Daftar Berita Acara",
    ris: "Daftar RIS/SK",
    pengajuan: "Daftar Pengajuan Lainnya",
  }

  const reset = () => {
    setStart("")
    setEnd("")
    setQuery("")
  }

  return (
    <Card className="explorer">
      <div className="explorer-heading">
        <div>
          <div className="section-title">Eksplorasi Dokumen Lintas Modul</div>
          <p>Telusuri BA & RIS/SK berdasarkan tanggal atau kata kunci.</p>
        </div>
        <div className="explorer-tabs" role="tablist">
          {([
            ["ba", "BA"],
            ["ris", "RIS/SK"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              className={tab === id ? "active" : ""}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="explorer-toolbar">
        <div className="explorer-search">
          <Icon name="search" size={14} />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama pegawai, NIP, atau nomor..."
          />
          {(start || end || query) && <button onClick={reset}>Reset</button>}
        </div>
        <div className="explorer-dates-compact">
          <DatePickerField
            compact
            aria-label="Tanggal Mulai"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            placeholder="Tgl mulai"
          />
          <span className="date-filter-sep">s/d</span>
          <DatePickerField
            compact
            aria-label="Tanggal Akhir"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            placeholder="Tgl akhir"
          />
        </div>
      </div>
      <div className="explorer-preview-head">
        <span>
          <strong>{tabTitles[tab]}</strong>
          <small>
            {start || end
              ? `${start || "Awal"} s/d ${end || "Sekarang"}`
              : "Semua Periode"}
          </small>
        </span>
        <Badge tone="neutral">{resultCount} hasil</Badge>
      </div>
      {resultCount ? (
        <div className="explorer-results">
          {tab === "ba" && baResults.slice(0, 4).map((r) => (
            <button key={r.id} onClick={() => go("ba", r.id)}>
              <span className="result-document">
                <Badge tone="accent">BA</Badge>
                <span>
                  <strong>
                    {r.nomor && r.nomor !== "Belum diisi"
                      ? r.nomor
                      : `Draf · NDE ${r.nde}`}
                  </strong>
                  <small>
                    {r.nde} · {docEmpLabel(employees, r)}
                  </small>
                </span>
              </span>
              <span className="result-context">
                <small>Posisi</small>
                <strong>{r.handling.at(-1)?.posisi ?? "Belum diisi"}</strong>
              </span>
              <span className="result-date">
                <small>Disposisi</small>
                <strong>{shortDate(baDate(r))}</strong>
              </span>
              <Icon name="chevron" />
            </button>
          ))}
          {tab === "ris" && risResults.slice(0, 4).map((r) => (
            <button key={r.id} onClick={() => go("ris", r.id)}>
              <span className="result-document">
                <Badge tone="info">RIS/SK</Badge>
                <span>
                  <strong>{r.nomor}</strong>
                  <small>
                    {r.nde} · {docEmpLabel(employees, r, "-")}
                  </small>
                </span>
              </span>
              <span className="result-context">
                <small>Alur & Tahap</small>
                <strong>
                  {getRISCategory(r)} · {currentStage(r).nama}
                </strong>
              </span>
              <span className="result-date">
                <small>Mulai Tahap</small>
                <strong>{shortDate(risDate(r))}</strong>
              </span>
              <Icon name="chevron" />
            </button>
          ))}
          {tab === "pengajuan" && requestResults.slice(0, 5).map((r) => (
            <button key={r.id} onClick={() => go("pengajuan", r.id)}>
              <span className="result-document">
                <Badge tone="warning">Pengajuan</Badge>
                <span>
                  <strong>{r.nomor}</strong>
                  <small>
                    {emp(employees, r.employeeId)?.nama} · {r.category}
                  </small>
                </span>
              </span>
              <span className="result-context">
                <small>Status Saat Ini</small>
                <strong>{r.status}</strong>
              </span>
              <span className="result-date">
                <small>Tanggal Pengajuan</small>
                <strong>{shortDate(requestDate(r))}</strong>
              </span>
              <Icon name="chevron" />
            </button>
          ))}
        </div>
      ) : (
        <Empty
          title="Tidak ada dokumen pada filter ini"
          text="Ubah rentang tanggal atau kata kunci pencarian."
        />
      )}
    </Card>
  )
}

// ============================================================================
// MONITORS: POSITION & STAGE
// ============================================================================

function PositionMonitor({
  ba,
  employees,
  sotkPositions,
  go,
  isAdmin,
}: {
  ba: BA[]
  employees: Employee[]
  sotkPositions: SOTKPosition[]
  go: (p: Page, filter?: string) => void
  isAdmin: boolean
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState("")

  const counts = ba.reduce<Record<string, number>>((all, item) => {
    const key = item.handling.at(-1)?.posisi ?? "Belum diisi"
    all[key] = (all[key] ?? 0) + 1
    return all
  }, {})

  const allKnownPositions = [
    ...new Set([...Object.keys(counts), ...sotkPositions.map((p) => p.nama)]),
  ].filter((x) => x.toLowerCase().includes(query.toLowerCase()))

  const selectedRecords = ba.filter(
    (x) => (x.handling.at(-1)?.posisi ?? "Belum diisi") === selected,
  )

  return (
    <>
      <Card>
        <SectionHead
          title="Pemantauan BA Berdasarkan Posisi Saat Ini"
          subtitle="Posisi terakhir yang valid pada setiap BA."
          action={
            <button className="text-action" onClick={() => setOpen(true)}>
              Lihat Semua Posisi
            </button>
          }
        />
        <div className="position-search">
          <Icon name="search" size={15} />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari posisi..."
          />
        </div>
        <div className="position-table">
          <div className="position-table-head">
            <span>Posisi</span>
            <span>Jumlah BA</span>
            <span>Persentase</span>
            <span />
          </div>
          {Object.entries(counts)
            .filter(([name]) =>
              name.toLowerCase().includes(query.toLowerCase()),
            )
            .slice(0, 5)
            .map(([name, count]) => {
              const percent = ba.length
                ? Math.round((count / ba.length) * 100)
                : 0
              return (
                <button
                  key={name}
                  onClick={() => {
                    setSelected(name)
                    setOpen(true)
                  }}
                >
                  <span className="position-name">
                    <span className="position-row-icon">
                      <Icon name="user" size={14} />
                    </span>
                    <strong>{name}</strong>
                  </span>
                  <strong>{count}</strong>
                  <span className="position-progress">
                    <progress max="100" value={percent} />
                    <small>{percent}%</small>
                  </span>
                  <Icon name="chevron" />
                </button>
              )
            })}
        </div>
      </Card>

      {open && (
        <Modal
          title="Semua Posisi Penanganan BA (Referensi SOTK)"
          wide
          onClose={() => {
            setOpen(false)
            setSelected("")
          }}
        >
          <div className="directory-toolbar">
            <div className="search-wrap">
              <Icon name="search" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama posisi atau unit SOTK..."
              />
            </div>
            {isAdmin && (
              <Button
                variant="secondary"
                icon="plus"
                onClick={() => go("referensi")}
              >
                Kelola Referensi SOTK
              </Button>
            )}
          </div>
          <div className="directory-layout">
            <div className="directory-list">
              {allKnownPositions.length ? (
                allKnownPositions.map((name) => (
                  <button
                    className={selected === name ? "active" : ""}
                    key={name}
                    onClick={() => setSelected(name)}
                  >
                    <span>
                      <strong>{name}</strong>
                      <small>
                        {counts[name]
                          ? `${counts[name]} BA aktif di posisi ini`
                          : "Belum memiliki BA"}
                      </small>
                    </span>
                    <Badge tone={counts[name] ? "accent" : "neutral"}>
                      {counts[name] ?? 0} BA
                    </Badge>
                    <Icon name="chevron" />
                  </button>
                ))
              ) : (
                <Empty
                  title="Posisi tidak ditemukan"
                  text="Coba kata kunci lain."
                />
              )}
            </div>
            <div className="directory-preview">
              {selected ? (
                <>
                  <SectionHead
                    title={selected}
                    subtitle={`${selectedRecords.length} BA berada pada posisi ini`}
                  />
                  {selectedRecords.length ? (
                    selectedRecords.map((r) => (
                      <button
                        className="preview-record"
                        key={r.id}
                        onClick={() => go("ba", r.id)}
                      >
                        <span>
                          <strong>{r.nomor}</strong>
                          <small>
                            {docEmpLabel(employees, r, "-")} · Mulai{" "}
                            {shortDate(r.handling.at(-1)?.mulai)}
                          </small>
                        </span>
                        <Icon name="chevron" />
                      </button>
                    ))
                  ) : (
                    <Empty
                      title="Belum ada BA"
                      text="Tidak ada BA yang posisi terakhirnya berada di sini."
                    />
                  )}
                </>
              ) : (
                <Empty
                  title="Pilih satu posisi"
                  text="Daftar BA pada posisi tersebut akan muncul di sini."
                />
              )}
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

function StageMonitor({
  ris,
  employees,
  go,
}: {
  ris: RIS[]
  employees: Employee[]
  go: (p: Page, filter?: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [workflow, setWorkflow] = useState<"all" | "A" | "B">("all")
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<{
    workflow: "A" | "B"
    nama: string
  } | null>(null)

  const stages = [
    ...(workflow !== "B"
      ? WORKFLOW_A.map((s, i) => ({
        ...s,
        workflow: "A" as const,
        order: i,
      }))
      : []),
    ...(workflow !== "A"
      ? WORKFLOW_B.map((s, i) => ({
        ...s,
        workflow: "B" as const,
        order: i,
      }))
      : []),
  ].filter((s) =>
    `${s.nama} ${s.pihak}`.toLowerCase().includes(query.toLowerCase()),
  )

  const stageRecords = selected
    ? ris.filter(
      (r) =>
        r.workflow === selected.workflow &&
        currentStage(r).nama === selected.nama,
    )
    : []

  const stageState = (workflowId: "A" | "B", name: string) => {
    const related = ris.filter((r) => r.workflow === workflowId)
    const active = related.some(
      (r) => currentStage(r).nama === name && !currentStage(r).selesai,
    )
    const completed = related.some(
      (r) => r.stages.find((s) => s.nama === name)?.selesai,
    )
    return active ? "Sedang Berjalan" : completed ? "Selesai" : "Belum Dimulai"
  }

  return (
    <>
      <Card>
        <SectionHead
          title="Pemantauan RIS/SK Berdasarkan Tahapan"
          subtitle="Tahap aktual dari dua alur resmi (Keputusan Rektor & WR 2)."
          action={
            <button className="text-action" onClick={() => setOpen(true)}>
              Lihat Semua Tahapan
            </button>
          }
        />
        <div className="compact-list">
          {ris.slice(0, 4).map((r) => (
            <button
              key={r.id}
              onClick={() => {
                setSelected({
                  workflow: r.workflow,
                  nama: currentStage(r).nama,
                })
                setWorkflow(r.workflow)
                setOpen(true)
              }}
            >
              <span className="list-icon gold">
                <Icon name="layers" />
              </span>
              <span>
                <strong>{currentStage(r).nama}</strong>
                <small>
                  {getRISCategory(r)} · {r.nomor} · {currentStage(r).pihak}
                </small>
              </span>
              <Badge tone="info">Aktif</Badge>
              <Icon name="chevron" />
            </button>
          ))}
        </div>
      </Card>

      {open && (
        <Modal
          title="Semua Tahapan RIS/SK (Dua Alur Resmi)"
          wide
          onClose={() => {
            setOpen(false)
            setSelected(null)
          }}
        >
          <div className="directory-toolbar">
            <div className="search-wrap">
              <Icon name="search" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari tahap atau pihak yang menangani..."
              />
            </div>
            <Select
              value={workflow}
              onChange={(e) => {
                setWorkflow(e.target.value as "all" | "A" | "B")
                setSelected(null)
              }}
            >
              <option value="all">Semua Jenis SK</option>
              <option value="A">SK Keputusan Rektor (10 Tahap)</option>
              <option value="B">SK Keputusan Wakil Rektor 2 (9 Tahap)</option>
            </Select>
          </div>
          <div className="directory-layout stage-directory">
            <div className="directory-list">
              {stages.map((s) => {
                const count = ris.filter(
                  (r) =>
                    r.workflow === s.workflow &&
                    currentStage(r).nama === s.nama,
                ).length
                const state = stageState(s.workflow, s.nama)
                return (
                  <button
                    className={
                      selected?.workflow === s.workflow &&
                        selected.nama === s.nama
                        ? "active"
                        : ""
                    }
                    key={`${s.workflow}-${s.order}`}
                    onClick={() =>
                      setSelected({ workflow: s.workflow, nama: s.nama })
                    }
                  >
                    <span className="stage-order">{s.order + 1}</span>
                    <span>
                      <strong>{s.nama}</strong>
                      <small>
                        {s.workflow === "A"
                          ? "Keputusan Rektor"
                          : "Keputusan WR 2"}{" "}
                        · {s.pihak}
                      </small>
                    </span>
                    <span className="stage-meta">
                      <Badge
                        tone={
                          state === "Sedang Berjalan"
                            ? "info"
                            : state === "Selesai"
                              ? "success"
                              : "neutral"
                        }
                      >
                        {state}
                      </Badge>
                      <small>{count} RIS/SK</small>
                    </span>
                    <Icon name="chevron" />
                  </button>
                )
              })}
            </div>
            <div className="directory-preview">
              {selected ? (
                <>
                  <SectionHead
                    title={selected.nama}
                    subtitle={`Alur ${selected.workflow} · ${stageRecords.length} RIS/SK pada tahap ini`}
                  />
                  {stageRecords.length ? (
                    stageRecords.map((r) => (
                      <button
                        className="preview-record"
                        key={r.id}
                        onClick={() => go("ris", r.id)}
                      >
                        <span>
                          <strong>{r.nomor}</strong>
                          <small>
                            {r.baId ? `BA: ${r.baId}` : "BA: Belum diisi"} ·{" "}
                            {docEmpLabel(employees, r, "-")}
                          </small>
                          <small>
                            Mulai {shortDate(currentStage(r).mulai)} ·
                            Diperbarui {shortDate(r.updated)}
                          </small>
                        </span>
                        <Icon name="chevron" />
                      </button>
                    ))
                  ) : (
                    <Empty
                      title="Belum ada RIS/SK"
                      text="Tidak ada RIS/SK yang sedang berada pada tahap ini."
                    />
                  )}
                </>
              ) : (
                <Empty
                  title="Pilih satu tahapan"
                  text="Dokumen yang berada pada tahap tersebut akan muncul di sini."
                />
              )}
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}

// ============================================================================
// DASHBOARD TABS & PANES
// ============================================================================

function DashboardTabs({
  active,
  setActive,
}: {
  active: ExplorerTab
  setActive: (tab: ExplorerTab) => void
}) {
  const items: {
    id: ExplorerTab
    title: string
    subtitle: string
    icon: string
  }[] = [
      {
        id: "ba",
        title: "Berita Acara (BA)",
        subtitle: "Ringkasan dan pemantauan BA",
        icon: "file",
      },
      {
        id: "ris",
        title: "RIS/SK",
        subtitle: "Ringkasan dan alur RIS/SK",
        icon: "layers",
      },
    ]
  return (
    <div className="dashboard-tabs" role="tablist">
      {items.map((item) => (
        <button
          key={item.id}
          role="tab"
          aria-selected={active === item.id}
          className={active === item.id ? "active" : ""}
          onClick={() => setActive(item.id)}
        >
          <span className={`dashboard-tab-icon ${item.id}`}>
            <Icon name={item.icon} />
          </span>
          <span>
            <strong>{item.title}</strong>
            <small>{item.subtitle}</small>
          </span>
        </button>
      ))}
    </div>
  )
}

function DashboardBA({
  ba,
  ris,
  requests,
  employees,
  sotkPositions,
  go,
  isAdmin,
}: {
  ba: BA[]
  ris: RIS[]
  requests: Request[]
  employees: Employee[]
  sotkPositions: SOTKPosition[]
  go: (p: Page, filter?: string) => void
  isAdmin: boolean
}) {
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")

  const filteredBA = useMemo(() => {
    return ba.filter((r) => {
      if (!startDate && !endDate) return true
      const raw =
        r.tanggalTerbit ||
        r.tanggalDisposisi ||
        r.handling[0]?.mulai ||
        r.updated
      if (!raw) return false
      const dStr = raw.slice(0, 10)
      if (startDate && dStr < startDate) return false
      if (endDate && dStr > endDate) return false
      return true
    })
  }, [ba, startDate, endDate])

  const done = filteredBA.filter((r) => isBAFinished(r)).length
  const active = filteredBA.length - done
  const continued = filteredBA.filter(
    (r) => r.continuation === "Dilanjutkan ke RIS/SK",
  ).length
  const stopped = filteredBA.filter(
    (r) => r.continuation === "Tidak Dilanjutkan ke RIS/SK",
  ).length
  const undecided = filteredBA.filter(
    (r) => r.continuation === "Belum Diputuskan",
  ).length

  const careerCategoriesBA = useMemo(() => {
    const tones = ["burgundy", "danger", "blue", "green", "purple", "yellow", "cyan", "gray"]
    const counts = new Map<string, number>()
    filteredBA.forEach((r) => {
      const label = r.jenis && r.jenis !== "Belum diisi" ? r.jenis : "Belum diisi"
      counts.set(label, (counts.get(label) || 0) + 1)
    })
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([label, count], idx) => ({
        label,
        count,
        tone: label === "Belum diisi" ? "gray" : tones[idx % tones.length],
      }))
  }, [filteredBA])

  return (
    <div className="dashboard-pane">
      {/* Date Range Filter Toolbar */}
      <DateRangeFilter
        startDate={startDate}
        setStartDate={setStartDate}
        endDate={endDate}
        setEndDate={setEndDate}
        totalRecords={ba.length}
        filteredCount={filteredBA.length}
        label="berkas BA"
      />

      <div className="metrics three">
        <Metric
          label="Total BA"
          value={filteredBA.length}
          meta={startDate || endDate ? "Periode terpilih" : "Seluruh dokumen"}
          onClick={() => go("ba")}
        />
        <Metric
          label="Sedang Ditangani"
          value={active}
          meta="Dalam proses"
          tone="info"
          onClick={() => go("ba", "aktif")}
        />
        <Metric
          label="BA Selesai"
          value={done}
          meta="Penanganan selesai"
          tone="success"
          onClick={() => go("ba", "selesai")}
        />
      </div>

      <div className="dashboard-chart-grid ba-charts">
        <Card>
          <SectionHead
            title="Keputusan Kelanjutan BA"
            action={
              <button className="text-action" onClick={() => go("ba")}>
                Lihat Semua
              </button>
            }
          />
          <DonutChart
            total={filteredBA.length}
            centerLabel="Total BA"
            segments={[
              {
                label: "Dilanjutkan ke RIS/SK",
                value: continued,
                tone: "burgundy",
                onClick: () => go("ba", "lanjut"),
              },
              {
                label: "Tidak Dilanjutkan",
                value: stopped,
                tone: "pink",
                onClick: () => go("ba", "tidak"),
              },
              {
                label: "Belum Diputuskan",
                value: undecided,
                tone: "gray",
                onClick: () => go("ba", "tindak"),
              },
            ]}
          />
        </Card>

        <Card>
          <SectionHead
            title="Jenis Pekerjaan BA"
            subtitle="Distribusi kategori pekerjaan"
            action={
              <button className="text-action" onClick={() => go("ba")}>
                Lihat Semua
              </button>
            }
          />
          <CareerMovementChart
            items={careerCategoriesBA}
            total={filteredBA.length}
            onSelectCategory={(cat) => go("ba", `jenis:${cat}`)}
          />
        </Card>

        <Card>
          <SectionHead
            title="Tren BA per Bulan"
            action={
              <button className="text-action" onClick={() => go("ba")}>
                Lihat Detail
              </button>
            }
          />
          <MonthlyTrend
            dates={filteredBA.map(
              (r) =>
                r.tanggalTerbit ||
                r.tanggalDisposisi ||
                r.handling[0]?.mulai ||
                r.updated,
            )}
          />
        </Card>
      </div>
      <div className="dashboard-grid dashboard-lower">
        <PositionMonitor
          ba={ba}
          employees={employees}
          sotkPositions={sotkPositions}
          go={go}
          isAdmin={isAdmin}
        />
        <DocumentExplorer
          ba={ba}
          ris={ris}
          requests={requests}
          employees={employees}
          go={go}
        />
      </div>
    </div>
  )
}

function DashboardRIS({
  ris,
  ba,
  requests,
  employees,
  go,
}: {
  ris: RIS[]
  ba: BA[]
  requests: Request[]
  employees: Employee[]
  go: (p: Page, filter?: string) => void
}) {
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")

  const filteredRIS = useMemo(() => {
    return ris.filter((r) => {
      if (!startDate && !endDate) return true
      const raw = r.updated || r.stages[0]?.mulai
      if (!raw) return false
      const dStr = raw.slice(0, 10)
      if (startDate && dStr < startDate) return false
      if (endDate && dStr > endDate) return false
      return true
    })
  }, [ris, startDate, endDate])

  const [workflow, setWorkflow] = useState<"A" | "B">("A")
  const complete = filteredRIS.filter((r) => r.stages.at(-1)?.selesai).length
  const stages = workflow === "A" ? WORKFLOW_A : WORKFLOW_B
  const flowRecords = filteredRIS.filter((r) => r.workflow === workflow)
  const flowA = filteredRIS.filter((r) => r.workflow === "A").length
  const flowB = filteredRIS.length - flowA

  const careerCategoriesRIS = useMemo(() => {
    const tones = ["burgundy", "danger", "blue", "green", "purple", "yellow", "cyan", "gray"]
    const counts = new Map<string, number>()
    filteredRIS.forEach((r) => {
      const cat = getRISCategory(r) || "Lainnya"
      counts.set(cat, (counts.get(cat) || 0) + 1)
    })
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([label, count], idx) => ({
        label,
        count,
        tone: tones[idx % tones.length],
      }))
  }, [filteredRIS])

  return (
    <div className="dashboard-pane">
      {/* Date Range Filter Toolbar */}
      <DateRangeFilter
        startDate={startDate}
        setStartDate={setStartDate}
        endDate={endDate}
        setEndDate={setEndDate}
        totalRecords={ris.length}
        filteredCount={filteredRIS.length}
        label="berkas RIS/SK"
      />

      <div className="metrics five">
        <Metric
          label="Total RIS/SK"
          value={filteredRIS.length}
          meta={startDate || endDate ? "Periode terpilih" : "Semua alur"}
          onClick={() => go("ris")}
        />
        <Metric
          label="Dalam Proses"
          value={filteredRIS.length - complete}
          meta="Tahap aktif"
          tone="info"
          onClick={() => go("ris")}
        />
        <Metric
          label="Menunggu Penomoran"
          value={
            filteredRIS.filter((r) => currentStage(r).nama === "Penomoran SK")
              .length
          }
          meta="Penomoran SK"
          tone="warning"
          onClick={() => go("ris")}
        />
        <Metric
          label="Menunggu Publikasi"
          value={
            filteredRIS.filter((r) => currentStage(r).nama === "Publikasi SK")
              .length
          }
          meta="Publikasi SK"
          tone="warning"
          onClick={() => go("ris")}
        />
        <Metric
          label="Selesai"
          value={complete}
          meta="Telah dipublikasi"
          tone="success"
          onClick={() => go("ris")}
        />
      </div>

      <div className="dashboard-chart-grid ris-charts">
        <Card>
          <SectionHead
            title="Distribusi Tahapan RIS/SK"
            action={
              <Select
                value={workflow}
                onChange={(e) => setWorkflow(e.target.value as "A" | "B")}
              >
                <option value="A">Keputusan Rektor (10)</option>
                <option value="B">Keputusan WR 2 (9)</option>
              </Select>
            }
          />
          <div className="stage-bars">
            {stages.map((stage) => {
              const count = flowRecords.filter(
                (r) => currentStage(r).nama === stage.nama,
              ).length
              return (
                <button
                  key={stage.nama}
                  className={count > 0 ? "has-items" : ""}
                  title={`${stage.nama} — Pihak: ${stage.pihak} (${count} berkas)`}
                  onClick={() => go("ris", `stage:${workflow}:${stage.nama}`)}
                >
                  <div className="stage-label-wrap">
                    <span className="stage-name">{stage.nama}</span>
                    <span className="stage-pihak" title={stage.pihak}>
                      <span className="stage-pihak-dot" />
                      {stage.pihak}
                    </span>
                  </div>
                  <progress
                    className="stage-progress burgundy"
                    max={Math.max(flowRecords.length, 1)}
                    value={count}
                  />
                  <strong>
                    {count}{" "}
                    <small>
                      (
                      {flowRecords.length
                        ? Math.round((count / flowRecords.length) * 100)
                        : 0}
                      %)
                    </small>
                  </strong>
                </button>
              )
            })}
          </div>
        </Card>

        <Card>
          <SectionHead
            title="Kategori Mutasi & Karir RIS/SK"
            subtitle="Promosi, demosi, rotasi & pengangkatan"
            action={
              <button className="text-action" onClick={() => go("ris")}>
                Lihat Semua
              </button>
            }
          />
          <CareerMovementChart
            items={careerCategoriesRIS}
            total={filteredRIS.length}
            onSelectCategory={(cat) => go("ris", `category:${cat}`)}
          />
        </Card>

        <Card>
          <SectionHead
            title="Perbandingan Pengesahan SK"
            subtitle="Keputusan Rektor vs Keputusan Wakil Rektor 2"
          />
          {filteredRIS.length ? (
            <DonutChart
              total={filteredRIS.length}
              centerLabel="Total RIS/SK"
              segments={[
                {
                  label: "Keputusan Rektor",
                  value: flowA,
                  tone: "burgundy",
                  onClick: () => go("ris", "workflow:A"),
                },
                {
                  label: "Keputusan WR 2",
                  value: flowB,
                  tone: "pink",
                  onClick: () => go("ris", "workflow:B"),
                },
              ]}
            />
          ) : (
            <Empty
              title="Belum cukup data"
              text="Perbandingan muncul setelah data RIS/SK tersedia."
            />
          )}
        </Card>

        <Card>
          <SectionHead
            title="Tren RIS/SK per Bulan"
            subtitle="Berdasarkan pembaruan terakhir"
          />
          <MonthlyTrend dates={filteredRIS.map((r) => r.updated)} />
        </Card>
      </div>
      <div className="dashboard-grid dashboard-lower">
        <StageMonitor ris={filteredRIS} employees={employees} go={go} />
        <DocumentExplorer
          ba={ba}
          ris={ris}
          requests={requests}
          employees={employees}
          go={go}
        />
      </div>
    </div>
  )
}

function DashboardRequests({
  requests,
  employees,
  go,
}: {
  requests: Request[]
  employees: Employee[]
  go: (p: Page, filter?: string) => void
}) {
  const statuses: RequestStatus[] = [
    "Pending",
    "Sirkulir Ajuan ke YPT",
    "Closed",
  ]
  const attention = requests.filter((r) => r.status !== "Closed").slice(0, 5)

  return (
    <div className="dashboard-pane">
      <div className="metrics four">
        <Metric
          label="Total Pengajuan"
          value={requests.length}
          meta="Seluruh kategori"
          onClick={() => go("pengajuan")}
        />
        {statuses.map((status, i) => (
          <Metric
            key={status}
            label={status}
            value={requests.filter((r) => r.status === status).length}
            meta={i === 2 ? "Pengajuan selesai" : "Masih berjalan"}
            tone={i === 0 ? "warning" : i === 1 ? "info" : "success"}
            onClick={() => go("pengajuan")}
          />
        ))}
      </div>
      <div className="dashboard-grid request-dashboard">
        <Card>
          <SectionHead
            title="Status per Kategori Pengajuan"
            subtitle="Distribusi tiga status resmi"
          />
          <div className="stacked-chart">
            <div className="stack-legend">
              {statuses.map((s, i) => (
                <span key={s}>
                  <i className={`stack-tone-${i}`} />
                  {s}
                </span>
              ))}
            </div>
            {CATEGORIES.map((category) => {
              const rows = requests.filter((r) => r.category === category)
              const total = rows.length
              return (
                <div className="stack-row" key={category}>
                  <span>{category}</span>
                  <div className="stack-track">
                    {statuses.map((status, i) => {
                      const value = rows.filter(
                        (r) => r.status === status,
                      ).length
                      return value ? (
                        <button
                          key={status}
                          className={`stack-tone-${i}`}
                          style={{ width: `${(value / total) * 100}%` }}
                          onClick={() => go("pengajuan", category)}
                          title={`${status}: ${value}`}
                        >
                          {value}
                        </button>
                      ) : null
                    })}
                  </div>
                  <strong>{total}</strong>
                </div>
              )
            })}
          </div>
        </Card>
        <Card>
          <SectionHead
            title="Daftar Pengajuan yang Perlu Perhatian"
            subtitle="Pengajuan yang masih berjalan"
            action={
              <button className="text-action" onClick={() => go("pengajuan")}>
                Lihat Semua
              </button>
            }
          />
          {attention.length ? (
            <div className="attention-list">
              {attention.map((r) => (
                <button key={r.id} onClick={() => go("pengajuan", r.id)}>
                  <span className="attention-icon">
                    <Icon name="inbox" />
                  </span>
                  <span>
                    <strong>{r.nomor}</strong>
                    <small>
                      {emp(employees, r.employeeId)?.nama} · {r.category}
                    </small>
                  </span>
                  <Badge tone={r.status === "Pending" ? "danger" : "neutral"}>
                    {r.status}
                  </Badge>
                  <Icon name="chevron" />
                </button>
              ))}
            </div>
          ) : (
            <Empty
              title="Tidak ada pengajuan yang perlu perhatian"
              text="Seluruh pengajuan telah berstatus Closed."
            />
          )}
        </Card>
      </div>
    </div>
  )
}

function Dashboard({
  ba,
  ris,
  requests,
  employees,
  sotkPositions,
  go,
  isAdmin,
}: {
  ba: BA[]
  ris: RIS[]
  requests: Request[]
  employees: Employee[]
  sotkPositions: SOTKPosition[]
  go: (p: Page, filter?: string) => void
  isAdmin: boolean
}) {
  const [activeTab, setActiveTab] = useState<ExplorerTab>("ba")

  return (
    <>
      <PageHead
        page="ringkasan"
        action={
          !isAdmin ? (
            <div className="dashboard-head-action">
              <Badge tone="neutral">Akses Baca Saja</Badge>
            </div>
          ) : undefined
        }
      />

      {/* Dashboard Overview: Tabs, Metrics, Analytics, & Integrated Explorer */}
      <DashboardTabs active={activeTab} setActive={setActiveTab} />
      {activeTab === "ba" && (
        <DashboardBA
          ba={ba}
          ris={ris}
          requests={requests}
          employees={employees}
          sotkPositions={sotkPositions}
          go={go}
          isAdmin={isAdmin}
        />
      )}
      {activeTab === "ris" && (
        <DashboardRIS
          ris={ris}
          ba={ba}
          requests={requests}
          employees={employees}
          go={go}
        />
      )}
    </>
  )
}

// ============================================================================
// SHARED FORM & DETAIL HELPERS
// ============================================================================

function Filters({
  search,
  setSearch,
  children,
  clear,
}: {
  search: string
  setSearch: (s: string) => void
  children?: React.ReactNode
  clear: () => void
}) {
  return (
    <Card className="filters">
      <div className="search-wrap">
        <Icon name="search" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nomor dokumen, nama pegawai, atau NIP..."
        />
      </div>
      {children}
      <Button variant="ghost" onClick={clear}>
        Hapus Filter
      </Button>
    </Card>
  )
}

function RecordCard({ children }: { children: React.ReactNode }) {
  return <div className="record-card">{children}</div>
}

function DataValue({
  label,
  children,
}: {
  label: string
  children?: React.ReactNode
}) {
  return (
    <div className="data-value">
      <span>{label}</span>
      <strong>{children || "Belum diisi"}</strong>
    </div>
  )
}

function QuickEdit({
  children,
  tone,
  onClick,
  label,
}: {
  children: React.ReactNode
  tone: "neutral" | "success" | "warning" | "info" | "danger" | "accent"
  onClick: () => void
  label: string
}) {
  return (
    <button
      className={`quick-edit quick-edit-${tone}`}
      onClick={onClick}
      title={label}
    >
      <span>{children}</span>
      <Icon name="edit" size={13} />
    </button>
  )
}

function QuickIntro({
  current,
  next,
  type,
}: {
  current: string
  next?: string
  type: string
}) {
  return (
    <div className="quick-intro">
      <span className="quick-intro-icon">
        <Icon name="edit" />
      </span>
      <div>
        <span className="eyebrow">PEMBARUAN CEPAT</span>
        <strong>{current}</strong>
        <small>
          {next
            ? `Berikutnya: ${next}`
            : `Perbarui ${type} tanpa menimpa riwayat kronologis.`}
        </small>
      </div>
    </div>
  )
}

function DetailSection({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) {
  return (
    <section className="detail-section">
      <div className="detail-section-title">{title}</div>
      <div className="data-grid">{children}</div>
    </section>
  )
}

function Timeline({
  items,
}: {
  items: {
    title: string
    active?: boolean
    pending?: boolean
    rows: string[][]
  }[]
}) {
  return (
    <div className="timeline">
      {items.map((x, i) => (
        <div
          className={`timeline-item ${x.active ? "active" : ""} ${x.pending ? "pending" : ""
            }`}
          key={`${x.title}-${i}`}
        >
          <span className="timeline-marker">
            {x.pending ? i + 1 : <Icon name="check" size={14} />}
          </span>
          <div className="timeline-content">
            <div className="timeline-title">
              <strong>{x.title}</strong>
              {x.active && <Badge tone="accent">Sedang Berjalan</Badge>}
              {x.pending && <Badge tone="neutral">Belum Dimulai</Badge>}
            </div>
            <div className="timeline-rows">
              {x.rows.map(([k, v]) => {
                const isFull =
                  k.toLowerCase().includes("catatan") ||
                  k.toLowerCase().includes("riwayat")
                const isDuration = k.toLowerCase().includes("durasi")
                return (
                  <span
                    key={k}
                    style={isFull ? { gridColumn: "1 / -1" } : undefined}
                  >
                    <small>{k}</small>
                    <strong
                      style={
                        isDuration
                          ? {
                            color: "var(--maroon-700, #8f2635)",
                            fontWeight: 600,
                          }
                          : undefined
                      }
                    >
                      {v}
                    </strong>
                  </span>
                )
              })}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

function FormActions({
  close,
  submitLabel = "Simpan Data",
}: {
  close: () => void
  submitLabel?: string
}) {
  return (
    <div className="form-actions">
      <Button type="button" variant="secondary" onClick={close}>
        Batal
      </Button>
      <Button type="submit">{submitLabel}</Button>
    </div>
  )
}

// ============================================================================
// MODUL BERITA ACARA (BA)
// ============================================================================

function BAPage({
  records,
  setRecords,
  employees,
  sotkPositions,
  isAdmin,
  user,
  initialFilter,
  log,
  notify,
  onQuickAddEmployee,
  onCloseDetail,
}: {
  records: BA[]
  setRecords: (b: BA[]) => void
  employees: Employee[]
  sotkPositions: SOTKPosition[]
  isAdmin: boolean
  user?: UserProfile | null
  initialFilter: string
  log: (action: string, target: string, description: string) => void
  notify: (msg: string, type?: "success" | "error" | "info") => void
  onQuickAddEmployee?: (input: {
    nama: string
    nip: string
    loker: string
    unit: string
  }) => string | null
  onCloseDetail?: () => void
}) {
  const isKnownInitialFilter =
    !initialFilter ||
    [
      "aktif",
      "selesai",
      "tindak",
      "lanjut",
      "tidak",
      "Mba Aul",
      "Mas Wahyu",
      "unassigned",
    ].includes(initialFilter) ||
    initialFilter.startsWith("jenis:") ||
    records.some((x) => x.id === initialFilter)
  const [search, setSearch] = useState(
    isKnownInitialFilter ? "" : initialFilter,
  )
  const [positionFilter, setPositionFilter] = useState("")
  const [continuationFilter, setContinuationFilter] = useState("")
  const [selected, setSelected] = useState<BA | null>(
    records.find((x) => x.id === initialFilter) ?? null,
  )
  const [modal, setModal] =
    useState<"add" | "handling" | "decision" | "assign" | "complete" | null>(
      null,
    )
  const [returnToDetail, setReturnToDetail] = useState(false)

  const closeHandlingModal = () => {
    setModal(null)
    if (!returnToDetail) {
      setSelected(null)
    }
    setReturnToDetail(false)
  }

  // Complete / Edit BA states (untuk PIC Drafter & Admin)
  const [completeTarget, setCompleteTarget] = useState<BA | null>(null)
  const [editEmployeeIds, setEditEmployeeIds] = useState<string[]>([])
  const [editJenis, setEditJenis] = useState("JAD - Pengangkatan pertama")
  const [editCustomJenis, setEditCustomJenis] = useState("")
  const [editProposedPosition, setEditProposedPosition] = useState("")
  const [editHandlingPosition, setEditHandlingPosition] = useState("")
  const [editTanggalEksekusi, setEditTanggalEksekusi] = useState("")
  const [editCatatan, setEditCatatan] = useState("")

  const [handlingAction, setHandlingAction] = useState<"advance" | "correct">(
    "advance",
  )
  const [correctHandlingIdx, setCorrectHandlingIdx] = useState(0)

  // Decision & Publication States
  const [decisionChoice, setDecisionChoice] =
    useState<BAContinuation>("Belum Diputuskan")
  const [decisionNomorBA, setDecisionNomorBA] = useState("")
  const [decisionTanggalTerbit, setDecisionTanggalTerbit] = useState("")

  const [formEmployeeIds, setFormEmployeeIds] = useState<string[]>(
    employees[0]?.id ? [employees[0].id] : [],
  )
  const [formProposedPosition, setFormProposedPosition] = useState("")
  const [formHandlingPosition, setFormHandlingPosition] = useState(
    sotkPositions[0]?.nama || "",
  )
  const [formJenis, setFormJenis] = useState("JAD - Pengangkatan pertama")
  const [formCustomJenis, setFormCustomJenis] = useState("")
  const [jenisFilter, setJenisFilter] = useState("")
  const isMbaAul =
    user?.email === "admin@univ.ac.id" ||
    user?.fullName?.includes("Mba Aul") ||
    user?.fullName?.includes("Aulia")
  const isMasWahyu =
    user?.email?.includes("wahyu") || user?.fullName?.includes("Wahyu")
  const isKaur = user?.role === "Kaur" || user?.email?.includes("kaur")
  const isDrafter = (isMbaAul || isMasWahyu) && !isKaur

  const [picFilter, setPicFilter] = useState(() => {
    if (isDrafter) {
      return isMbaAul ? "Mba Aul" : "Mas Wahyu"
    }
    if (
      initialFilter === "Mba Aul" ||
      initialFilter === "Mas Wahyu" ||
      initialFilter === "unassigned"
    ) {
      return initialFilter
    }
    return ""
  })

  // Penugasan Staf & WhatsApp states
  const [assignTarget, setAssignTarget] = useState<BA | null>(null)
  const [formPicName, setFormPicName] = useState<string>(DEFAULT_PICS[0].name)
  const [formCustomPicName, setFormCustomPicName] = useState("")
  const [formPicPhone, setFormPicPhone] = useState<string>(
    DEFAULT_PICS[0].phone,
  )
  const [formAutoOpenWA, setFormAutoOpenWA] = useState(true)
  const [newBAAssigned, setNewBAAssigned] = useState<{
    item: BA
    waUrl: string
  } | null>(null)

  const scopedRecords = records.filter((r) => {
    if (isDrafter) {
      if (isMbaAul) return r.picName === "Mba Aul" || !r.picName
      if (isMasWahyu) return r.picName === "Mas Wahyu"
    }
    return true
  })

  const countAul = records.filter((r) => r.picName === "Mba Aul").length
  const countWahyu = records.filter((r) => r.picName === "Mas Wahyu").length
  const countUnassigned = records.filter((r) => !r.picName).length

  useEffect(() => {
    if (isDrafter) {
      setPicFilter(isMbaAul ? "Mba Aul" : "Mas Wahyu")
    } else if (
      initialFilter === "Mba Aul" ||
      initialFilter === "Mas Wahyu" ||
      initialFilter === "unassigned"
    ) {
      setPicFilter(initialFilter)
    } else {
      setPicFilter("")
    }
    if (initialFilter?.startsWith("jenis:")) {
      setJenisFilter(initialFilter.replace("jenis:", ""))
    }
  }, [initialFilter, isDrafter, isMbaAul])

  const filtered = scopedRecords.filter((r) => {
    const matchesSearch = `${r.nde} ${r.nomor} ${r.picName || ""} ${docEmpSearchText(
      employees,
      r,
    )}`
      .toLowerCase()
      .includes(search.toLowerCase())
    const currentPos = r.handling.at(-1)?.posisi ?? ""
    const matchesPosition = !positionFilter || currentPos === positionFilter
    const matchesContinuation =
      !continuationFilter || r.continuation === continuationFilter
    const matchesPic = isDrafter
      ? true
      : !picFilter
        ? true
        : picFilter === "unassigned"
          ? !r.picName
          : r.picName === picFilter
    const matchesJenis =
      !jenisFilter ||
      r.jenis === jenisFilter ||
      (jenisFilter === "Lainnya" &&
        !["JAD - Pengangkatan pertama", "JAD - BKD", "JAD - Ajuan LK dan GB", "JAD - Serdos", "JAD - OPEX dan CAPEX", "Karir - Pergerakan struktural (promosi)", "Karir - Pergerakan struktural (demosi)", "Karir - Pergerakan struktural (rotasi)", "Karir - Permohonan assessment", "Karir - Pindah homebase", "Karir - Lintas karir", "Karir - Penyesuaian SOTK"].includes(r.jenis))
    const matchesDashboard =
      initialFilter === "aktif"
        ? !isBAFinished(r)
        : initialFilter === "selesai"
          ? isBAFinished(r)
          : initialFilter === "tindak"
            ? r.continuation === "Belum Diputuskan" ||
            !r.nomor ||
            r.nomor === "Belum diisi"
            : initialFilter === "lanjut"
              ? r.continuation === "Dilanjutkan ke RIS/SK"
              : initialFilter === "tidak"
                ? r.continuation === "Tidak Dilanjutkan ke RIS/SK"
                : true
    return (
      matchesSearch &&
      matchesPosition &&
      matchesContinuation &&
      matchesJenis &&
      matchesPic &&
      matchesDashboard
    )
  })

  const positions = [
    ...new Set(
      scopedRecords.map((r) => r.handling.at(-1)?.posisi).filter(Boolean),
    ),
  ]

  const employeeOptions = employees.map((e) => ({
    value: e.id,
    label: e.nama,
    sublabel: `${e.nip} · ${e.loker} (${e.unit})`,
  }))

  const sotkOptions = sotkPositions.map((p) => ({
    value: p.nama,
    label: p.nama,
    sublabel: `${p.kode} · ${p.unit}`,
  }))

  const addBA = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    try {
      const f = new FormData(e.currentTarget)
      const now = new Date().toISOString()
      const rawMulai = f.get("mulai")
      const draftMulai =
        rawMulai && String(rawMulai) !== "null" && String(rawMulai).trim()
          ? String(rawMulai)
          : now

      const selectedJenis = formJenis
      const customJenis = formCustomJenis.trim()
      const finalJenis =
        selectedJenis === "Lainnya" && customJenis ? customJenis : selectedJenis

      const selfPic = isMasWahyu
        ? DEFAULT_PICS.find((p) => p.id === "wahyu") || DEFAULT_PICS[1]
        : DEFAULT_PICS[0]
      const finalPicName = isKaur
        ? formPicName === "Lainnya"
          ? formCustomPicName.trim() || "Staf Drafter"
          : formPicName
        : selfPic.name
      const finalPicPhone = isKaur ? formPicPhone.trim() : selfPic.phone
      const ndeValue = String(f.get("nde") || "").trim()
      const selectedEmps = docEmps(employees, { employeeIds: formEmployeeIds })
      const targetEmp = selectedEmps[0]
      const targetEmpSummary = docEmpLabel(
        employees,
        { employeeIds: formEmployeeIds },
        "Pegawai",
      )
      const assigner = user?.fullName || "Kaur Pengembangan Karir"

      const finalProposedPosition =
        formProposedPosition.trim() ||
        String(f.get("posisiUsulan") || "").trim() ||
        "Belum ditentukan"

      const rawNDE = f.get("tanggalNDE")
      const finalTanggalNDE =
        rawNDE && String(rawNDE) !== "null" && String(rawNDE).trim()
          ? String(rawNDE)
          : now.slice(0, 10)

      const rawDisposisi = f.get("tanggalDisposisi")
      const finalTanggalDisposisi =
        rawDisposisi &&
          String(rawDisposisi) !== "null" &&
          String(rawDisposisi).trim()
          ? String(rawDisposisi)
          : isKaur
            ? now.slice(0, 10)
            : undefined

      const rawEksekusi = f.get("tanggalEksekusi")
      const finalTanggalEksekusi =
        rawEksekusi &&
          String(rawEksekusi) !== "null" &&
          String(rawEksekusi).trim()
          ? String(rawEksekusi)
          : draftMulai.slice(0, 10)

      const isCreatedByKaur = isKaur

      const item: BA = {
        id: crypto.randomUUID(),
        nde: ndeValue,
        nomor: "Belum diisi", // Draf awal belum memiliki nomor resmi BA
        employeeId: isCreatedByKaur ? "" : formEmployeeIds[0] || "",
        employeeIds: isCreatedByKaur ? [] : formEmployeeIds,
        posisiUsulan: isCreatedByKaur ? "Belum diisi" : finalProposedPosition,
        jenis: isCreatedByKaur ? "Belum diisi" : finalJenis,
        catatan: String(f.get("catatan") || ""),
        continuation: "Belum Diputuskan",
        tanggalNDE: finalTanggalNDE,
        tanggalDisposisi: finalTanggalDisposisi,
        tanggalEksekusi: finalTanggalEksekusi,
        picName: finalPicName,
        picPhone: finalPicPhone,
        assignedBy: assigner,
        assignedAt: now,
        handling: [
          {
            posisi: isCreatedByKaur
              ? "Drafter"
              : formHandlingPosition || "Drafter",
            mulai: draftMulai,
            selesai:
              !isCreatedByKaur && isRektorPosition(formHandlingPosition)
                ? draftMulai
                : undefined,
            catatan:
              String(f.get("catatan") || "").trim() ||
              `Disposisi penugasan draf Berita Acara kepada ${finalPicName}`,
            author: assigner,
            recorded: now,
          },
        ],
        updated: now,
      }

      const next = [item, ...records]
      setRecords(next)
      syncBA(next, item)
      log(
        "Menambah BA & Disposisi NDE",
        item.nde,
        `Membuat draf Berita Acara baru (${item.jenis}) dari NDE ${item.nde}. Ditugaskan kepada: ${finalPicName}.`,
      )
      notify(
        `Draf BA berhasil dibuat & ditugaskan kepada ${finalPicName}.`,
        "success",
      )
      setModal(null)

      // Buat tautan WhatsApp resmi penugasan (hanya saat Kaur menugaskan PIC)
      if (isKaur && finalPicPhone) {
        const waUrl = buildWhatsAppTaskUrl({
          phone: finalPicPhone,
          picName: finalPicName,
          nde: ndeValue,
          employeeName: isCreatedByKaur
            ? "Akan dilengkapi oleh Drafter"
            : targetEmpSummary,
          nip: isCreatedByKaur
            ? undefined
            : selectedEmps.length === 1
              ? targetEmp?.nip
              : undefined,
          proposedPosition: isCreatedByKaur
            ? "Akan dilengkapi oleh Drafter"
            : formProposedPosition,
          jenis: isCreatedByKaur ? "Perlu dilengkapi oleh Drafter" : finalJenis,
          catatan: String(f.get("catatan") || ""),
          assignedBy: assigner,
        })

        if (formAutoOpenWA) {
          window.open(waUrl, "_blank")
        }

        setNewBAAssigned({ item, waUrl })
      }
    } catch (err) {
      console.error("Error creating BA:", err)
      notify("Terjadi kesalahan saat memproses draf BA.", "error")
    }
  }

  const openCompleteModal = (item: BA) => {
    setCompleteTarget(item)
    const existingIds = docEmpIds(item)
    setEditEmployeeIds(
      existingIds.length ? existingIds : employees[0]?.id ? [employees[0].id] : [],
    )
    setEditJenis(
      item.jenis && item.jenis !== "Belum diisi"
        ? item.jenis
        : "JAD - Pengangkatan pertama",
    )
    setEditCustomJenis("")
    setEditProposedPosition(
      item.posisiUsulan &&
        item.posisiUsulan !== "Belum diisi" &&
        item.posisiUsulan !== "Belum ditentukan"
        ? item.posisiUsulan
        : "",
    )
    setEditHandlingPosition(
      item.handling.at(-1)?.posisi || sotkPositions[0]?.nama || "Drafter",
    )
    setEditTanggalEksekusi(item.handling[0]?.mulai || nowLocal())
    setEditCatatan(item.catatan || "")
    setModal("complete")
  }

  const saveCompletedBA = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!completeTarget) return
    if (editEmployeeIds.length === 0) {
      notify("Silakan pilih minimal 1 pegawai terlebih dahulu.", "error")
      return
    }
    const now = new Date().toISOString()
    const selectedJenis = editJenis
    const custom = editCustomJenis.trim()
    const finalJenis =
      selectedJenis === "Lainnya" && custom ? custom : selectedJenis

    const empSummary = docEmpLabel(
      employees,
      { employeeIds: editEmployeeIds },
      "Pegawai",
    )
    const updaterName = user?.fullName || "PIC Drafter"

    const updatedItem: BA = {
      ...completeTarget,
      employeeId: editEmployeeIds[0] || "",
      employeeIds: editEmployeeIds,
      jenis: finalJenis,
      posisiUsulan: editProposedPosition.trim() || "Belum diisi",
      catatan: editCatatan.trim(),
      updated: now,
      handling: completeTarget.handling.map((h, idx) =>
        idx === 0
          ? {
            ...h,
            posisi: editHandlingPosition || h.posisi,
            mulai: editTanggalEksekusi || h.mulai,
            selesai:
              isRektorPosition(editHandlingPosition || h.posisi) && !h.selesai
                ? editTanggalEksekusi || h.mulai
                : h.selesai,
            catatan:
              h.catatan ||
              `Draf BA dilengkapi oleh ${updaterName}`,
          }
          : h,
      ),
    }

    const next = records.map((r) =>
      r.id === completeTarget.id ? updatedItem : r,
    )
    setRecords(next)
    if (selected && selected.id === completeTarget.id) {
      setSelected(updatedItem)
    }
    syncBA(next, updatedItem)
    log(
      "Melengkapi Data Draf BA",
      updatedItem.nde,
      `Data draf BA NDE ${updatedItem.nde} berhasil dilengkapi untuk ${empSummary} (${finalJenis}) oleh ${updaterName}.`,
    )
    notify(
      `Data draf BA NDE ${updatedItem.nde} berhasil disimpan & dilengkapi.`,
      "success",
    )
    setModal(null)
  }

  const assignPIC = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!assignTarget) return
    if (!isKaur) {
      notify("Hanya Kaur yang berhak mengubah penugasan PIC.", "error")
      return
    }
    const f = new FormData(e.currentTarget)
    const now = new Date().toISOString()
    const finalPicName =
      formPicName === "Lainnya"
        ? formCustomPicName.trim() || "Staf Drafter"
        : formPicName
    const finalPicPhone = formPicPhone.trim()
    const assigner = user?.fullName || "Kaur Pengembangan Karir"
    const catatanDisposisi = String(f.get("catatanDisposisi") || "").trim()
    const targetEmp = emp(employees, docEmpIds(assignTarget)[0] || "")

    const updatedItem: BA = {
      ...assignTarget,
      picName: finalPicName,
      picPhone: finalPicPhone,
      assignedBy: assigner,
      assignedAt: now,
      catatan: catatanDisposisi
        ? `${assignTarget.catatan ? `${assignTarget.catatan}\n` : ""
        }[Disposisi oleh ${assigner}]: ${catatanDisposisi}`
        : assignTarget.catatan,
      updated: now,
    }

    const next = records.map((r) =>
      r.id === assignTarget.id ? updatedItem : r,
    )
    setRecords(next)
    if (selected && selected.id === assignTarget.id) {
      setSelected(updatedItem)
    }
    syncBA(next, updatedItem)
    log(
      "Disposisi & Penugasan PIC Drafter",
      updatedItem.nomor && updatedItem.nomor !== "Belum diisi"
        ? updatedItem.nomor
        : updatedItem.nde,
      `Mendisposisikan penugasan berkas NDE ${updatedItem.nde} kepada ${finalPicName}.${catatanDisposisi ? ` Catatan: ${catatanDisposisi}` : ""
      }`,
    )
    notify(
      `Berkas NDE ${updatedItem.nde} berhasil ditugaskan kepada ${finalPicName}.`,
      "success",
    )
    setAssignTarget(null)
    setModal(null)

    if (finalPicPhone) {
      const waUrl = buildWhatsAppTaskUrl({
        phone: finalPicPhone,
        picName: finalPicName,
        nde: updatedItem.nde,
        employeeName: targetEmp?.nama || "Pegawai",
        nip: targetEmp?.nip,
        proposedPosition: updatedItem.posisiUsulan,
        jenis: updatedItem.jenis,
        catatan: catatanDisposisi,
        assignedBy: assigner,
      })
      if (formAutoOpenWA) {
        window.open(waUrl, "_blank")
      }
      setNewBAAssigned({ item: updatedItem, waUrl })
    }
  }

  const updateHandling = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!selected) return
    const f = new FormData(e.currentTarget)
    const now = new Date().toISOString()

    if (handlingAction === "advance") {
      const currentIdx = selected.handling.length - 1
      const currentHandling = selected.handling[currentIdx]
      const selesaiInput = String(f.get("selesai"))
      if (!selesaiInput) {
        notify("Waktu selesai penanganan posisi saat ini wajib diisi.", "error")
        return
      }

      const currentMulaiMs = new Date(currentHandling.mulai).getTime()
      const selesaiMs = new Date(selesaiInput).getTime()
      if (selesaiMs < currentMulaiMs) {
        notify(
          "Waktu selesai tidak boleh lebih awal dari waktu mulai penanganan saat ini.",
          "error",
        )
        return
      }

      const catatan = String(f.get("catatan") || "").trim()
      const newPosisi = formHandlingPosition || String(f.get("posisi"))
      const durasi = calcCalendarDuration(currentHandling.mulai, selesaiInput)
      const reachesRektor = isRektorPosition(newPosisi)

      const updatedHandling: Handling[] = selected.handling.map((h, i) => {
        if (i === currentIdx) {
          return {
            ...h,
            selesai: selesaiInput,
            catatan: h.catatan,
            author: user?.fullName || "Administrator",
            recorded: now,
          }
        }
        return h
      })

      const newHandling: Handling = {
        posisi: newPosisi,
        mulai: selesaiInput, // Waktu selesai posisi sebelumnya OTOMATIS jadi waktu mulai posisi berikutnya!
        selesai: reachesRektor ? selesaiInput : undefined,
        catatan:
          catatan ||
          (reachesRektor
            ? "Berkas telah sampai di Rektor dan penanganan BA otomatis selesai."
            : "Menunggu proses disposisi/penanganan."),
        author: user?.fullName || "Administrator",
        recorded: now,
      }
      updatedHandling.push(newHandling)

      const updatedItem: BA = {
        ...selected,
        updated: now,
        handling: updatedHandling,
      }

      const next = records.map((r) => (r.id === selected.id ? updatedItem : r))
      setRecords(next)
      setSelected(updatedItem)
      syncBA(next, updatedItem)
      log(
        "Melanjutkan Penanganan BA",
        selected.nomor,
        `Menyelesaikan penanganan pada '${currentHandling.posisi}' pada ${fmt(selesaiInput)} (Durasi: ${durasi}). Melanjutkan ke '${newPosisi}'${reachesRektor ? " (otomatis selesai di Rektor)" : ` mulai ${fmt(selesaiInput)}`}.`,
      )
      notify(
        reachesRektor
          ? "Penanganan telah mencapai Rektor dan otomatis ditandai selesai."
          : "Penanganan posisi berhasil diselesaikan dan posisi berikutnya terhubung otomatis.",
        "success",
      )
      closeHandlingModal()
      return
    }

    if (handlingAction === "correct") {
      const targetHandling = selected.handling[correctHandlingIdx]
      if (!targetHandling || !targetHandling.selesai) {
        notify("Penanganan yang dipilih belum memiliki waktu selesai.", "error")
        return
      }

      const newSelesaiInput = String(f.get("newSelesai"))
      const reason = String(f.get("reason") || "").trim()
      if (!newSelesaiInput || !reason) {
        notify("Waktu selesai baru dan alasan koreksi wajib diisi.", "error")
        return
      }

      const targetMulaiMs = new Date(targetHandling.mulai).getTime()
      const newSelesaiMs = new Date(newSelesaiInput).getTime()
      if (newSelesaiMs < targetMulaiMs) {
        notify(
          "Waktu selesai koreksi tidak boleh lebih awal dari waktu mulai.",
          "error",
        )
        return
      }

      const oldSelesai = targetHandling.selesai
      const updatedHandling: Handling[] = selected.handling.map((h, i) => {
        if (i === correctHandlingIdx) {
          return {
            ...h,
            selesai: newSelesaiInput,
            catatan:
              `${h.catatan || ""} • [Koreksi waktu selesai pada ${shortDate(now)}: ${reason}]`.trim(),
            recorded: now,
          }
        }
        if (i === correctHandlingIdx + 1) {
          return {
            ...h,
            mulai: newSelesaiInput, // Diselaraskan otomatis ke waktu mulai posisi berikutnya!
            recorded: now,
          }
        }
        return h
      })

      const updatedItem: BA = {
        ...selected,
        updated: now,
        handling: updatedHandling,
      }

      const next = records.map((r) => (r.id === selected.id ? updatedItem : r))
      setRecords(next)
      setSelected(updatedItem)
      syncBA(next, updatedItem)

      const nextPosisi = selected.handling[correctHandlingIdx + 1]?.posisi
      const oldNextMulai = selected.handling[correctHandlingIdx + 1]?.mulai
      log(
        "Koreksi Waktu Penanganan BA",
        selected.nomor,
        `Koreksi waktu selesai penanganan '${targetHandling.posisi}' dari ${fmt(oldSelesai)} menjadi ${fmt(newSelesaiInput)}. ${nextPosisi && oldNextMulai
          ? `Waktu mulai posisi berikutnya ('${nextPosisi}') otomatis disesuaikan dari ${fmt(oldNextMulai)} menjadi ${fmt(newSelesaiInput)}. `
          : ""
        }Alasan: ${reason}`,
      )
      notify(
        "Waktu selesai penanganan berhasil dikoreksi dan posisi berikutnya telah diselaraskan.",
        "success",
      )
      closeHandlingModal()
      return
    }
  }

  const decide = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!selected) return
    const f = new FormData(e.currentTarget)
    const now = new Date().toISOString()
    const decision = decisionChoice
    const nomorBA = decisionNomorBA.trim()
    const tanggalTerbit = decisionTanggalTerbit.trim()

    if (decision === "Dilanjutkan ke RIS/SK" && !nomorBA) {
      notify(
        "Nomor resmi surat BA wajib diisi saat melanjutkan ke RIS/SK.",
        "error",
      )
      return
    }

    const isFinishing =
      decision === "Dilanjutkan ke RIS/SK" ||
      decision === "Tidak Dilanjutkan ke RIS/SK"

    // Jika diputuskan selesai (lanjut / tidak lanjut), pastikan posisi penanganan terakhir ditutup jika belum memiliki waktu selesai
    const updatedHandling = selected.handling.map((h, i) => {
      if (i === selected.handling.length - 1 && !h.selesai && isFinishing) {
        return {
          ...h,
          selesai: tanggalTerbit
            ? `${tanggalTerbit}T${new Date().toTimeString().slice(0, 8)}`
            : now,
          catatan: h.catatan || `Penanganan selesai (${decision})`,
          author: "Administrator",
          recorded: now,
        }
      }
      return h
    })

    const formattedTanggalTerbit = tanggalTerbit
      ? tanggalTerbit.includes("T")
        ? tanggalTerbit
        : `${tanggalTerbit}T00:00:00.000Z`
      : selected.tanggalTerbit || (isFinishing ? now : undefined)

    const updatedItem: BA = {
      ...selected,
      nomor: nomorBA || selected.nomor,
      tanggalTerbit: formattedTanggalTerbit,
      continuation: decision,
      decisionAt: String(f.get("at")) || now,
      decisionNote: String(f.get("note") || ""),
      handling: updatedHandling,
      updated: now,
    }

    const next = records.map((r) => (r.id === selected.id ? updatedItem : r))
    setRecords(next)
    setSelected(updatedItem)
    syncBA(next, updatedItem)
    log(
      "Mencatat keputusan BA",
      updatedItem.nomor && updatedItem.nomor !== "Belum diisi"
        ? updatedItem.nomor
        : updatedItem.nde,
      `Keputusan kelanjutan: ${decision}.${nomorBA ? ` Nomor resmi BA: ${nomorBA}.` : ""
      }${tanggalTerbit ? ` Tanggal surat selesai/terbit: ${tanggalTerbit}.` : ""
      }`,
    )
    notify(
      `Keputusan kelanjutan BA berhasil disimpan.${decision === "Dilanjutkan ke RIS/SK"
        ? " Nomor resmi BA diterbitkan untuk proses RIS/SK."
        : ""
      }`,
      "success",
    )
    setModal(null)
  }

  return (
    <>
      <PageHead
        page="ba"
        action={
          isAdmin || user?.role === "Kaur" ? (
            <Button
              icon="plus"
              onClick={() => {
                setFormEmployeeIds(employees[0]?.id ? [employees[0].id] : [])
                setFormProposedPosition("")
                setFormHandlingPosition(sotkPositions[0]?.nama || "")
                setFormJenis("JAD - Pengangkatan pertama")
                setFormCustomJenis("")
                setFormPicName(DEFAULT_PICS[0].name)
                setFormCustomPicName("")
                setFormPicPhone(DEFAULT_PICS[0].phone)
                setFormAutoOpenWA(true)
                setModal("add")
              }}
            >
              Tambah BA / Disposisi NDE
            </Button>
          ) : (
            <Badge tone="neutral">Akses Baca Saja</Badge>
          )
        }
      />

      <Filters
        search={search}
        setSearch={setSearch}
        clear={() => {
          setSearch("")
          setPositionFilter("")
          setContinuationFilter("")
          setJenisFilter("")
          if (!isDrafter) setPicFilter("")
        }}
      >
        {!isDrafter && (
          <Select
            value={picFilter}
            onChange={(e) => setPicFilter(e.target.value)}
            aria-label="Filter Petugas PIC"
          >
            <option value="">Semua PIC ({records.length})</option>
            <option value="Mba Aul">Mba Aul ({countAul})</option>
            <option value="Mas Wahyu">Mas Wahyu ({countWahyu})</option>
            {countUnassigned > 0 && (
              <option value="unassigned">Belum Ada PIC ({countUnassigned})</option>
            )}
          </Select>
        )}
        <Select
          value={jenisFilter}
          onChange={(e) => setJenisFilter(e.target.value)}
        >
          <option value="">Semua Jenis Pekerjaan</option>
          <option value="JAD - Pengangkatan pertama">JAD - Pengangkatan pertama</option>
          <option value="JAD - BKD">JAD - BKD</option>
          <option value="JAD - Ajuan LK dan GB">JAD - Ajuan LK dan GB</option>
          <option value="JAD - Serdos">JAD - Serdos</option>
          <option value="JAD - OPEX dan CAPEX">JAD - OPEX dan CAPEX</option>
          <option value="Karir - Pergerakan struktural (promosi)">Karir - Pergerakan struktural (promosi)</option>
          <option value="Karir - Pergerakan struktural (demosi)">Karir - Pergerakan struktural (demosi)</option>
          <option value="Karir - Pergerakan struktural (rotasi)">Karir - Pergerakan struktural (rotasi)</option>
          <option value="Karir - Permohonan assessment">Karir - Permohonan assessment</option>
          <option value="Karir - Pindah homebase">Karir - Pindah homebase</option>
          <option value="Karir - Lintas karir">Karir - Lintas karir</option>
          <option value="Karir - Penyesuaian SOTK">Karir - Penyesuaian SOTK</option>
          <option value="Lainnya">Lainnya</option>
        </Select>
        <Select
          value={positionFilter}
          onChange={(e) => setPositionFilter(e.target.value)}
        >
          <option value="">Semua Posisi Saat Ini</option>
          {positions.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </Select>
        <Select
          value={continuationFilter}
          onChange={(e) => setContinuationFilter(e.target.value)}
        >
          <option value="">Semua Kelanjutan</option>
          <option value="Belum Diputuskan">Belum Diputuskan</option>
          <option value="Dilanjutkan ke RIS/SK">Dilanjutkan ke RIS/SK</option>
          <option value="Tidak Dilanjutkan ke RIS/SK">
            Tidak Dilanjutkan ke RIS/SK
          </option>
        </Select>
      </Filters>

      <Card className="table-card">
        <SectionHead
          title={
            isDrafter
              ? "Daftar Berita Acara · Tugas Saya"
              : picFilter === "Mba Aul"
                ? "Daftar Berita Acara · Tugas Mba Aul"
                : picFilter === "Mas Wahyu"
                  ? "Daftar Berita Acara · Tugas Mas Wahyu"
                  : picFilter === "unassigned"
                    ? "Daftar Berita Acara · Belum Ada PIC"
                    : "Daftar Seluruh Berita Acara"
          }
          subtitle={`${filtered.length} berkas ditampilkan`}
        />
        {filtered.length ? (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Nomor Dokumen</th>
                    <th>Pegawai</th>
                    <th>Petugas PIC</th>
                    <th>Jabatan Usulan</th>
                    <th>Posisi Saat Ini</th>
                    <th>Eksekusi / Penanganan</th>
                    <th>Kelanjutan</th>
                    <th>Diperbarui</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id}>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          {r.nomor && r.nomor !== "Belum diisi" ? (
                            <strong style={{ fontSize: "10.5px" }}>
                              {r.nomor}
                            </strong>
                          ) : (
                            <strong
                              style={{
                                color: "var(--muted)",
                                fontSize: "10px",
                              }}
                            >
                              Draf BA
                            </strong>
                          )}
                          {r.jenis && r.jenis !== "Belum diisi" ? (
                            <Badge tone={risCategoryTone(r.jenis)}>
                              {r.jenis}
                            </Badge>
                          ) : (
                            <Badge tone="warning">Perlu Dilengkapi</Badge>
                          )}
                        </div>
                        <small style={{ marginTop: "1px" }}>NDE: {r.nde}</small>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {(() => {
                          const emps = docEmps(employees, r)
                          if (emps.length > 0) {
                            return (
                              <>
                                <div
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                  }}
                                >
                                  <strong>{emps[0].nama}</strong>
                                  {emps.length > 1 && (
                                    <Badge tone="accent">
                                      +{emps.length - 1} lainnya
                                    </Badge>
                                  )}
                                </div>
                                <small style={{ marginTop: "1px" }}>
                                  {emps.length === 1
                                    ? `${emps[0].nip} · ${emps[0].loker}`
                                    : `${emps.length} pegawai tercantum`}
                                </small>
                              </>
                            )
                          }
                          return (
                            <div
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                color: "#d97706",
                                fontSize: "10.5px",
                                fontWeight: 500,
                              }}
                            >
                              <span>⏳</span>
                              <span>Belum diisi (PIC)</span>
                            </div>
                          )
                        })()}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {r.picName ? (
                          <div
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                            }}
                          >
                            <span
                              style={{
                                width: "18px",
                                height: "18px",
                                borderRadius: "50%",
                                background:
                                  r.picName === "Mba Aul"
                                    ? "#7c3aed"
                                    : r.picName === "Mas Wahyu"
                                      ? "#0284c7"
                                      : "var(--primary)",
                                color: "#fff",
                                display: "grid",
                                placeItems: "center",
                                fontSize: "8.5px",
                                fontWeight: 700,
                                flexShrink: 0,
                              }}
                            >
                              {r.picName === "Mba Aul"
                                ? "AR"
                                : r.picName === "Mas Wahyu"
                                  ? "WP"
                                  : "PIC"}
                            </span>
                            <span
                              style={{
                                fontSize: "10.5px",
                                fontWeight: 500,
                              }}
                            >
                              {r.picName}
                            </span>
                          </div>
                        ) : isKaur ? (
                          <button
                            type="button"
                            className="table-action"
                            style={{
                              color: "#d97706",
                              borderColor: "rgba(217, 119, 6, 0.4)",
                              background: "rgba(217, 119, 6, 0.08)",
                              fontWeight: 500,
                              fontSize: "9.5px",
                              padding: "2px 7px",
                            }}
                            onClick={() => {
                              setAssignTarget(r)
                              setFormPicName(DEFAULT_PICS[0].name)
                              setFormPicPhone(DEFAULT_PICS[0].phone)
                              setFormAutoOpenWA(true)
                              setModal("assign")
                            }}
                          >
                            + Tugaskan
                          </button>
                        ) : (
                          <span
                            style={{
                              color: "var(--muted)",
                              fontStyle: "italic",
                              fontSize: "10px",
                            }}
                          >
                            Belum ada PIC
                          </span>
                        )}
                      </td>
                      <td style={{ whiteSpace: "nowrap", fontSize: "10px" }}>
                        {r.posisiUsulan && r.posisiUsulan !== "Belum diisi" ? (
                          r.posisiUsulan
                        ) : (
                          <span
                            style={{
                              color: "var(--muted)",
                              fontStyle: "italic",
                            }}
                          >
                            Belum diisi
                          </span>
                        )}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        {isAdmin ? (
                          <QuickEdit
                            tone={isBAFinished(r) ? "success" : "info"}
                            label="Perbarui posisi saat ini"
                            onClick={() => {
                              setReturnToDetail(false)
                              setSelected(r)
                              setFormHandlingPosition(
                                r.handling.at(-1)?.posisi ||
                                sotkPositions[0]?.nama ||
                                "",
                              )
                              setModal("handling")
                            }}
                          >
                            {r.handling.at(-1)?.posisi ?? "Belum diisi"}
                          </QuickEdit>
                        ) : (
                          <Badge tone={isBAFinished(r) ? "success" : "info"}>
                            {r.handling.at(-1)?.posisi ?? "Belum diisi"}
                          </Badge>
                        )}
                      </td>
                      <td style={{ whiteSpace: "nowrap", fontSize: "10px" }}>
                        {shortDate(
                          r.handling[0]?.mulai || r.handling.at(-1)?.mulai,
                        )}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <Badge tone={statusTone(r.continuation)}>
                          {r.continuation}
                        </Badge>
                      </td>
                      <td style={{ whiteSpace: "nowrap", fontSize: "10px" }}>
                        {shortDate(r.updated)}
                      </td>
                      <td style={{ whiteSpace: "nowrap", textAlign: "right" }}>
                        <div
                          style={{
                            display: "inline-flex",
                            gap: "4px",
                            alignItems: "center",
                          }}
                        >
                          {(docEmpIds(r).length === 0 ||
                            !r.jenis ||
                            r.jenis === "Belum diisi") && (
                              <button
                                className="table-action"
                                style={{
                                  color: "#2563eb",
                                  borderColor: "rgba(37, 99, 235, 0.4)",
                                  background: "rgba(37, 99, 235, 0.08)",
                                  fontWeight: 600,
                                }}
                                onClick={() => openCompleteModal(r)}
                                title="Lengkapi data draf BA"
                              >
                                <Icon name="edit" size={11} />
                                Lengkapi
                              </button>
                            )}
                          <button
                            className="table-action"
                            onClick={() => setSelected(r)}
                          >
                            <Icon name="eye" size={11} />
                            Detail
                          </button>
                          {!isDrafter && r.picName ? (
                            <button
                              className="table-action-wa"
                              title={`Chat WhatsApp ke ${r.picName}`}
                              onClick={() => {
                                const empName = docEmpLabel(employees, r, "Pegawai")
                                const waUrl = buildWhatsAppReminderUrl({
                                  phone: r.picPhone || "081234567890",
                                  picName: r.picName || "Mba Aul",
                                  nde: r.nde,
                                  employeeName: empName,
                                  currentPosition: r.handling.at(-1)?.posisi,
                                  nomorBA: r.nomor,
                                })
                                window.open(waUrl, "_blank")
                              }}
                            >
                              <Icon name="whatsapp" size={11} />
                              WA
                            </button>
                          ) : !r.picName && isKaur ? (
                            <button
                              className="table-action"
                              style={{
                                color: "#d97706",
                                borderColor: "rgba(217, 119, 6, 0.4)",
                                background: "rgba(217, 119, 6, 0.08)",
                              }}
                              onClick={() => {
                                setAssignTarget(r)
                                setFormPicName(DEFAULT_PICS[0].name)
                                setFormPicPhone(DEFAULT_PICS[0].phone)
                                setFormAutoOpenWA(true)
                                setModal("assign")
                              }}
                            >
                              <Icon name="plus" size={11} />
                              Tugaskan
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mobile-records">
              {filtered.map((r) => (
                <RecordCard key={r.id}>
                  <div className="record-top">
                    <span>
                      {r.nomor && r.nomor !== "Belum diisi" ? (
                        <strong>{r.nomor}</strong>
                      ) : (
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          <strong style={{ color: "var(--muted)" }}>
                            Draf BA
                          </strong>
                          <Badge tone="neutral">Belum Terbit</Badge>
                        </div>
                      )}
                      <small>NDE: {r.nde}</small>
                    </span>
                    <Badge tone={statusTone(r.continuation)}>
                      {r.continuation}
                    </Badge>
                  </div>
                  <DataValue label="Pegawai">
                    {docEmpLabel(employees, r, "Belum diisi")}
                  </DataValue>
                  {r.picName && (
                    <DataValue label="Petugas PIC (Drafter)">
                      <Badge tone="accent">PIC: {r.picName}</Badge>
                    </DataValue>
                  )}
                  <DataValue label="Posisi Saat Ini">
                    {isAdmin ? (
                      <QuickEdit
                        tone={isBAFinished(r) ? "success" : "info"}
                        label="Perbarui posisi"
                        onClick={() => {
                          setReturnToDetail(false)
                          setSelected(r)
                          setFormHandlingPosition(
                            r.handling.at(-1)?.posisi ||
                            sotkPositions[0]?.nama ||
                            "",
                          )
                          setModal("handling")
                        }}
                      >
                        {r.handling.at(-1)?.posisi ?? "Belum diisi"}
                      </QuickEdit>
                    ) : (
                      (r.handling.at(-1)?.posisi ?? "Belum diisi")
                    )}
                  </DataValue>
                  <div
                    style={{ display: "flex", gap: "8px", marginTop: "8px" }}
                  >
                    <Button
                      variant="secondary"
                      icon="eye"
                      onClick={() => setSelected(r)}
                    >
                      Lihat Detail
                    </Button>
                    {!isDrafter && r.picName && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{
                          color: "#16a34a",
                          borderColor: "rgba(22, 163, 74, 0.4)",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          fontSize: "12px",
                        }}
                        onClick={() => {
                          const empName = docEmpLabel(employees, r, "Pegawai")
                          const waUrl = buildWhatsAppReminderUrl({
                            phone: r.picPhone || "081234567890",
                            picName: r.picName || "Mba Aul",
                            nde: r.nde,
                            employeeName: empName,
                            currentPosition: r.handling.at(-1)?.posisi,
                            nomorBA: r.nomor,
                          })
                          window.open(waUrl, "_blank")
                        }}
                      >
                        <Icon name="whatsapp" size={14} />
                        Chat WA PIC
                      </button>
                    )}
                  </div>
                </RecordCard>
              ))}
            </div>
          </>
        ) : records.length === 0 ? (
          <Empty
            title="Belum ada berkas Berita Acara"
            text={
              isAdmin || user?.role === "Kaur"
                ? "Klik '+ Tambah BA / Disposisi NDE' di kanan atas untuk mulai mencatat berkas baru."
                : "Belum ada berkas Berita Acara yang tercatat pada sistem."
            }
          />
        ) : (
          <Empty
            title="Tidak ada berkas yang cocok"
            text="Ubah kata kunci pencarian, tab PIC, atau klik Hapus Filter."
          />
        )}
      </Card>

      {/* DETAIL MODAL */}
      {selected && !modal && (
        <Modal
          title={`Detail Berita Acara · ${selected.nomor && selected.nomor !== "Belum diisi"
            ? selected.nomor
            : `Draf (NDE: ${selected.nde})`
            }`}
          wide
          onClose={() => {
            setSelected(null)
            onCloseDetail?.()
          }}
        >
          {/* HERO SUMMARY CARD */}
          <div className="detail-hero-card">
            <div className="detail-hero-left">
              <span className="eyebrow" style={{ marginBottom: 4 }}>
                BERITA ACARA
              </span>
              <strong
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  lineHeight: 1.35,
                  marginBottom: 6,
                }}
              >
                {selected.nomor && selected.nomor !== "Belum diisi"
                  ? selected.nomor
                  : `Draf · NDE ${selected.nde}`}
              </strong>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <Badge tone={statusTone(selected.continuation)}>
                  {selected.continuation}
                </Badge>
                <Badge tone={risCategoryTone(selected.jenis)}>
                  {selected.jenis}
                </Badge>
                {selected.picName && (
                  <span style={{ fontSize: 10, color: "var(--muted)" }}>
                    PIC:{" "}
                    <strong style={{ color: "var(--text)" }}>
                      {selected.picName}
                    </strong>
                  </span>
                )}
              </div>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                gap: 4,
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  fontSize: 9,
                  color: "var(--muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                }}
              >
                Eksekusi / Penanganan
              </span>
              <strong style={{ fontSize: 12, color: "var(--text)" }}>
                {shortDate(selected.handling[0]?.mulai)}
              </strong>
              {selected.tanggalTerbit && (
                <>
                  <span
                    style={{
                      fontSize: 9,
                      color: "var(--muted)",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                      marginTop: 4,
                    }}
                  >
                    Terbit Resmi
                  </span>
                  <strong style={{ fontSize: 12, color: "var(--success)" }}>
                    {shortDate(selected.tanggalTerbit)}
                  </strong>
                </>
              )}
            </div>
          </div>

          <div className="detail-actions">
            {/* Tombol Lengkapi / Ubah Data BA untuk PIC Drafter & Admin */}
            <Button
              variant={
                docEmpIds(selected).length === 0 || selected.jenis === "Belum diisi"
                  ? "primary"
                  : "secondary"
              }
              icon="edit"
              onClick={() => openCompleteModal(selected)}
            >
              {docEmpIds(selected).length === 0 || selected.jenis === "Belum diisi"
                ? "Lengkapi Data Draf BA"
                : "Ubah / Edit Data BA"}
            </Button>
            {isKaur && (
              <Button
                variant="secondary"
                icon="user"
                onClick={() => {
                  setAssignTarget(selected)
                  setFormPicName(selected.picName || DEFAULT_PICS[0].name)
                  const matched = DEFAULT_PICS.find(
                    (p) => p.name === selected.picName,
                  )
                  setFormPicPhone(
                    selected.picPhone ||
                    matched?.phone ||
                    DEFAULT_PICS[0].phone,
                  )
                  setFormAutoOpenWA(true)
                  setModal("assign")
                }}
              >
                {selected.picName
                  ? "Ubah / Alihkan Penugasan PIC"
                  : "Tugaskan Petugas PIC (Drafter)"}
              </Button>
            )}
            {isAdmin && (
              <>
                <Button
                  variant="secondary"
                  icon="edit"
                  onClick={() => {
                    setReturnToDetail(true)
                    setFormHandlingPosition(
                      selected.handling.at(-1)?.posisi ||
                      sotkPositions[0]?.nama ||
                      "",
                    )
                    setModal("handling")
                  }}
                >
                  Perbarui Penanganan
                </Button>
                <Button
                  onClick={() => {
                    setDecisionChoice(selected.continuation)
                    setDecisionNomorBA(
                      selected.nomor && selected.nomor !== "Belum diisi"
                        ? selected.nomor
                        : "",
                    )
                    setDecisionTanggalTerbit(
                      selected.tanggalTerbit
                        ? selected.tanggalTerbit.slice(0, 10)
                        : new Date().toISOString().slice(0, 10),
                    )
                    setModal("decision")
                  }}
                >
                  Keputusan Kelanjutan
                </Button>
              </>
            )}
          </div>

          {/* PRIORITAS UTAMA: RIWAYAT POSISI & PENANGANAN BA */}
          <div
            style={{
              border: "1px solid #e7e5df",
              background: "#ffffff",
              borderRadius: "12px",
              padding: "13px 16px",
              marginBottom: "13px",
              boxShadow: "0 1px 4px rgba(0,0,0,.03)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                flexWrap: "wrap",
                marginBottom: "10px",
                paddingBottom: "8px",
                borderBottom: "1px solid #f1eee7",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: "10.5px",
                    fontWeight: 700,
                    color: "#64748b",
                    letterSpacing: "0.6px",
                    textTransform: "uppercase",
                  }}
                >
                  Posisi & Riwayat Penanganan BA ({selected.handling.length} Tahap)
                </div>
              </div>
              {selected.handling.at(-1) && (
                <Badge tone={!isBAFinished(selected) ? "accent" : "success"}>
                  {!isBAFinished(selected) ? "📍 Saat ini: " : "✅ Selesai: "}
                  {selected.handling.at(-1)?.posisi}
                </Badge>
              )}
            </div>

            {selected.handling.length ? (
              <div style={{ display: "flex", flexDirection: "column" }}>
                {selected.handling.map((h, i) => {
                  const isLast = i === selected.handling.length - 1
                  const isRunning =
                    isLast &&
                    !h.selesai &&
                    !isRektorPosition(h.posisi) &&
                    selected.continuation === "Belum Diputuskan"
                  const durasi =
                    !isRunning && !h.selesai
                      ? isRektorPosition(h.posisi)
                        ? "Selesai otomatis di Rektor"
                        : "Selesai"
                      : calcCalendarDuration(h.mulai, h.selesai)
                  return (
                    <div
                      key={`${h.posisi}-${i}`}
                      style={{
                        position: "relative",
                        display: "grid",
                        gridTemplateColumns: "24px 1fr",
                        gap: "10px",
                        paddingBottom: isLast ? 0 : "10px",
                      }}
                    >
                      {!isLast && (
                        <span
                          style={{
                            position: "absolute",
                            left: "11px",
                            top: "24px",
                            bottom: 0,
                            width: "2px",
                            background: "#e5e2da",
                          }}
                        />
                      )}
                      <span
                        style={{
                          position: "relative",
                          zIndex: 1,
                          width: "24px",
                          height: "24px",
                          borderRadius: "50%",
                          display: "grid",
                          placeItems: "center",
                          fontSize: "10px",
                          fontWeight: 700,
                          background: isRunning ? "var(--primary)" : "#ecfdf5",
                          color: isRunning ? "#fff" : "#059669",
                          border: isRunning
                            ? "1.5px solid var(--primary)"
                            : "1.5px solid #a7f3d0",
                          boxShadow: isRunning
                            ? "0 0 0 3px rgba(143,38,53,.14)"
                            : undefined,
                        }}
                      >
                        {isRunning ? i + 1 : <Icon name="check" size={12} />}
                      </span>

                      <div
                        style={{
                          minWidth: 0,
                          border: isRunning
                            ? "1px solid var(--primary-border)"
                            : "1px solid #eceae4",
                          background: isRunning
                            ? "rgba(143,38,53, 0.025)"
                            : "#fcfbf9",
                          borderRadius: "9px",
                          padding: "8px 11px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "8px",
                            flexWrap: "wrap",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                              flexWrap: "wrap",
                            }}
                          >
                            <strong
                              style={{
                                fontSize: "11.5px",
                                fontWeight: 700,
                                color: "#1e293b",
                              }}
                            >
                              {h.posisi}
                            </strong>
                            {isRunning && <Badge tone="accent">Sedang Berjalan</Badge>}
                          </div>
                          <span
                            style={{
                              fontSize: "10px",
                              fontWeight: 600,
                              color: "var(--maroon-700, #8f2635)",
                              background: "rgba(143, 38, 53, 0.07)",
                              padding: "2px 7px",
                              borderRadius: "99px",
                              whiteSpace: "nowrap",
                            }}
                          >
                            ⏱ {durasi}
                          </span>
                        </div>

                        <div
                          style={{
                            fontSize: "10.5px",
                            color: "#64748b",
                            marginTop: "3px",
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            flexWrap: "wrap",
                          }}
                        >
                          <span>
                            {fmtCompact(h.mulai)} →{" "}
                            <strong style={{ color: isRunning ? "var(--primary)" : "#334155", fontWeight: 600 }}>
                              {h.selesai
                                ? fmtCompact(h.selesai)
                                : isRunning
                                  ? "Sekarang"
                                  : "Selesai otomatis"}
                            </strong>
                          </span>
                          {h.author && (
                            <>
                              <span>·</span>
                              <span>Oleh {h.author}</span>
                            </>
                          )}
                        </div>

                        {h.catatan && (
                          <div
                            style={{
                              fontSize: "11px",
                              color: "#334155",
                              marginTop: "4px",
                              paddingTop: "4px",
                              borderTop: "1px dashed #ebe7de",
                              lineHeight: 1.4,
                            }}
                          >
                            {h.catatan}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div style={{ fontSize: "11px", color: "var(--muted)" }}>
                Belum ada riwayat penanganan.
              </div>
            )}
          </div>

          <div className="detail-grid">
            <DetailSection title="Informasi Dokumen BA">
              <DataValue label="Nomor NDE">{selected.nde}</DataValue>
              <DataValue label="Nomor Resmi BA">
                {selected.nomor && selected.nomor !== "Belum diisi" ? (
                  <Badge tone="success">{selected.nomor}</Badge>
                ) : (
                  <span style={{ color: "var(--muted)", fontStyle: "italic" }}>
                    Draf — Belum Terbit
                  </span>
                )}
              </DataValue>
              {selected.tanggalNDE && (
                <DataValue label="Tanggal Surat NDE">
                  {shortDate(selected.tanggalNDE)}
                </DataValue>
              )}
              {selected.tanggalDisposisi && (
                <DataValue label="Tanggal Disposisi">
                  {shortDate(selected.tanggalDisposisi)}
                </DataValue>
              )}
              <DataValue label="Tanggal Eksekusi / Penanganan">
                {fmtCompact(selected.handling[0]?.mulai)}
              </DataValue>
              <DataValue label="Terbit Resmi">
                {selected.tanggalTerbit ? (
                  fmtCompact(selected.tanggalTerbit)
                ) : (
                  <span style={{ color: "var(--muted)" }}>
                    Menunggu penerbitan
                  </span>
                )}
              </DataValue>
              <DataValue label="Jenis Pekerjaan">
                {selected.jenis && selected.jenis !== "Belum diisi" ? (
                  <Badge tone={risCategoryTone(selected.jenis)}>
                    {selected.jenis}
                  </Badge>
                ) : (
                  <span
                    style={{
                      color: "#d97706",
                      fontStyle: "italic",
                      fontSize: "11px",
                    }}
                  >
                    Belum ditentukan (Menunggu PIC)
                  </span>
                )}
              </DataValue>
              <DataValue label="Jabatan Usulan">
                {selected.posisiUsulan &&
                  selected.posisiUsulan !== "Belum diisi" &&
                  selected.posisiUsulan !== "Belum ditentukan" ? (
                  selected.posisiUsulan
                ) : (
                  <span
                    style={{
                      color: "var(--muted)",
                      fontStyle: "italic",
                      fontSize: "11px",
                    }}
                  >
                    Belum diisi (Menunggu PIC)
                  </span>
                )}
              </DataValue>
              {selected.catatan && (
                <DataValue label="Catatan">{selected.catatan}</DataValue>
              )}
            </DetailSection>

            <DetailSection
              title={`Informasi Pegawai${
                docEmps(employees, selected).length > 1
                  ? ` (${docEmps(employees, selected).length} Orang)`
                  : ""
              }`}
            >
              {(() => {
                const emps = docEmps(employees, selected)
                if (emps.length === 1) {
                  return (
                    <>
                      <DataValue label="Nama Pegawai">{emps[0].nama}</DataValue>
                      <DataValue label="NIP">{emps[0].nip}</DataValue>
                      <DataValue label="Loker / Bagian">
                        {emps[0].loker}
                      </DataValue>
                      <DataValue label="Unit / Fakultas">
                        {emps[0].unit}
                      </DataValue>
                    </>
                  )
                }
                if (emps.length > 1) {
                  return (
                    <div
                      style={{
                        gridColumn: "1 / -1",
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px",
                        maxHeight: "200px",
                        overflowY: "auto",
                      }}
                    >
                      {emps.map((e, idx) => (
                        <div
                          key={e.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "8px",
                            padding: "7px 10px",
                            borderRadius: "8px",
                            background: "var(--warm)",
                            border: "1px solid var(--border)",
                            fontSize: "11px",
                          }}
                        >
                          <div>
                            <strong>
                              {idx + 1}. {e.nama}
                            </strong>
                            <span
                              style={{
                                display: "block",
                                fontSize: "10px",
                                color: "var(--muted)",
                              }}
                            >
                              NIP: {e.nip} · {e.loker} · {e.unit}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )
                }
                return null
              })()}
              {docEmps(employees, selected).length === 0 && (
                <div
                  style={{
                    gridColumn: "1 / -1",
                    padding: "12px 14px",
                    background: "rgba(217, 119, 6, 0.08)",
                    border: "1px dashed rgba(217, 119, 6, 0.35)",
                    borderRadius: "8px",
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                  }}
                >
                  <span style={{ fontSize: "18px" }}>⏳</span>
                  <div style={{ flex: 1 }}>
                    <strong style={{ fontSize: "12px", color: "#b45309" }}>
                      Data Pegawai Belum Dilengkapi
                    </strong>
                    <div
                      style={{
                        fontSize: "11px",
                        color: "var(--text-secondary)",
                        marginTop: "1px",
                      }}
                    >
                      Menunggu PIC Drafter (
                      <strong>{selected.picName || "Petugas"}</strong>) untuk
                      mengisi identitas pegawai & usulan jabatan.
                    </div>
                  </div>
                  <Button
                    variant="primary"
                    icon="edit"
                    onClick={() => openCompleteModal(selected)}
                  >
                    Lengkapi Sekarang
                  </Button>
                </div>
              )}
            </DetailSection>
          </div>

          <div className="detail-grid" style={{ marginBottom: 4 }}>
            <DetailSection title="Penugasan Drafter (PIC)">
              {selected.picName ? (
                <>
                  <DataValue label="Nama PIC / Drafter">
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 7 }}
                    >
                      <span
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: "50%",
                          background:
                            selected.picName === "Mba Aul"
                              ? "#2563eb"
                              : selected.picName === "Mas Wahyu"
                                ? "#059669"
                                : "#475569",
                          color: "#fff",
                          fontWeight: 700,
                          fontSize: 10,
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {selected.picName === "Mba Aul"
                          ? "AR"
                          : selected.picName === "Mas Wahyu"
                            ? "WP"
                            : "PIC"}
                      </span>
                      <strong style={{ fontSize: 11 }}>
                        {selected.picName}
                      </strong>
                    </div>
                  </DataValue>
                  <DataValue label="Jabatan Drafter">
                    {selected.picName === "Mba Aul"
                      ? "Admin Utama & Drafter 1"
                      : selected.picName === "Mas Wahyu"
                        ? "Staf Drafter 2"
                        : "Drafter"}
                  </DataValue>
                  {selected.picPhone && (
                    <DataValue label="No. WhatsApp">
                      {selected.picPhone}
                    </DataValue>
                  )}
                  {selected.assignedBy && (
                    <DataValue label="Ditugaskan Oleh">
                      {selected.assignedBy}
                    </DataValue>
                  )}
                  {(!isDrafter || isKaur) && (
                    <div
                      style={{
                        gridColumn: "1 / -1",
                        display: "flex",
                        gap: 8,
                        marginTop: 2,
                      }}
                    >
                      {!isDrafter && (
                        <a
                          href={buildWhatsAppReminderUrl({
                            phone: selected.picPhone || "081234567890",
                            picName: selected.picName || "Mba Aul",
                            nde: selected.nde,
                            employeeName: docEmpLabel(
                              employees,
                              selected,
                              "Pegawai",
                            ),
                            currentPosition: selected.handling.at(-1)?.posisi,
                            nomorBA: selected.nomor,
                          })}
                          target="_blank"
                          rel="noreferrer"
                          className="table-action-wa"
                          style={{ textDecoration: "none" }}
                        >
                          <Icon name="whatsapp" size={13} /> Chat WA Drafter
                        </a>
                      )}
                      {isKaur && (
                        <button
                          type="button"
                          className="table-action"
                          onClick={() => {
                            setAssignTarget(selected)
                            setFormPicName(
                              selected.picName || DEFAULT_PICS[0].name,
                            )
                            const matched = DEFAULT_PICS.find(
                              (p) => p.name === selected.picName,
                            )
                            setFormPicPhone(
                              selected.picPhone ||
                              matched?.phone ||
                              DEFAULT_PICS[0].phone,
                            )
                            setFormAutoOpenWA(true)
                            setModal("assign")
                          }}
                        >
                          <Icon name="edit" size={12} /> Ganti PIC
                        </button>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div
                  style={{
                    gridColumn: "1 / -1",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <Badge tone="danger">⚠️ Belum Ditugaskan ke Drafter</Badge>
                  {isKaur && (
                    <Button
                      variant="secondary"
                      icon="plus"
                      onClick={() => {
                        setAssignTarget(selected)
                        setFormPicName(DEFAULT_PICS[0].name)
                        setFormPicPhone(DEFAULT_PICS[0].phone)
                        setFormAutoOpenWA(true)
                        setModal("assign")
                      }}
                    >
                      Tugaskan PIC Sekarang
                    </Button>
                  )}
                </div>
              )}
            </DetailSection>

            <DetailSection title="Keputusan Kelanjutan">
              <DataValue label="Status">
                <Badge tone={statusTone(selected.continuation)}>
                  {selected.continuation}
                </Badge>
              </DataValue>
              <DataValue label="Waktu Keputusan">
                {selected.decisionAt
                  ? fmtCompact(selected.decisionAt)
                  : "Belum diputuskan"}
              </DataValue>
              {selected.decisionNote && (
                <DataValue label="Catatan Keputusan">
                  {selected.decisionNote}
                </DataValue>
              )}
              <DataValue label="RIS/SK Terkait">
                {selected.risId ?? "Belum terhubung ke RIS/SK"}
              </DataValue>
            </DetailSection>
          </div>
        </Modal>
      )}

      {/* ADD BA MODAL */}
      {modal === "add" && (
        <Modal
          title="Buat Draf Berita Acara (BA)"
          wide
          onClose={() => setModal(null)}
        >
          <form onSubmit={addBA}>
            {isKaur ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "10px",
                  padding: "12px 14px",
                  background: "rgba(143, 38, 53, 0.08)",
                  border: "1px solid rgba(143, 38, 53, 0.25)",
                  borderRadius: "8px",
                  fontSize: "13px",
                  color: "var(--foreground)",
                  marginBottom: "16px",
                }}
              >
                <Icon name="file" size={18} />
                <div>
                  <strong>Mode Input Cepat Kaur:</strong> Cukup masukkan{" "}
                  <strong>Nomor NDE</strong>, <strong>Tanggal Surat NDE</strong>
                  , lalu pilih <strong>PIC Drafter</strong> (Mba Aul / Mas Wahyu).
                  Data pegawai, jenis pekerjaan, dan usulan jabatan akan dilengkapi
                  langsung oleh PIC Drafter yang ditugaskan.
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: "10px",
                  padding: "12px 14px",
                  background: "rgba(59, 130, 246, 0.08)",
                  border: "1px solid rgba(59, 130, 246, 0.2)",
                  borderRadius: "8px",
                  fontSize: "13px",
                  color: "var(--foreground)",
                  marginBottom: "16px",
                }}
              >
                <Icon name="file" size={18} />
                <div>
                  <strong>Pencatatan Draf Berkas Masuk:</strong> Berkas BA
                  dicatat awal menggunakan <strong>Nomor NDE</strong> dan{" "}
                  <strong>Tanggal Surat NDE</strong>. Nomor resmi surat BA dan
                  tanggal surat selesai akan diinput saat penanganan BA selesai &
                  diterbitkan di menu Keputusan Kelanjutan.
                </div>
              </div>
            )}

            <div className="form-grid">
              <Field label="Nomor NDE (Nota Dinas Masuk)">
                <Input name="nde" required placeholder="Contoh: NDE/2026/001" />
              </Field>
              <Field
                label="Tanggal Surat NDE"
                hint="Tanggal tertera pada surat Nota Dinas (NDE)"
              >
                <Input
                  name="tanggalNDE"
                  type="date"
                  required
                />
              </Field>

              {!isKaur && (
                <>
                  <Field
                    label="Nama Pegawai (Bisa Pilih Banyak)"
                    hint="Cari NIP/nama, klik untuk memilih satu atau lebih pegawai"
                  >
                    <MultiSearchableSelect
                      values={formEmployeeIds}
                      onChange={setFormEmployeeIds}
                      options={employeeOptions}
                      placeholder="Ketik untuk mencari nama atau NIP pegawai..."
                      onQuickCreate={onQuickAddEmployee}
                    />
                  </Field>
                  <Field label="Jenis Pekerjaan">
                    <Select
                      name="jenis"
                      value={formJenis}
                      onChange={(e) => setFormJenis(e.target.value)}
                    >
                      <option value="JAD - Pengangkatan pertama">JAD - Pengangkatan pertama</option>
                      <option value="JAD - BKD">JAD - BKD</option>
                      <option value="JAD - Ajuan LK dan GB">JAD - Ajuan LK dan GB</option>
                      <option value="JAD - Serdos">JAD - Serdos</option>
                      <option value="JAD - OPEX dan CAPEX">JAD - OPEX dan CAPEX</option>
                      <option value="Karir - Pergerakan struktural (promosi)">Karir - Pergerakan struktural (promosi)</option>
                      <option value="Karir - Pergerakan struktural (demosi)">Karir - Pergerakan struktural (demosi)</option>
                      <option value="Karir - Pergerakan struktural (rotasi)">Karir - Pergerakan struktural (rotasi)</option>
                      <option value="Karir - Permohonan assessment">Karir - Permohonan assessment</option>
                      <option value="Karir - Pindah homebase">Karir - Pindah homebase</option>
                      <option value="Karir - Lintas karir">Karir - Lintas karir</option>
                      <option value="Karir - Penyesuaian SOTK">Karir - Penyesuaian SOTK</option>
                      <option value="Lainnya">Lainnya</option>
                    </Select>
                  </Field>
                  {formJenis === "Lainnya" && (
                    <Field label="Sebutkan Jenis Pekerjaan Lainnya">
                      <Input
                        name="customJenis"
                        placeholder="Contoh: Penugasan Khusus, Penyesuaian, dsb..."
                        value={formCustomJenis}
                        onChange={(e) => setFormCustomJenis(e.target.value)}
                        required
                      />
                    </Field>
                  )}
                  <Field
                    label="Jabatan Usulan"
                    hint="Ketik nama jabatan atau posisi yang diajukan di surat NDE"
                  >
                    <Input
                      name="posisiUsulan"
                      value={formProposedPosition}
                      onChange={(e) => setFormProposedPosition(e.target.value)}
                      placeholder="Contoh: Kepala Bagian Keuangan, Dekan, Dosen, Koordinator..."
                      required
                    />
                  </Field>
                  <Field label="Posisi/Pihak yang Menangani Awal">
                    <SearchableSelect
                      value={formHandlingPosition}
                      onChange={setFormHandlingPosition}
                      options={sotkOptions}
                      placeholder="Pilih posisi penanganan awal..."
                    />
                  </Field>
                  <Field
                    label="Tanggal Disposisi"
                    hint="Tanggal disposisi diterima oleh penanganan awal"
                  >
                    <Input
                      name="tanggalDisposisi"
                      type="date"
                      defaultValue={new Date().toISOString().slice(0, 10)}
                      required
                    />
                  </Field>
                  <Field
                    label="Tanggal Eksekusi / Penanganan"
                    hint="Tanggal rencana atau realisasi eksekusi/penanganan berkas"
                  >
                    <Input
                      name="mulai"
                      type="datetime-local"
                      step="1"
                      defaultValue={nowLocal()}
                      required
                    />
                  </Field>
                </>
              )}

              {/* KARTU PENUGASAN STAF (PIC DRAFTER) & WHATSAPP (KHUSUS KAUR) */}
              {isKaur && (
                <div
                  style={{
                    gridColumn: "1 / -1",
                    padding: "14px 16px",
                    background: "rgba(37, 211, 102, 0.06)",
                    border: "1px solid rgba(37, 211, 102, 0.3)",
                    borderRadius: "10px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "12px",
                    marginTop: "6px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <span style={{ color: "#16a34a" }}>
                      <Icon name="whatsapp" size={20} />
                    </span>
                    <div>
                      <strong
                        style={{ fontSize: "13.5px", color: "var(--foreground)" }}
                      >
                        Penugasan Staf & Notifikasi WhatsApp (PIC Drafter)
                      </strong>
                      <div
                        style={{
                          fontSize: "12px",
                          color: "var(--text-secondary)",
                        }}
                      >
                        Kaur dapat langsung mendisposisikan tugas draf BA ke
                        WhatsApp Mba Aul atau Mas Wahyu.
                      </div>
                    </div>
                  </div>

                  <div style={{ marginBottom: "8px" }}>
                    <label
                      style={{
                        display: "block",
                        fontSize: "12.5px",
                        fontWeight: 600,
                        marginBottom: "6px",
                      }}
                    >
                      Pilih Petugas PIC Drafter:
                    </label>
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "repeat(auto-fit, minmax(210px, 1fr))",
                        gap: "8px",
                      }}
                    >
                      {DEFAULT_PICS.map((pic) => {
                        const isSelected = formPicName === pic.name
                        return (
                          <div
                            key={pic.id}
                            onClick={() => {
                              setFormPicName(pic.name)
                              setFormPicPhone(pic.phone)
                            }}
                            style={{
                              padding: "10px 12px",
                              borderRadius: "8px",
                              border: isSelected
                                ? "2px solid #2563eb"
                                : "1px solid var(--border)",
                              background: isSelected
                                ? "rgba(37, 99, 235, 0.08)"
                                : "var(--surface)",
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: "10px",
                              transition: "all 0.15s ease",
                            }}
                          >
                            <div
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: "50%",
                                background:
                                  pic.id === "aul" ? "#2563eb" : "#059669",
                                color: "#fff",
                                fontWeight: 700,
                                fontSize: "12px",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                              }}
                            >
                              {pic.avatar}
                            </div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "6px",
                                }}
                              >
                                <strong style={{ fontSize: "13px" }}>
                                  {pic.name}
                                </strong>
                                {isSelected && (
                                  <span
                                    style={{
                                      color: "#2563eb",
                                      fontSize: "13px",
                                    }}
                                  >
                                    ✓
                                  </span>
                                )}
                              </div>
                              <div
                                style={{
                                  fontSize: "11px",
                                  color: "var(--muted)",
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {pic.roleLabel}
                              </div>
                              <div
                                style={{
                                  fontSize: "10.5px",
                                  color: "#16a34a",
                                }}
                              >
                                📱 {pic.phone}
                              </div>
                            </div>
                          </div>
                        )
                      })}

                      <div
                        onClick={() => {
                          setFormPicName("Lainnya")
                          setFormPicPhone("")
                        }}
                        style={{
                          padding: "10px 12px",
                          borderRadius: "8px",
                          border:
                            formPicName === "Lainnya"
                              ? "2px solid #2563eb"
                              : "1px dashed var(--border)",
                          background:
                            formPicName === "Lainnya"
                              ? "rgba(37, 99, 235, 0.08)"
                              : "transparent",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: "10px",
                        }}
                      >
                        <div
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: "50%",
                            background: "var(--surface-hover)",
                            border: "1px solid var(--border)",
                            color: "var(--foreground)",
                            fontWeight: 700,
                            fontSize: "13px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            flexShrink: 0,
                          }}
                        >
                          +
                        </div>
                        <div>
                          <strong style={{ fontSize: "13px" }}>
                            Staf Lainnya
                          </strong>
                          <div
                            style={{ fontSize: "11px", color: "var(--muted)" }}
                          >
                            Kustom Nama / WA
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {formPicName === "Lainnya" && (
                    <div className="form-grid" style={{ marginBottom: 0 }}>
                      <Field label="Nama Lengkap Petugas PIC">
                        <Input
                          placeholder="Contoh: Mas Budi / Staf Karir..."
                          value={formCustomPicName}
                          onChange={(e) => setFormCustomPicName(e.target.value)}
                          required
                        />
                      </Field>
                      <Field
                        label="Nomor WhatsApp PIC"
                        hint="Format nomor WA (contoh: 081234567890)"
                      >
                        <Input
                          value={formPicPhone}
                          onChange={(e) => setFormPicPhone(e.target.value)}
                          placeholder="08xxxxxxxxxx"
                          required
                        />
                      </Field>
                    </div>
                  )}

                  <label
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      fontSize: "12.5px",
                      cursor: "pointer",
                      color: "var(--foreground)",
                      marginTop: "4px",
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={formAutoOpenWA}
                      onChange={(e) => setFormAutoOpenWA(e.target.checked)}
                    />
                    <span>
                      Otomatis buka WhatsApp Web & siapkan draf pesan penugasan
                      saat disimpan
                    </span>
                  </label>
                </div>
              )}
            </div>

            <Field label="Catatan Dokumen Tambahan">
              <Textarea
                name="catatan"
                placeholder="Catatan mengenai berkas, disposisi, atau keterangan lain..."
              />
            </Field>
            <FormActions
              close={() => setModal(null)}
              submitLabel={
                isKaur
                  ? `Buat Draf BA & Tugaskan ke ${formPicName === "Lainnya"
                    ? formCustomPicName || "PIC"
                    : formPicName
                  }`
                  : "Simpan Draf Berita Acara"
              }
            />
          </form>
        </Modal>
      )}

      {/* POPUP SUKSES PENUGASAN WHATSAPP */}
      {newBAAssigned && (
        <Modal
          title="Penugasan Berhasil Disimpan"
          onClose={() => setNewBAAssigned(null)}
        >
          <div style={{ textAlign: "center", padding: "16px 8px" }}>
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: "50%",
                background: "rgba(37, 211, 102, 0.12)",
                color: "#16a34a",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 16px auto",
              }}
            >
              <Icon name="whatsapp" size={32} />
            </div>
            <h3 style={{ margin: "0 0 8px 0" }}>Draf BA Siap Dikerjakan</h3>
            <p
              style={{
                color: "var(--text-secondary)",
                fontSize: "13.5px",
                margin: "0 0 20px 0",
                lineHeight: "1.5",
              }}
            >
              Draf NDE <strong>{newBAAssigned.item.nde}</strong> telah berhasil
              dicatat dan ditugaskan kepada{" "}
              <strong style={{ color: "var(--foreground)" }}>
                {newBAAssigned.item.picName}
              </strong>
              {newBAAssigned.item.picPhone && (
                <span> ({newBAAssigned.item.picPhone})</span>
              )}
              .
            </p>

            <div
              style={{
                display: "flex",
                gap: "10px",
                justifyContent: "center",
                flexWrap: "wrap",
              }}
            >
              <Button
                type="button"
                variant="secondary"
                onClick={() => setNewBAAssigned(null)}
              >
                Selesai / Tutup
              </Button>
              <a
                href={newBAAssigned.waUrl}
                target="_blank"
                rel="noreferrer"
                className="btn btn-primary"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  background: "#25D366",
                  borderColor: "#25D366",
                  color: "#fff",
                  fontWeight: 600,
                  textDecoration: "none",
                  padding: "9px 18px",
                  borderRadius: "8px",
                }}
              >
                <Icon name="whatsapp" size={18} />
                Buka Chat WA ({newBAAssigned.item.picName})
              </a>
            </div>
          </div>
        </Modal>
      )}

      {/* UPDATE HANDLING MODAL */}
      {modal === "handling" && selected && (
        <Modal
          title="Perbarui Penanganan Berita Acara"
          onClose={closeHandlingModal}
        >
          <div
            style={{
              display: "flex",
              gap: "8px",
              marginBottom: "16px",
              borderBottom: "1px solid var(--border)",
              paddingBottom: "12px",
            }}
          >
            <Button
              type="button"
              variant={handlingAction === "advance" ? "primary" : "secondary"}
              onClick={() => setHandlingAction("advance")}
            >
              Selesaikan & Lanjutkan Posisi
            </Button>
            <Button
              type="button"
              variant={handlingAction === "correct" ? "primary" : "secondary"}
              onClick={() => {
                setHandlingAction("correct")
                const firstFinished = selected.handling.findIndex(
                  (h) => !!h.selesai,
                )
                if (firstFinished >= 0) setCorrectHandlingIdx(firstFinished)
              }}
            >
              Koreksi Waktu Selesai
            </Button>
          </div>

          <form onSubmit={updateHandling}>
            {handlingAction === "advance" ? (
              <>
                <QuickIntro
                  current={selected.handling.at(-1)?.posisi ?? "Belum diisi"}
                  next={formHandlingPosition}
                  type="posisi penanganan"
                />

                <Field
                  label={`Waktu Selesai Penanganan (${selected.handling.at(-1)?.posisi ?? "Posisi Saat Ini"
                    })`}
                  hint={`Waktu mulai posisi ini: ${fmt(
                    selected.handling.at(-1)?.mulai,
                  )}`}
                >
                  <Input
                    name="selesai"
                    type="datetime-local"
                    step="1"
                    defaultValue={nowLocal()}
                    required
                  />
                </Field>

                <Field label="Posisi/Pihak Baru yang Menangani Selanjutnya (Referensi SOTK)">
                  <SearchableSelect
                    value={formHandlingPosition}
                    onChange={setFormHandlingPosition}
                    options={sotkOptions}
                    placeholder="Pilih posisi baru dari referensi SOTK..."
                  />
                </Field>

                <Field label="Catatan Penanganan (Opsional)">
                  <Textarea
                    name="catatan"
                    placeholder="Contoh: Pembahasan berkas selesai, menunggu disposisi dan tanda tangan pejabat berikutnya..."
                  />
                </Field>

                <FormActions
                  close={closeHandlingModal}
                  submitLabel="Selesaikan & Lanjutkan"
                />
              </>
            ) : (
              <>
                {selected.handling.filter((h) => !!h.selesai).length === 0 ? (
                  <div
                    style={{
                      padding: "20px 0",
                      textAlign: "center",
                      color: "var(--muted)",
                    }}
                  >
                    Belum ada posisi penanganan yang telah memiliki waktu
                    selesai untuk dikoreksi.
                  </div>
                ) : (
                  <>
                    <div
                      style={{
                        padding: "10px 14px",
                        background: "#fffbeb",
                        border: "1px solid #fde68a",
                        borderRadius: "8px",
                        fontSize: "12px",
                        color: "#92400e",
                        marginBottom: "16px",
                      }}
                    >
                      ⚠️ <strong>Audit Dampak:</strong> Koreksi waktu selesai
                      akan otomatis menyesuaikan waktu mulai posisi berikutnya
                      agar urutan tahapan tetap konsisten tanpa jeda. Perubahan
                      akan dicatat dalam riwayat audit.
                    </div>

                    <Field label="Pilih Posisi Penanganan yang Ingin Dikoreksi Waktunya">
                      <Select
                        value={correctHandlingIdx}
                        onChange={(e) =>
                          setCorrectHandlingIdx(Number(e.target.value))
                        }
                      >
                        {selected.handling.map((h, idx) =>
                          h.selesai ? (
                            <option key={idx} value={idx}>
                              {idx + 1}. {h.posisi} (Selesai: {fmt(h.selesai)})
                            </option>
                          ) : null,
                        )}
                      </Select>
                    </Field>

                    <div
                      style={{
                        background: "var(--surface)",
                        border: "1px solid var(--border)",
                        borderRadius: "8px",
                        padding: "12px",
                        marginBottom: "16px",
                        fontSize: "13px",
                      }}
                    >
                      <div>
                        <strong>Mulai:</strong>{" "}
                        {fmt(selected.handling[correctHandlingIdx]?.mulai)}
                      </div>
                      <div>
                        <strong>Selesai tercatat saat ini:</strong>{" "}
                        {fmt(selected.handling[correctHandlingIdx]?.selesai)}
                      </div>
                      <div>
                        <strong>Durasi kalender saat ini:</strong>{" "}
                        {calcCalendarDuration(
                          selected.handling[correctHandlingIdx]?.mulai,
                          selected.handling[correctHandlingIdx]?.selesai,
                        )}
                      </div>
                    </div>

                    <Field label="Tanggal & Waktu Selesai Baru">
                      <Input
                        name="newSelesai"
                        type="datetime-local"
                        step="1"
                        defaultValue={toDatetimeLocal(
                          selected.handling[correctHandlingIdx]?.selesai,
                        )}
                        required
                      />
                    </Field>

                    <Field label="Alasan Koreksi Waktu (Wajib untuk Audit Trail)">
                      <Textarea
                        name="reason"
                        required
                        placeholder="Contoh: Ralat pengetikan jam penyelesaian berkas berdasarkan bukti paraf fisik..."
                      />
                    </Field>

                    <FormActions
                      close={closeHandlingModal}
                      submitLabel="Simpan Koreksi & Audit"
                    />
                  </>
                )}
              </>
            )}
          </form>
        </Modal>
      )}

      {/* DECISION MODAL */}
      {modal === "decision" && selected && (
        <Modal
          title="Keputusan Kelanjutan & Penyelesaian BA"
          wide
          onClose={() => setModal(null)}
        >
          <div
            style={{
              padding: "12px 14px",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "8px",
              marginBottom: "16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "8px",
            }}
          >
            <div>
              <strong style={{ fontSize: "14px" }}>
                {selected.nomor && selected.nomor !== "Belum diisi"
                  ? selected.nomor
                  : `Draf NDE: ${selected.nde}`}
              </strong>
              <div style={{ fontSize: "12px", color: "var(--text-secondary)" }}>
                Pegawai:{" "}
                <strong>{docEmpLabel(employees, selected, "Pegawai")}</strong> · Jenis:{" "}
                <strong>{selected.jenis}</strong>
              </div>
            </div>
            <Badge tone={statusTone(selected.continuation)}>
              Status Saat Ini: {selected.continuation}
            </Badge>
          </div>

          <form onSubmit={decide}>
            <Field
              label="Keputusan Kelanjutan Berita Acara"
              hint="Pilih apakah penanganan BA selesai dan lanjut ke penerbitan RIS/SK atau dihentikan."
            >
              <Select
                name="decision"
                value={decisionChoice}
                onChange={(e) =>
                  setDecisionChoice(e.target.value as BAContinuation)
                }
              >
                <option value="Belum Diputuskan">
                  Belum Diputuskan (Masih Pembahasan / Draf Berjalan)
                </option>
                <option value="Dilanjutkan ke RIS/SK">
                  Dilanjutkan ke RIS/SK (BA Selesai & Diterbitkan)
                </option>
                <option value="Tidak Dilanjutkan ke RIS/SK">
                  Tidak Dilanjutkan ke RIS/SK (BA Selesai & Diarsipkan)
                </option>
              </Select>
            </Field>

            {/* FORM NOMOR & TANGGAL SURAT SELESAI MUNCUL JIKA SELESAI */}
            {decisionChoice !== "Belum Diputuskan" && (
              <div
                style={{
                  padding: "16px",
                  background:
                    decisionChoice === "Dilanjutkan ke RIS/SK"
                      ? "rgba(16, 185, 129, 0.08)"
                      : "rgba(239, 68, 68, 0.08)",
                  border: `1px solid ${decisionChoice === "Dilanjutkan ke RIS/SK"
                    ? "rgba(16, 185, 129, 0.3)"
                    : "rgba(239, 68, 68, 0.3)"
                    }`,
                  borderRadius: "10px",
                  margin: "16px 0",
                  display: "flex",
                  flexDirection: "column",
                  gap: "14px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <Badge
                    tone={
                      decisionChoice === "Dilanjutkan ke RIS/SK"
                        ? "success"
                        : "danger"
                    }
                  >
                    {decisionChoice === "Dilanjutkan ke RIS/SK"
                      ? "✓ BA Rampung & Lanjut RIS/SK"
                      : "✕ BA Rampung & Tidak Dilanjutkan"}
                  </Badge>
                  <small style={{ color: "var(--foreground)" }}>
                    {decisionChoice === "Dilanjutkan ke RIS/SK"
                      ? "Masukkan nomor surat resmi BA dan tanggal selesai penandatanganan untuk dihubungkan ke pengajuan RIS/SK."
                      : "Masukkan nomor surat BA dan tanggal penyelesaian berkas arsip."}
                  </small>
                </div>

                <div className="form-grid">
                  <Field
                    label="Nomor Resmi Surat Berita Acara (BA)"
                    hint={
                      decisionChoice === "Dilanjutkan ke RIS/SK"
                        ? "Wajib diisi sebagai nomor sah surat BA"
                        : "Nomor registrasi/arsip BA resmi"
                    }
                  >
                    <Input
                      name="nomorBA"
                      value={decisionNomorBA}
                      onChange={(e) => setDecisionNomorBA(e.target.value)}
                      placeholder="Contoh: BA/2026/014 atau 015/BA-HC/X/2026"
                      required={decisionChoice === "Dilanjutkan ke RIS/SK"}
                    />
                  </Field>

                  <Field
                    label="Tanggal Surat BA Selesai / Terbit"
                    hint="Tanggal penandatanganan/pengesahan surat BA"
                  >
                    <Input
                      name="tanggalTerbit"
                      type="date"
                      value={decisionTanggalTerbit}
                      onChange={(e) => setDecisionTanggalTerbit(e.target.value)}
                      required
                    />
                  </Field>
                </div>
              </div>
            )}

            <Field label="Tanggal dan Waktu Keputusan">
              <Input
                name="at"
                type="datetime-local"
                step="1"
                defaultValue={nowLocal()}
                required
              />
            </Field>

            <Field label="Catatan Kelanjutan / Dasar Pertimbangan">
              <Textarea
                name="note"
                required
                placeholder="Tuliskan arahan pimpinan, dasar pertimbangan, atau catatan kelanjutan..."
              />
            </Field>

            <FormActions
              close={() => setModal(null)}
              submitLabel={
                decisionChoice === "Dilanjutkan ke RIS/SK"
                  ? "Simpan & Terbitkan BA ke RIS/SK"
                  : decisionChoice === "Tidak Dilanjutkan ke RIS/SK"
                    ? "Selesaikan & Arsipkan BA"
                    : "Simpan Keputusan"
              }
            />
          </form>
        </Modal>
      )}

      {/* MODAL PENUGASAN PIC DRAFTER */}
      {modal === "assign" && assignTarget && isKaur && (
        <Modal
          title={`Disposisi & Penugasan PIC Drafter · NDE ${assignTarget.nde}`}
          wide
          onClose={() => {
            setAssignTarget(null)
            setModal(null)
          }}
        >
          {/* Card Ringkasan Berkas */}
          <div
            style={{
              padding: "14px 16px",
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: "10px",
              marginBottom: "16px",
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
              gap: "12px",
            }}
          >
            <div>
              <div
                style={{
                  fontSize: "11px",
                  color: "var(--muted)",
                  textTransform: "uppercase",
                  fontWeight: 600,
                }}
              >
                Nomor NDE
              </div>
              <div
                style={{
                  fontSize: "14px",
                  fontWeight: 700,
                  color: "var(--foreground)",
                }}
              >
                {assignTarget.nde}
              </div>
              <div style={{ fontSize: "12px", color: "var(--muted)" }}>
                Jenis: <Badge tone="neutral">{assignTarget.jenis}</Badge>
              </div>
            </div>
            <div>
              <div
                style={{
                  fontSize: "11px",
                  color: "var(--muted)",
                  textTransform: "uppercase",
                  fontWeight: 600,
                }}
              >
                Pegawai Bersangkutan
              </div>
              <div
                style={{
                  fontSize: "13.5px",
                  fontWeight: 600,
                  color: "var(--foreground)",
                }}
              >
                {docEmpLabel(employees, assignTarget, "Pegawai")}
              </div>
              <div style={{ fontSize: "11.5px", color: "var(--muted)" }}>
                {(() => {
                  const emps = docEmps(employees, assignTarget)
                  if (emps.length === 1) {
                    return `NIP: ${emps[0].nip} · ${emps[0].loker}`
                  }
                  if (emps.length > 1) {
                    return `${emps.length} pegawai tercantum pada NDE ini`
                  }
                  return "Menunggu dilengkapi oleh PIC Drafter"
                })()}
              </div>
            </div>
            <div>
              <div
                style={{
                  fontSize: "11px",
                  color: "var(--muted)",
                  textTransform: "uppercase",
                  fontWeight: 600,
                }}
              >
                Jabatan Usulan
              </div>
              <div
                style={{
                  fontSize: "12.5px",
                  fontWeight: 600,
                  color: "var(--foreground)",
                }}
              >
                {assignTarget.posisiUsulan}
              </div>
              <div
                style={{
                  fontSize: "11.5px",
                  color: assignTarget.picName ? "#16a34a" : "#d97706",
                }}
              >
                {assignTarget.picName
                  ? `Saat ini: ${assignTarget.picName}`
                  : "⚠️ Belum ada drafter"}
              </div>
            </div>
          </div>

          <form onSubmit={assignPIC}>
            <div style={{ marginBottom: "16px" }}>
              <label
                style={{
                  display: "block",
                  fontSize: "13px",
                  fontWeight: 600,
                  marginBottom: "8px",
                }}
              >
                Pilih Petugas PIC Drafter:
              </label>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
                  gap: "10px",
                }}
              >
                {DEFAULT_PICS.map((pic) => {
                  const isSelected = formPicName === pic.name
                  return (
                    <div
                      key={pic.id}
                      onClick={() => {
                        setFormPicName(pic.name)
                        setFormPicPhone(pic.phone)
                      }}
                      style={{
                        padding: "12px 14px",
                        borderRadius: "10px",
                        border: isSelected
                          ? "2px solid #2563eb"
                          : "1px solid var(--border)",
                        background: isSelected
                          ? "rgba(37, 99, 235, 0.06)"
                          : "var(--surface)",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        transition: "all 0.15s ease",
                      }}
                    >
                      <div
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: "50%",
                          background: pic.id === "aul" ? "#2563eb" : "#059669",
                          color: "#fff",
                          fontWeight: 700,
                          fontSize: "14px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        {pic.avatar}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                          }}
                        >
                          <strong style={{ fontSize: "13.5px" }}>
                            {pic.name}
                          </strong>
                          {isSelected && (
                            <span
                              style={{ color: "#2563eb", fontSize: "14px" }}
                            >
                              ✓
                            </span>
                          )}
                        </div>
                        <div
                          style={{
                            fontSize: "11.5px",
                            color: "var(--muted)",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {pic.roleLabel}
                        </div>
                        <div
                          style={{
                            fontSize: "11px",
                            color: "#16a34a",
                            marginTop: "2px",
                          }}
                        >
                          📱 {pic.phone}
                        </div>
                      </div>
                    </div>
                  )
                })}

                <div
                  onClick={() => {
                    setFormPicName("Lainnya")
                    setFormPicPhone("")
                  }}
                  style={{
                    padding: "12px 14px",
                    borderRadius: "10px",
                    border:
                      formPicName === "Lainnya"
                        ? "2px solid #2563eb"
                        : "1px dashed var(--border)",
                    background:
                      formPicName === "Lainnya"
                        ? "rgba(37, 99, 235, 0.06)"
                        : "transparent",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                  }}
                >
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: "50%",
                      background: "var(--surface-hover)",
                      border: "1px solid var(--border)",
                      color: "var(--foreground)",
                      fontWeight: 700,
                      fontSize: "14px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    +
                  </div>
                  <div>
                    <strong style={{ fontSize: "13.5px" }}>Staf Lainnya</strong>
                    <div style={{ fontSize: "11.5px", color: "var(--muted)" }}>
                      Kustom nama & no. WhatsApp
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {formPicName === "Lainnya" && (
              <div className="form-grid" style={{ marginBottom: "14px" }}>
                <Field label="Nama Lengkap Petugas PIC">
                  <Input
                    placeholder="Contoh: Mas Budi / Staf Karir..."
                    value={formCustomPicName}
                    onChange={(e) => setFormCustomPicName(e.target.value)}
                    required
                  />
                </Field>
                <Field label="Nomor WhatsApp Petugas">
                  <Input
                    placeholder="Contoh: 081234567890"
                    value={formPicPhone}
                    onChange={(e) => setFormPicPhone(e.target.value)}
                    required
                  />
                </Field>
              </div>
            )}

            <Field label="Catatan / Instruksi Disposisi Penugasan">
              <Textarea
                name="catatanDisposisi"
                placeholder="Tuliskan arahan pengerjaan (misal: mohon dikoordinasikan dengan Dekanat dan cek kelengkapan dokumen pengusulan)..."
              />
            </Field>

            {/* Live WhatsApp Preview Bubble */}
            <div
              style={{
                marginTop: "16px",
                padding: "14px 16px",
                background: "rgba(37, 211, 102, 0.06)",
                border: "1px solid rgba(37, 211, 102, 0.3)",
                borderRadius: "10px",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  marginBottom: "8px",
                  color: "#16a34a",
                  fontWeight: 600,
                  fontSize: "13px",
                }}
              >
                <Icon name="whatsapp" size={17} />
                <span>Pratinjau Draf Pesan WhatsApp Otomatis</span>
              </div>
              <pre
                style={{
                  margin: 0,
                  padding: "10px 12px",
                  background: "var(--surface)",
                  border: "1px solid var(--border)",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "var(--foreground)",
                  whiteSpace: "pre-wrap",
                  fontFamily: "inherit",
                  lineHeight: "1.5",
                }}
              >
                {buildWhatsAppTaskMessage({
                  picName:
                    formPicName === "Lainnya"
                      ? formCustomPicName || "Staf"
                      : formPicName,
                  nde: assignTarget.nde,
                  employeeName: docEmpLabel(employees, assignTarget, "Pegawai"),
                nip:
                  docEmps(employees, assignTarget).length === 1
                    ? docEmps(employees, assignTarget)[0].nip
                    : undefined,
                  proposedPosition: assignTarget.posisiUsulan,
                  jenis: assignTarget.jenis,
                  catatan: "Catatan instruksi disposisi yang diisi di atas",
                  assignedBy: user?.fullName || "Kaur Pengembangan Karir",
                })}
              </pre>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "12.5px",
                  cursor: "pointer",
                  color: "var(--foreground)",
                  marginTop: "10px",
                }}
              >
                <input
                  type="checkbox"
                  checked={formAutoOpenWA}
                  onChange={(e) => setFormAutoOpenWA(e.target.checked)}
                />
                <span>
                  Otomatis buka WhatsApp Web & kirim draf tugas ke{" "}
                  <strong>{formPicPhone || "(Nomor belum diisi)"}</strong> saat
                  disimpan
                </span>
              </label>
            </div>

            <FormActions
              close={() => {
                setAssignTarget(null)
                setModal(null)
              }}
              submitLabel={`Disposisikan ke ${formPicName === "Lainnya"
                ? formCustomPicName || "Petugas"
                : formPicName
                }`}
            />
          </form>
        </Modal>
      )}

      {/* LENGKAPI DATA DRAF BA MODAL (UNTUK PIC DRAFTER & ADMIN) */}
      {modal === "complete" && completeTarget && (
        <Modal
          title={`Lengkapi Data Berita Acara · NDE: ${completeTarget.nde}`}
          wide
          onClose={() => {
            setCompleteTarget(null)
            setModal(null)
          }}
        >
          <form onSubmit={saveCompletedBA}>
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "10px",
                padding: "12px 14px",
                background: "rgba(59, 130, 246, 0.08)",
                border: "1px solid rgba(59, 130, 246, 0.2)",
                borderRadius: "8px",
                fontSize: "13px",
                color: "var(--foreground)",
                marginBottom: "16px",
              }}
            >
              <Icon name="file" size={18} />
              <div>
                <strong>Lengkapi Data Draf Berita Acara:</strong> NDE{" "}
                <strong>{completeTarget.nde}</strong> ditugaskan kepada{" "}
                <strong>{completeTarget.picName || "PIC Drafter"}</strong>.
                Silakan lengkapi identitas pegawai, jenis pekerjaan, usulan jabatan, dan rincian penanganan berikut.
              </div>
            </div>

            <div className="form-grid">
              <Field label="Nomor NDE (Nota Dinas Masuk)">
                <Input value={completeTarget.nde} disabled />
              </Field>
              <Field label="Tanggal Surat NDE">
                <Input
                  value={
                    completeTarget.tanggalNDE
                      ? shortDate(completeTarget.tanggalNDE)
                      : "Belum diisi"
                  }
                  disabled
                />
              </Field>
              <Field label="Petugas PIC Drafter">
                <Input
                  value={`${completeTarget.picName || "Belum ditugaskan"} ${completeTarget.picPhone ? `(${completeTarget.picPhone})` : ""
                    }`}
                  disabled
                />
              </Field>

              <Field
                label="Nama Pegawai (Bisa Pilih Lebih dari 1)"
                hint="Wajib dipilih minimal 1 pegawai. Bisa pilih banyak pegawai sekaligus."
              >
                <MultiSearchableSelect
                  values={editEmployeeIds}
                  onChange={setEditEmployeeIds}
                  options={employeeOptions}
                  placeholder="Ketik untuk mencari nama atau NIP pegawai..."
                  onQuickCreate={onQuickAddEmployee}
                />
              </Field>

              <Field
                label="Jenis Pekerjaan"
                hint="Pilih jenis pekerjaan atau pergerakan karir"
              >
                <Select
                  name="editJenis"
                  value={editJenis}
                  onChange={(e) => setEditJenis(e.target.value)}
                >
                  <option value="JAD - Pengangkatan pertama">JAD - Pengangkatan pertama</option>
                  <option value="JAD - BKD">JAD - BKD</option>
                  <option value="JAD - Ajuan LK dan GB">JAD - Ajuan LK dan GB</option>
                  <option value="JAD - Serdos">JAD - Serdos</option>
                  <option value="JAD - OPEX dan CAPEX">JAD - OPEX dan CAPEX</option>
                  <option value="Karir - Pergerakan struktural (promosi)">Karir - Pergerakan struktural (promosi)</option>
                  <option value="Karir - Pergerakan struktural (demosi)">Karir - Pergerakan struktural (demosi)</option>
                  <option value="Karir - Pergerakan struktural (rotasi)">Karir - Pergerakan struktural (rotasi)</option>
                  <option value="Karir - Permohonan assessment">Karir - Permohonan assessment</option>
                  <option value="Karir - Pindah homebase">Karir - Pindah homebase</option>
                  <option value="Karir - Lintas karir">Karir - Lintas karir</option>
                  <option value="Karir - Penyesuaian SOTK">Karir - Penyesuaian SOTK</option>
                  <option value="Lainnya">Lainnya</option>
                </Select>
              </Field>

              {editJenis === "Lainnya" && (
                <Field label="Sebutkan Jenis Pekerjaan Lainnya">
                  <Input
                    name="editCustomJenis"
                    placeholder="Contoh: Penugasan Khusus, Penyesuaian, dsb..."
                    value={editCustomJenis}
                    onChange={(e) => setEditCustomJenis(e.target.value)}
                    required
                  />
                </Field>
              )}

              <Field
                label="Jabatan Usulan"
                hint="Ketik nama jabatan atau posisi yang diajukan di surat NDE"
              >
                <Input
                  name="editProposedPosition"
                  value={editProposedPosition}
                  onChange={(e) => setEditProposedPosition(e.target.value)}
                  placeholder="Contoh: Kepala Bagian Keuangan, Dekan, Dosen, Koordinator..."
                  required
                />
              </Field>

              <Field
                label="Posisi/Pihak yang Menangani Awal"
                hint="Posisi atau pihak yang menangani draf ini"
              >
                <SearchableSelect
                  value={editHandlingPosition}
                  onChange={setEditHandlingPosition}
                  options={sotkOptions}
                  placeholder="Pilih posisi penanganan..."
                />
              </Field>

              <Field
                label="Tanggal Eksekusi / Penanganan"
                hint="Waktu dimulainya drafting atau eksekusi berkas oleh PIC"
              >
                <Input
                  name="editTanggalEksekusi"
                  type="datetime-local"
                  step="1"
                  value={editTanggalEksekusi}
                  onChange={(e) => setEditTanggalEksekusi(e.target.value)}
                  required
                />
              </Field>
            </div>

            <Field
              label="Catatan Penanganan / Keterangan Tambahan"
              hint="Catatan mengenai berkas atau arahan penanganan"
            >
              <Textarea
                name="editCatatan"
                value={editCatatan}
                onChange={(e) => setEditCatatan(e.target.value)}
                placeholder="Catatan penanganan berkas draf BA..."
              />
            </Field>

            <FormActions
              close={() => {
                setCompleteTarget(null)
                setModal(null)
              }}
              submitLabel="Simpan & Lengkapi Data BA"
            />
          </form>
        </Modal>
      )}
    </>
  )
}

// ============================================================================
// MODUL RIS/SK
// ============================================================================

function RISPage({
  records,
  setRecords,
  employees,
  ba,
  isAdmin,
  initialFilter,
  log,
  notify,
  onQuickAddEmployee,
  onCloseDetail,
}: {
  records: RIS[]
  setRecords: (r: RIS[]) => void
  employees: Employee[]
  ba: BA[]
  isAdmin: boolean
  initialFilter: string
  log: (action: string, target: string, description: string) => void
  notify: (msg: string, type?: "success" | "error" | "info") => void
  onQuickAddEmployee?: (input: {
    nama: string
    nip: string
    loker: string
    unit: string
  }) => string | null
  onCloseDetail?: () => void
}) {
  const stageFilter = initialFilter.startsWith("stage:")
    ? initialFilter.split(":")
    : null
  const workflowFilter = initialFilter.startsWith("workflow:")
    ? initialFilter.split(":")[1]
    : (stageFilter?.[1] ?? "")

  const [search, setSearch] = useState("")
  const [categoryFilter, setCategoryFilter] = useState(
    workflowFilter === "A"
      ? ""
      : workflowFilter === "B"
        ? "Perpindahan Homebase"
        : "",
  )
  const [stageFilterName, setStageFilterName] = useState(
    stageFilter ? stageFilter.slice(2).join(":") : "",
  )
  const [selected, setSelected] = useState<RIS | null>(
    records.find((r) => r.id === initialFilter) ?? null,
  )
  const [modal, setModal] = useState<"add" | "stage" | null>(null)
  const [returnToDetail, setReturnToDetail] = useState(false)
  const [stageAction, setStageAction] =
    useState<"advance" | "correct" | "revision">("advance")

  const closeStageModal = () => {
    setModal(null)
    if (!returnToDetail) {
      setSelected(null)
    }
    setReturnToDetail(false)
  }
  const [correctStageIdx, setCorrectStageIdx] = useState(0)
  const [revisionTargetIdx, setRevisionTargetIdx] = useState(0)

  const [formEmployeeIds, setFormEmployeeIds] = useState<string[]>(
    employees[0]?.id ? [employees[0].id] : [],
  )
  const [formLinkedBAId, setFormLinkedBAId] = useState("")
  const [formCategory, setFormCategory] = useState("Pengangkatan")
  const [formCustomCategory, setFormCustomCategory] = useState("")

  useEffect(() => {
    if (initialFilter?.startsWith("category:")) {
      setCategoryFilter(initialFilter.replace("category:", ""))
    }
  }, [initialFilter])

  // Auto-fill category & employee if linked BA is selected
  useEffect(() => {
    if (formLinkedBAId) {
      const linked = ba.find((b) => b.id === formLinkedBAId)
      if (linked) {
        const linkedIds = docEmpIds(linked)
        if (linkedIds.length) setFormEmployeeIds(linkedIds)
        if (linked.jenis) {
          if (
            [
              "Promosi",
              "Demosi",
              "Rotasi",
              "Pengangkatan",
              "Pemberhentian",
              "Pemberhentian & Pengangkatan",
              "Lintas Karir",
              "Pindah Homebase",
            ].includes(linked.jenis)
          ) {
            setFormCategory(linked.jenis)
            setFormCustomCategory("")
          } else {
            setFormCategory("Lainnya")
            setFormCustomCategory(linked.jenis)
          }
        }
      }
    }
  }, [formLinkedBAId, ba])

  const filtered = records.filter((r) => {
    const matchesSearch =
      `${r.nomor} ${r.nde} ${docEmpSearchText(employees, r)}`
        .toLowerCase()
        .includes(search.toLowerCase())
    const cat = getRISCategory(r)
    const matchesCategory =
      !categoryFilter ||
      cat === categoryFilter ||
      (categoryFilter === "Lainnya" &&
        ![
          "Promosi",
          "Demosi",
          "Rotasi",
          "Pengangkatan",
          "Pemberhentian",
          "Pemberhentian & Pengangkatan",
          "Lintas Karir",
          "Pindah Homebase",
        ].includes(cat))
    const matchesStage =
      !stageFilterName || currentStage(r).nama === stageFilterName
    return matchesSearch && matchesCategory && matchesStage
  })

  const employeeOptions = employees.map((e) => ({
    value: e.id,
    label: e.nama,
    sublabel: `${e.nip} · ${e.loker}`,
  }))

  const baOptions = [
    { value: "", label: "Tidak terhubung ke BA (Mandiri)" },
    ...ba.map((b) => ({
      value: b.id,
      label: `${b.nomor} (${b.nde})`,
      sublabel: `${docEmpLabel(employees, b, "Belum diisi")} · Status: ${b.continuation}`,
    })),
  ]

  const add = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const selectedCategory = formCategory
    const customCategory = formCustomCategory.trim()
    const category = (
      selectedCategory === "Lainnya" && customCategory
        ? customCategory
        : selectedCategory
    ) as RISCategory
    const isHomebase = category.toLowerCase().includes("homebase")
    const w: "A" | "B" = isHomebase ? "B" : "A"
    const now = new Date().toISOString()
    const draftMulaiInput = String(f.get("draftMulai")) || now
    const draftCatatan = String(
      f.get("draftCatatan") ||
      `Naskah dokumen ${category} mulai disiapkan oleh Pembuat Naskah / Drafter.`,
    ).trim()

    const templateStages = w === "A" ? WORKFLOW_A : WORKFLOW_B
    const stages: Stage[] = templateStages.map((s, idx) =>
      idx === 0
        ? {
          ...s,
          mulai: draftMulaiInput,
          selesai: undefined,
          catatan: draftCatatan,
          author: "Administrator",
          recorded: now,
        }
        : {
          ...s,
          mulai: undefined,
          selesai: undefined,
          persetujuan: undefined,
          catatan: undefined,
          author: undefined,
          recorded: undefined,
        },
    )

    const keputusan = isHomebase
      ? `${category} (Keputusan Wakil Rektor 2)`
      : `${category} (Keputusan Rektor)`

    const item: RIS = {
      id: crypto.randomUUID(),
      nomor: String(f.get("nomor")),
      nde: String(f.get("nde")),
      baId: formLinkedBAId || undefined,
      employeeId: formEmployeeIds[0] || "",
      employeeIds: formEmployeeIds,
      workflow: w,
      category,
      keputusan,
      stages,
      updated: now,
    }

    const next = [item, ...records]
    setRecords(next)
    syncRIS(next, item)
    log(
      "Menambah RIS/SK",
      item.nomor,
      `Membuat dokumen RIS/SK ${category} (${w === "A" ? "Keputusan Rektor · 10 Tahap" : "Keputusan WR 2 · 9 Tahap"
      }). Waktu mulai Drafter: ${fmt(draftMulaiInput)}.`,
    )
    notify(`Dokumen RIS/SK ${category} berhasil ditambahkan.`, "success")
    setModal(null)
  }

  const updateStage = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!selected) return
    const f = new FormData(e.currentTarget)
    const now = new Date().toISOString()

    if (stageAction === "advance") {
      const activeIdx = selected.stages.findIndex((s) => s.mulai && !s.selesai)
      if (activeIdx === -1) {
        notify(
          "Tidak ada tahapan yang sedang berjalan pada dokumen ini.",
          "info",
        )
        return
      }

      const activeStage = selected.stages[activeIdx]
      const selesaiInput = String(f.get("selesai"))
      if (!selesaiInput) {
        notify("Waktu selesai tahapan saat ini wajib diisi.", "error")
        return
      }

      const mulaiMs = new Date(activeStage.mulai!).getTime()
      const selesaiMs = new Date(selesaiInput).getTime()
      if (selesaiMs < mulaiMs) {
        notify(
          "Waktu selesai tidak boleh lebih awal dari waktu mulai tahap saat ini.",
          "error",
        )
        return
      }

      const approvalInput = String(f.get("approval") || "").trim() || undefined
      const noteInput = String(f.get("note") || "").trim()
      const durasi = calcCalendarDuration(activeStage.mulai, selesaiInput)
      const isFinal = activeIdx === selected.stages.length - 1

      const updatedStages: Stage[] = selected.stages.map((s, i) => {
        if (i === activeIdx) {
          return {
            ...s,
            selesai: selesaiInput,
            persetujuan: approvalInput || s.persetujuan,
            catatan:
              noteInput ||
              s.catatan ||
              `Diselesaikan pada ${fmt(selesaiInput)}.`,
            author: "Administrator",
            recorded: now,
          }
        }
        if (i === activeIdx + 1) {
          // RULE 3 & 4: Waktu selesai tahap sebelumnya otomatis menjadi waktu mulai tahap berikutnya!
          // Admin tidak perlu mengisi waktu mulai tahap berikutnya secara manual!
          return {
            ...s,
            mulai: selesaiInput,
            selesai: undefined,
            persetujuan: undefined,
            catatan: s.catatan || `Menunggu penanganan oleh ${s.pihak}.`,
            author: "Administrator",
            recorded: now,
          }
        }
        return s
      })

      const updatedItem: RIS = {
        ...selected,
        stages: updatedStages,
        updated: now,
      }

      const next = records.map((r) => (r.id === selected.id ? updatedItem : r))
      setRecords(next)
      setSelected(updatedItem)
      syncRIS(next, updatedItem)

      const nextStageName = selected.stages[activeIdx + 1]?.nama
      log(
        "Menyelesaikan Tahap RIS/SK",
        selected.nomor,
        `Menyelesaikan tahap ${activeIdx + 1}. '${activeStage.nama}' pada ${fmt(
          selesaiInput,
        )} (Durasi: ${durasi}). ${!isFinal
          ? `Tahap ${activeIdx + 2}. '${nextStageName}' otomatis mulai ${fmt(
            selesaiInput,
          )}.`
          : "Seluruh tahapan resmi selesai."
        }`,
      )
      notify(
        !isFinal
          ? `Tahap '${activeStage.nama}' selesai. Tahap '${nextStageName}' otomatis dimulai.`
          : `Seluruh tahapan RIS/SK selesai.`,
        "success",
      )
      closeStageModal()
      return
    }

    if (stageAction === "correct") {
      const targetStage = selected.stages[correctStageIdx]
      if (!targetStage || !targetStage.selesai) {
        notify("Tahap yang dipilih belum memiliki waktu selesai.", "error")
        return
      }

      const newSelesaiInput = String(f.get("newSelesai"))
      const reason = String(f.get("reason") || "").trim()
      if (!newSelesaiInput || !reason) {
        notify("Waktu selesai baru dan alasan koreksi wajib diisi.", "error")
        return
      }

      const targetMulaiMs = new Date(targetStage.mulai!).getTime()
      const newSelesaiMs = new Date(newSelesaiInput).getTime()
      if (newSelesaiMs < targetMulaiMs) {
        notify(
          "Waktu selesai koreksi tidak boleh lebih awal dari waktu mulai tahap.",
          "error",
        )
        return
      }

      const nextStage = selected.stages[correctStageIdx + 1]
      if (
        nextStage?.selesai &&
        newSelesaiMs > new Date(nextStage.selesai).getTime()
      ) {
        notify(
          "Waktu selesai koreksi tidak boleh melebihi waktu selesai tahap berikutnya.",
          "error",
        )
        return
      }

      const oldSelesai = targetStage.selesai

      const updatedStages: Stage[] = selected.stages.map((s, i) => {
        if (i === correctStageIdx) {
          return {
            ...s,
            selesai: newSelesaiInput,
            catatan:
              `${s.catatan || ""} • [Koreksi waktu selesai pada ${shortDate(now)}: ${reason}]`.trim(),
            recorded: now,
          }
        }
        if (i === correctStageIdx + 1 && s.mulai) {
          // Diselaraskan otomatis ke waktu mulai tahap berikutnya!
          return {
            ...s,
            mulai: newSelesaiInput,
            recorded: now,
          }
        }
        return s
      })

      const updatedItem: RIS = {
        ...selected,
        stages: updatedStages,
        updated: now,
      }

      const next = records.map((r) => (r.id === selected.id ? updatedItem : r))
      setRecords(next)
      setSelected(updatedItem)
      syncRIS(next, updatedItem)

      log(
        "Koreksi Waktu Tahap RIS/SK",
        selected.nomor,
        `Koreksi waktu selesai tahap '${targetStage.nama}' dari ${fmt(
          oldSelesai,
        )} menjadi ${fmt(newSelesaiInput)}. ${nextStage && nextStage.mulai
          ? `Waktu mulai tahap berikutnya ('${nextStage.nama}') otomatis disesuaikan dari ${fmt(
            nextStage.mulai,
          )} menjadi ${fmt(newSelesaiInput)}. `
          : ""
        }Alasan: ${reason}`,
      )
      notify(
        "Waktu selesai tahap berhasil dikoreksi dan tahap berikutnya telah diselaraskan.",
        "success",
      )
      closeStageModal()
      return
    }

    if (stageAction === "revision") {
      const activeIdx = selected.stages.findIndex((s) => s.mulai && !s.selesai)
      const currentLimit =
        activeIdx !== -1 ? activeIdx : selected.stages.length - 1
      const targetStage = selected.stages[revisionTargetIdx]
      const revisionTimeInput = String(f.get("revisionTime")) || now
      const revisionReason = String(f.get("revisionReason") || "").trim()

      if (!revisionReason) {
        notify("Alasan revisi / pengulangan tahap wajib diisi.", "error")
        return
      }

      // Archive previous runs from revisionTargetIdx up to currentLimit into history
      const updatedStages: Stage[] = selected.stages.map((s, i) => {
        if (i >= revisionTargetIdx && i <= currentLimit && s.mulai) {
          const pastRuns = s.history || []
          const archived: StageHistory = {
            mulai: s.mulai,
            selesai: s.selesai,
            catatan: s.catatan || "",
            author: s.author || "Administrator",
            recorded: s.recorded || now,
            action: `Pengulangan/Revisi kembali ke tahap ${revisionTargetIdx + 1
              } (${targetStage.nama}): ${revisionReason}`,
          }
          const newHistory = [...pastRuns, archived]

          if (i === revisionTargetIdx) {
            return {
              ...s,
              mulai: revisionTimeInput,
              selesai: undefined,
              persetujuan: undefined,
              catatan: `[Revisi Siklus ${newHistory.length + 1}] ${revisionReason}`,
              author: "Administrator",
              recorded: now,
              history: newHistory,
            }
          } else {
            return {
              ...s,
              mulai: undefined,
              selesai: undefined,
              persetujuan: undefined,
              catatan: undefined,
              author: undefined,
              recorded: undefined,
              history: newHistory,
            }
          }
        }
        return s
      })

      const updatedItem: RIS = {
        ...selected,
        stages: updatedStages,
        updated: now,
      }

      const next = records.map((r) => (r.id === selected.id ? updatedItem : r))
      setRecords(next)
      setSelected(updatedItem)
      syncRIS(next, updatedItem)

      log(
        "Pengulangan / Revisi Tahap RIS/SK",
        selected.nomor,
        `Tahapan dikembalikan ke '${targetStage.nama}'. Seluruh riwayat siklus sebelumnya diarsipkan lengkap tanpa ditimpa. Alasan: ${revisionReason}`,
      )
      notify(
        `Tahap dikembalikan ke '${targetStage.nama}'. Riwayat siklus sebelumnya berhasil diarsipkan.`,
        "success",
      )
      closeStageModal()
      return
    }
  }

  return (
    <>
      <PageHead
        page="ris"
        action={
          isAdmin ? (
            <Button
              icon="plus"
              onClick={() => {
                setFormEmployeeIds(employees[0]?.id ? [employees[0].id] : [])
                setFormLinkedBAId("")
                setFormCategory("Pengangkatan")
                setFormCustomCategory("")
                setModal("add")
              }}
            >
              Tambah RIS/SK
            </Button>
          ) : (
            <Badge tone="neutral">Akses Baca Saja</Badge>
          )
        }
      />

      <Filters
        search={search}
        setSearch={setSearch}
        clear={() => {
          setSearch("")
          setCategoryFilter("")
          setStageFilterName("")
        }}
      >
        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="">Semua Kategori SK</option>
          <option value="Promosi">Promosi</option>
          <option value="Demosi">Demosi</option>
          <option value="Rotasi">Rotasi</option>
          <option value="Pengangkatan">Pengangkatan</option>
          <option value="Pemberhentian">Pemberhentian</option>
          <option value="Pemberhentian & Pengangkatan">
            Pemberhentian & Pengangkatan
          </option>
          <option value="Lintas Karir">Lintas Karir</option>
          <option value="Pindah Homebase">Pindah Homebase</option>
          <option value="Lainnya">Lainnya</option>
        </Select>
        <Select
          value={stageFilterName}
          onChange={(e) => setStageFilterName(e.target.value)}
        >
          <option value="">Semua Tahapan Approval/SK</option>
          {WORKFLOW_A.map((s) => (
            <option key={s.nama} value={s.nama}>
              {s.nama} ({s.pihak})
            </option>
          ))}
        </Select>
      </Filters>

      <Card className="table-card">
        <SectionHead
          title="Daftar RIS/SK"
          subtitle={`${filtered.length} dokumen ditemukan${isAdmin ? " · Klik tahapan saat ini untuk pembaruan cepat" : ""
            }`}
        />
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Nomor Dokumen</th>
                <th>Pegawai</th>
                <th>Jenis SK</th>
                <th>Tahapan & Pihak Menangani</th>
                <th>Mulai Tahap</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td>
                    <strong>{r.nomor}</strong>
                    <small>{r.nde}</small>
                  </td>
                  <td>
                    {(() => {
                      const emps = docEmps(employees, r)
                      if (emps.length === 0) {
                        return <strong>Belum diisi</strong>
                      }
                      return (
                        <>
                          <div
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "5px",
                            }}
                          >
                            <strong>{emps[0].nama}</strong>
                            {emps.length > 1 && (
                              <Badge tone="accent">
                                +{emps.length - 1} lainnya
                              </Badge>
                            )}
                          </div>
                          <small>
                            {emps.length === 1
                              ? emps[0].nip
                              : `${emps.length} pegawai tercantum`}
                          </small>
                        </>
                      )
                    })()}
                  </td>
                  <td>
                    <Badge tone={risCategoryTone(getRISCategory(r))}>
                      {getRISCategory(r)}
                    </Badge>
                  </td>
                  <td>
                    {isAdmin ? (
                      <QuickEdit
                        tone="info"
                        label="Perbarui tahapan saat ini"
                        onClick={() => {
                          setReturnToDetail(false)
                          setSelected(r)
                          setModal("stage")
                        }}
                      >
                        {currentStage(r).nama}
                      </QuickEdit>
                    ) : (
                      <Badge tone="info">{currentStage(r).nama}</Badge>
                    )}
                    <small style={{ marginTop: "3px" }}>
                      {currentStage(r).pihak}
                    </small>
                  </td>
                  <td>{shortDate(currentStage(r).mulai)}</td>
                  <td>
                    <button
                      className="table-action"
                      onClick={() => setSelected(r)}
                    >
                      <Icon name="eye" />
                      Detail
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mobile-records">
          {filtered.map((r) => (
            <RecordCard key={r.id}>
              <div className="record-top">
                <span>
                  <strong>{r.nomor}</strong>
                  <small
                    style={{
                      display: "flex",
                      gap: "6px",
                      alignItems: "center",
                      marginTop: "3px",
                    }}
                  >
                    <Badge tone={risCategoryTone(getRISCategory(r))}>
                      {getRISCategory(r)}
                    </Badge>
                    <span>· {r.nde}</span>
                  </small>
                </span>
                {isAdmin ? (
                  <QuickEdit
                    tone="info"
                    label="Perbarui tahapan"
                    onClick={() => {
                      setReturnToDetail(false)
                      setSelected(r)
                      setModal("stage")
                    }}
                  >
                    {currentStage(r).nama}
                  </QuickEdit>
                ) : (
                  <Badge tone="info">{currentStage(r).nama}</Badge>
                )}
              </div>
              <DataValue label="Pegawai">
                {docEmpLabel(employees, r, "-")}
              </DataValue>
              <DataValue label="Pihak Menangani">
                {currentStage(r).pihak}
              </DataValue>
              <Button
                variant="secondary"
                icon="eye"
                onClick={() => setSelected(r)}
              >
                Lihat Detail
              </Button>
            </RecordCard>
          ))}
        </div>
      </Card>

      {/* DETAIL MODAL */}
      {selected && !modal && (
        <Modal
          title={`Detail RIS/SK · ${selected.nomor}`}
          wide
          onClose={() => {
            setSelected(null)
            onCloseDetail?.()
          }}
        >
          {/* HERO SUMMARY CARD */}
          <div className="detail-hero-card">
            <div className="detail-hero-left">
              <span className="eyebrow" style={{ marginBottom: 4 }}>
                RIS / SK RESMI
              </span>
              <strong
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  lineHeight: 1.35,
                  marginBottom: 6,
                }}
              >
                {selected.nomor}
              </strong>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <Badge tone={risCategoryTone(getRISCategory(selected))}>
                  {getRISCategory(selected)}
                </Badge>
                <Badge tone="info">{currentStage(selected).nama}</Badge>
                <span style={{ fontSize: 10, color: "var(--muted)" }}>
                  {selected.workflow === "A"
                    ? "Keputusan Rektor · 10 Tahap"
                    : "Keputusan WR 2 · 9 Tahap"}
                </span>
              </div>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                gap: 4,
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  fontSize: 9,
                  color: "var(--muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                }}
              >
                Penanggung Jawab
              </span>
              <strong
                style={{
                  fontSize: 11,
                  color: "var(--text)",
                  textAlign: "right",
                  maxWidth: 200,
                }}
              >
                {currentStage(selected).pihak}
              </strong>
              <span
                style={{
                  fontSize: 9,
                  color: "var(--muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  marginTop: 4,
                }}
              >
                Mulai Tahap Ini
              </span>
              <strong style={{ fontSize: 12, color: "var(--text)" }}>
                {shortDate(currentStage(selected).mulai)}
              </strong>
            </div>
          </div>

          <div className="detail-actions">
            {isAdmin && (
              <Button
                icon="edit"
                onClick={() => {
                  setReturnToDetail(true)
                  setModal("stage")
                }}
              >
                Perbarui Tahapan
              </Button>
            )}
          </div>

          {/* PROGRESS SUMMARY BAR */}
          {(() => {
            const stages = selected.stages
            const total = stages.length
            const currentIdx = stages.findIndex(
              (s) => s === currentStage(selected),
            )
            const completedCount = stages.filter((s) => s.selesai).length
            const pct = Math.round((completedCount / total) * 100)
            return (
              <div className="detail-progress-card">
                <div className="detail-progress-header">
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: "var(--text)",
                    }}
                  >
                    Kemajuan Dokumen:{" "}
                    <strong style={{ color: "var(--primary)" }}>
                      Tahap {currentIdx + 1} dari {total}
                    </strong>{" "}
                    ({pct}% selesai)
                  </span>
                  <Badge tone={pct === 100 ? "success" : "accent"}>
                    {pct === 100
                      ? "Selesai"
                      : `Tahap Aktif: ${currentStage(selected).nama}`}
                  </Badge>
                </div>
                <div className="detail-progress-bar-wrap">
                  <div
                    className="detail-progress-bar-fill"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            )
          })()}

          {/* PRIORITAS UTAMA: LINIMASA TAHAPAN ALUR RESMI (RINGKAS DI ATAS) */}
          <div
            style={{
              border: "1px solid #e7e5df",
              background: "#ffffff",
              borderRadius: "12px",
              padding: "13px 16px",
              marginBottom: "13px",
              boxShadow: "0 1px 4px rgba(0,0,0,.03)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                flexWrap: "wrap",
                marginBottom: "10px",
                paddingBottom: "8px",
                borderBottom: "1px solid #f1eee7",
              }}
            >
              <div
                style={{
                  fontSize: "10.5px",
                  fontWeight: 700,
                  color: "#64748b",
                  letterSpacing: "0.6px",
                  textTransform: "uppercase",
                }}
              >
                Linimasa Tahapan Alur Resmi ({selected.stages.length} Tahap)
              </div>
              <span style={{ fontSize: "10.5px", color: "var(--muted)" }}>
                Tahap aktif & riwayat ditampilkan berurutan
              </span>
            </div>

            <div style={{ display: "flex", flexDirection: "column" }}>
              {selected.stages.map((s, i) => {
                const active = s === currentStage(selected)
                const pending = !s.mulai
                const isLast = i === selected.stages.length - 1
                const durasi = calcCalendarDuration(s.mulai, s.selesai)
                return (
                  <div
                    key={`${s.nama}-${i}`}
                    style={{
                      position: "relative",
                      display: "grid",
                      gridTemplateColumns: "24px 1fr",
                      gap: "10px",
                      paddingBottom: isLast ? 0 : pending ? "6px" : "9px",
                    }}
                  >
                    {!isLast && (
                      <span
                        style={{
                          position: "absolute",
                          left: "11px",
                          top: "24px",
                          bottom: 0,
                          width: "2px",
                          background: "#e5e2da",
                        }}
                      />
                    )}
                    <span
                      style={{
                        position: "relative",
                        zIndex: 1,
                        width: "24px",
                        height: "24px",
                        borderRadius: "50%",
                        display: "grid",
                        placeItems: "center",
                        fontSize: "10px",
                        fontWeight: 700,
                        background: active
                          ? "var(--primary)"
                          : pending
                            ? "#f8fafc"
                            : "#ecfdf5",
                        color: active
                          ? "#fff"
                          : pending
                            ? "#94a3b8"
                            : "#059669",
                        border: active
                          ? "1.5px solid var(--primary)"
                          : pending
                            ? "1.5px solid #cbd5e1"
                            : "1.5px solid #a7f3d0",
                        boxShadow: active
                          ? "0 0 0 3px rgba(143,38,53,.14)"
                          : undefined,
                      }}
                    >
                      {pending ? i + 1 : active ? i + 1 : <Icon name="check" size={12} />}
                    </span>

                    {pending ? (
                      <div
                        style={{
                          minWidth: 0,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "8px",
                          flexWrap: "wrap",
                          padding: "5px 10px",
                          borderRadius: "8px",
                          border: "1px dashed #e2e0da",
                          background: "#fbfbfa",
                          opacity: 0.85,
                        }}
                      >
                        <span style={{ fontSize: "11px", color: "#475569", fontWeight: 600 }}>
                          {i + 1}. {s.nama}{" "}
                          <span style={{ fontWeight: 400, color: "#64748b" }}>
                            · {s.pihak}
                          </span>
                        </span>
                        <Badge tone="neutral">Belum Dimulai</Badge>
                      </div>
                    ) : (
                      <div
                        style={{
                          minWidth: 0,
                          border: active
                            ? "1px solid var(--primary-border)"
                            : "1px solid #eceae4",
                          background: active
                            ? "rgba(143,38,53, 0.025)"
                            : "#fcfbf9",
                          borderRadius: "9px",
                          padding: "7px 11px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "8px",
                            flexWrap: "wrap",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                              flexWrap: "wrap",
                            }}
                          >
                            <strong
                              style={{
                                fontSize: "11.5px",
                                fontWeight: 700,
                                color: "#1e293b",
                              }}
                            >
                              {i + 1}. {s.nama}
                            </strong>
                            <span style={{ fontSize: "10.5px", color: "#64748b" }}>
                              · {s.pihak}
                            </span>
                            {active && <Badge tone="accent">Sedang Berjalan</Badge>}
                          </div>
                          <span
                            style={{
                              fontSize: "10px",
                              fontWeight: 600,
                              color: "var(--maroon-700, #8f2635)",
                              background: "rgba(143, 38, 53, 0.07)",
                              padding: "2px 7px",
                              borderRadius: "99px",
                              whiteSpace: "nowrap",
                            }}
                          >
                            ⏱ {durasi}
                          </span>
                        </div>

                        <div
                          style={{
                            fontSize: "10.5px",
                            color: "#64748b",
                            marginTop: "3px",
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            flexWrap: "wrap",
                          }}
                        >
                          <span>
                            {fmtCompact(s.mulai)} →{" "}
                            <strong style={{ color: active ? "var(--primary)" : "#334155", fontWeight: 600 }}>
                              {s.selesai ? fmtCompact(s.selesai) : "Sekarang"}
                            </strong>
                          </span>
                          {s.persetujuan && (
                            <>
                              <span>·</span>
                              <span>Disetujui: {fmtCompact(s.persetujuan)}</span>
                            </>
                          )}
                          {s.author && (
                            <>
                              <span>·</span>
                              <span>Oleh {s.author}</span>
                            </>
                          )}
                        </div>

                        {s.catatan && (
                          <div
                            style={{
                              fontSize: "11px",
                              color: "#334155",
                              marginTop: "4px",
                              paddingTop: "4px",
                              borderTop: "1px dashed #ebe7de",
                              lineHeight: 1.4,
                            }}
                          >
                            {s.catatan}
                          </div>
                        )}

                        {s.history && s.history.length > 0 && (
                          <div
                            style={{
                              fontSize: "10px",
                              color: "#64748b",
                              marginTop: "4px",
                              paddingTop: "4px",
                              borderTop: "1px dashed #ebe7de",
                              lineHeight: 1.4,
                            }}
                          >
                            <strong>Riwayat siklus sebelumnya:</strong>{" "}
                            {s.history
                              .map(
                                (h, hi) =>
                                  `[Siklus ${hi + 1} (${shortDate(h.mulai)} s.d. ${h.selesai ? shortDate(h.selesai) : "Belum selesai"
                                  }, ${calcCalendarDuration(h.mulai, h.selesai)}) — ${h.catatan || "-"}]`,
                              )
                              .join(" · ")}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          <div className="detail-grid" style={{ marginBottom: 4 }}>
            <DetailSection title="Informasi Dokumen RIS/SK">
              <DataValue label="Nomor RIS/SK">{selected.nomor}</DataValue>
              <DataValue label="Nomor NDE">{selected.nde}</DataValue>
              <DataValue label="Nomor BA Terkait">
                {selected.baId ? (
                  ba.find((b) => b.id === selected.baId)?.nomor || selected.baId
                ) : (
                  <span style={{ color: "var(--muted)" }}>
                    Tidak terhubung ke BA
                  </span>
                )}
              </DataValue>
              <DataValue label="Jenis Alur SK">
                <Badge tone={risCategoryTone(getRISCategory(selected))}>
                  {getRISCategory(selected)}
                </Badge>
              </DataValue>
              <DataValue label="Keputusan Resmi">
                {selected.keputusan}
              </DataValue>
              <DataValue label="Alur Resmi">
                {selected.workflow === "A"
                  ? "SK Keputusan Rektor (10 Tahapan)"
                  : "SK Keputusan Wakil Rektor 2 (9 Tahapan)"}
              </DataValue>
            </DetailSection>

            <DetailSection
              title={`Informasi Pegawai${
                docEmps(employees, selected).length > 1
                  ? ` (${docEmps(employees, selected).length} Orang)`
                  : ""
              }`}
            >
              {(() => {
                const emps = docEmps(employees, selected)
                if (emps.length === 0) {
                  return <DataValue label="Nama Pegawai">Belum diisi</DataValue>
                }
                if (emps.length === 1) {
                  return (
                    <>
                      <DataValue label="Nama Pegawai">{emps[0].nama}</DataValue>
                      <DataValue label="NIP">{emps[0].nip}</DataValue>
                      <DataValue label="Loker / Bagian">
                        {emps[0].loker}
                      </DataValue>
                      <DataValue label="Unit / Fakultas">
                        {emps[0].unit}
                      </DataValue>
                    </>
                  )
                }
                return (
                  <div
                    style={{
                      gridColumn: "1 / -1",
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                      maxHeight: "200px",
                      overflowY: "auto",
                    }}
                  >
                    {emps.map((e, idx) => (
                      <div
                        key={e.id}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "8px",
                          padding: "7px 10px",
                          borderRadius: "8px",
                          background: "var(--warm)",
                          border: "1px solid var(--border)",
                          fontSize: "11px",
                        }}
                      >
                        <div>
                          <strong>
                            {idx + 1}. {e.nama}
                          </strong>
                          <span
                            style={{
                              display: "block",
                              fontSize: "10px",
                              color: "var(--muted)",
                            }}
                          >
                            NIP: {e.nip} · {e.loker} · {e.unit}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )
              })()}
            </DetailSection>
          </div>
        </Modal>
      )}

      {/* ADD MODAL */}
      {modal === "add" && (
        <Modal
          title="Tambah Dokumen RIS/SK"
          wide
          onClose={() => setModal(null)}
        >
          <form onSubmit={add}>
            <div className="form-grid">
              <Field label="Nomor RIS/SK">
                <Input
                  name="nomor"
                  required
                  placeholder="Contoh: RIS/2026/001"
                />
              </Field>
              <Field label="Nomor NDE">
                <Input name="nde" required placeholder="Contoh: NDE/2026/001" />
              </Field>
              <Field
                label="Nama Pegawai (Bisa Pilih Lebih dari 1)"
                hint="Cari NIP/nama, bisa pilih banyak pegawai sekaligus"
              >
                <MultiSearchableSelect
                  values={formEmployeeIds}
                  onChange={setFormEmployeeIds}
                  options={employeeOptions}
                  placeholder="Pilih satu atau banyak pegawai..."
                  onQuickCreate={onQuickAddEmployee}
                />
              </Field>
              <Field
                label="Hubungkan ke Berita Acara (BA) — Opsional"
                hint="Pilih BA yang dilanjutkan ke RIS/SK jika ada"
              >
                <SearchableSelect
                  value={formLinkedBAId}
                  onChange={setFormLinkedBAId}
                  options={baOptions}
                  placeholder="Pilih BA terkait jika ada..."
                />
              </Field>
              <Field label="Jenis Alur Resmi">
                <Select
                  name="category"
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                >
                  <option value="Pemberhentian">
                    Pemberhentian · Keputusan Rektor (10 Tahapan)
                  </option>
                  <option value="Pengangkatan">
                    Pengangkatan · Keputusan Rektor (10 Tahapan)
                  </option>
                  <option value="Pemberhentian & Pengangkatan">
                    Pemberhentian & Pengangkatan · Keputusan Rektor (10 Tahapan)
                  </option>
                  <option value="Rotasi">
                    Rotasi · Keputusan Rektor (10 Tahapan)
                  </option>
                  <option value="Lintas Karir">
                    Lintas Karir · Keputusan Rektor (10 Tahapan)
                  </option>
                  <option value="Pindah Homebase">
                    Pindah Homebase · Keputusan Wakil Rektor 2 (9 Tahapan)
                  </option>
                  <option value="Lainnya">
                    Lainnya · Keputusan Rektor (10 Tahapan)
                  </option>
                </Select>
              </Field>
              {formCategory === "Lainnya" && (
                <Field label="Sebutkan Jenis Alur Lainnya">
                  <Input
                    name="customCategory"
                    placeholder="Contoh: Penugasan Khusus, Penyesuaian Nomenklatur, dsb..."
                    value={formCustomCategory}
                    onChange={(e) => setFormCustomCategory(e.target.value)}
                    required
                  />
                </Field>
              )}
              <Field
                label="Waktu Mulai Draft (Pembuat Naskah / Drafter)"
                hint="Waktu draf dokumen pertama kali mulai dibuat oleh Staf"
              >
                <Input
                  name="draftMulai"
                  type="datetime-local"
                  step="1"
                  defaultValue={nowLocal()}
                  required
                />
              </Field>
            </div>
            <Field label="Catatan Awal Pembuatan Naskah (Opsional)">
              <Textarea
                name="draftCatatan"
                placeholder="Catatan awal naskah draf oleh Drafter/Staf..."
              />
            </Field>
            <FormActions
              close={() => setModal(null)}
              submitLabel="Simpan RIS/SK"
            />
          </form>
        </Modal>
      )}

      {/* UPDATE STAGE MODAL */}
      {modal === "stage" &&
        selected &&
        (() => {
          const activeIdx = selected.stages.findIndex(
            (s) => s.mulai && !s.selesai,
          )
          const activeStage =
            activeIdx !== -1 ? selected.stages[activeIdx] : null
          const nextStage =
            activeIdx !== -1 ? selected.stages[activeIdx + 1] : null
          const finishedStages = selected.stages
            .map((s, idx) => ({ ...s, idx }))
            .filter((s) => !!s.selesai)
          const maxReturnIdx =
            activeIdx !== -1 ? activeIdx : selected.stages.length - 1

          return (
            <Modal
              title="Kelola Progres & Alur Tahapan RIS/SK"
              onClose={closeStageModal}
            >
              <div
                style={{
                  display: "flex",
                  gap: "8px",
                  marginBottom: "16px",
                  borderBottom: "1px solid var(--border)",
                  paddingBottom: "12px",
                  overflowX: "auto",
                }}
              >
                <Button
                  type="button"
                  variant={stageAction === "advance" ? "primary" : "secondary"}
                  onClick={() => setStageAction("advance")}
                >
                  Selesaikan & Lanjutkan Tahap
                </Button>
                <Button
                  type="button"
                  variant={stageAction === "correct" ? "primary" : "secondary"}
                  onClick={() => {
                    setStageAction("correct")
                    if (
                      finishedStages.length > 0 &&
                      !selected.stages[correctStageIdx]?.selesai
                    ) {
                      setCorrectStageIdx(finishedStages[0].idx)
                    }
                  }}
                >
                  Koreksi Waktu Selesai
                </Button>
                <Button
                  type="button"
                  variant={stageAction === "revision" ? "primary" : "secondary"}
                  onClick={() => {
                    setStageAction("revision")
                    setRevisionTargetIdx(0)
                  }}
                >
                  Pengulangan / Revisi Tahap
                </Button>
              </div>

              <form onSubmit={updateStage}>
                {stageAction === "advance" && (
                  <>
                    {!activeStage ? (
                      <div
                        style={{
                          padding: "20px 0",
                          textAlign: "center",
                          color: "var(--muted)",
                        }}
                      >
                        Seluruh tahapan resmi pada dokumen ini telah
                        diselesaikan.
                      </div>
                    ) : (
                      <>
                        <QuickIntro
                          current={`${activeIdx + 1}. ${activeStage.nama} — ${activeStage.pihak
                            }`}
                          next={
                            nextStage
                              ? `${activeIdx + 2}. ${nextStage.nama} — ${nextStage.pihak
                              }`
                              : "Tahap Akhir (Selesai Keseluruhan)"
                          }
                          type="tahapan"
                        />

                        <div className="form-grid">
                          <Field
                            label={`Waktu Selesai Tahap (${activeStage.nama})`}
                            hint={`Waktu mulai tahap ini: ${fmt(
                              activeStage.mulai,
                            )}`}
                          >
                            <Input
                              name="selesai"
                              type="datetime-local"
                              step="1"
                              defaultValue={nowLocal()}
                              required
                            />
                          </Field>
                          <Field label="Waktu Persetujuan / Paraf (Opsional)">
                            <Input
                              name="approval"
                              type="datetime-local"
                              step="1"
                            />
                          </Field>
                        </div>

                        <Field label="Catatan Tahapan Saat Ini">
                          <Textarea
                            name="note"
                            placeholder="Hasil evaluasi, paraf pejabat, nomor SK, atau catatan tahapan ini..."
                          />
                        </Field>

                        <FormActions
                          close={closeStageModal}
                          submitLabel={
                            nextStage
                              ? "Selesaikan & Buka Tahap Berikutnya"
                              : "Selesaikan Tahap Akhir"
                          }
                        />
                      </>
                    )}
                  </>
                )}

                {stageAction === "correct" && (
                  <>
                    {finishedStages.length === 0 ? (
                      <div
                        style={{
                          padding: "20px 0",
                          textAlign: "center",
                          color: "var(--muted)",
                        }}
                      >
                        Belum ada tahapan yang telah memiliki waktu selesai
                        untuk dikoreksi.
                      </div>
                    ) : (
                      <>
                        <div
                          style={{
                            padding: "10px 14px",
                            background: "#fffbeb",
                            border: "1px solid #fde68a",
                            borderRadius: "8px",
                            fontSize: "12px",
                            color: "#92400e",
                            marginBottom: "16px",
                          }}
                        >
                          ⚠️ <strong>Audit Dampak:</strong> Mengoreksi waktu
                          selesai tahap akan otomatis menyesuaikan waktu mulai
                          tahap berikutnya tanpa celah, serta memperbarui
                          perhitungan durasi kalender dan mencatat log audit.
                        </div>

                        <Field label="Pilih Tahapan yang Ingin Dikoreksi Waktunya">
                          <Select
                            value={correctStageIdx}
                            onChange={(e) =>
                              setCorrectStageIdx(Number(e.target.value))
                            }
                          >
                            {finishedStages.map((s) => (
                              <option key={s.idx} value={s.idx}>
                                {s.idx + 1}. {s.nama} ({s.pihak}) — Selesai:{" "}
                                {fmt(s.selesai)}
                              </option>
                            ))}
                          </Select>
                        </Field>

                        <div
                          style={{
                            background: "var(--surface)",
                            border: "1px solid var(--border)",
                            borderRadius: "8px",
                            padding: "12px",
                            marginBottom: "16px",
                            fontSize: "13px",
                          }}
                        >
                          <div>
                            <strong>Waktu Mulai:</strong>{" "}
                            {fmt(selected.stages[correctStageIdx]?.mulai)}
                          </div>
                          <div>
                            <strong>Waktu Selesai Tercatat:</strong>{" "}
                            {fmt(selected.stages[correctStageIdx]?.selesai)}
                          </div>
                          <div>
                            <strong>Durasi Kalender:</strong>{" "}
                            {calcCalendarDuration(
                              selected.stages[correctStageIdx]?.mulai,
                              selected.stages[correctStageIdx]?.selesai,
                            )}
                          </div>
                        </div>

                        <Field label="Tanggal & Waktu Selesai Baru">
                          <Input
                            name="newSelesai"
                            type="datetime-local"
                            step="1"
                            defaultValue={toDatetimeLocal(
                              selected.stages[correctStageIdx]?.selesai,
                            )}
                            required
                          />
                        </Field>

                        <Field label="Alasan Koreksi Waktu (Wajib untuk Audit Trail)">
                          <Textarea
                            name="reason"
                            required
                            placeholder="Jelaskan alasan koreksi waktu selesai..."
                          />
                        </Field>

                        <FormActions
                          close={closeStageModal}
                          submitLabel="Simpan Koreksi & Audit"
                        />
                      </>
                    )}
                  </>
                )}

                {stageAction === "revision" && (
                  <>
                    <div
                      style={{
                        padding: "10px 14px",
                        background: "#eff6ff",
                        border: "1px solid #bfdbfe",
                        borderRadius: "8px",
                        fontSize: "12px",
                        color: "#1e40af",
                        marginBottom: "16px",
                      }}
                    >
                      🛡️ <strong>Pelestarian Riwayat:</strong> Jika dokumen
                      memerlukan perbaikan/pengulangan ke tahap sebelumnya,
                      seluruh data siklus yang telah berjalan akan disimpan utuh
                      ke dalam riwayat siklus tanpa menimpa data historis.
                    </div>

                    <Field label="Kembalikan Tahapan ke:">
                      <Select
                        value={revisionTargetIdx}
                        onChange={(e) =>
                          setRevisionTargetIdx(Number(e.target.value))
                        }
                      >
                        {selected.stages
                          .slice(0, maxReturnIdx + 1)
                          .map((s, idx) => (
                            <option key={idx} value={idx}>
                              {idx + 1}. {s.nama} — {s.pihak}
                            </option>
                          ))}
                      </Select>
                    </Field>

                    <Field label="Waktu Mulai Siklus Revisi Baru">
                      <Input
                        name="revisionTime"
                        type="datetime-local"
                        step="1"
                        defaultValue={nowLocal()}
                        required
                      />
                    </Field>

                    <Field label="Alasan Pengulangan / Revisi Tahap (Wajib)">
                      <Textarea
                        name="revisionReason"
                        required
                        placeholder="Contoh: Arahan revisi klausul pasal 4 dari Direktur SDM, dikembalikan ke Drafter..."
                      />
                    </Field>

                    <FormActions
                      close={closeStageModal}
                      submitLabel="Kembalikan Tahapan & Arsipkan Riwayat"
                    />
                  </>
                )}
              </form>
            </Modal>
          )
        })()}
    </>
  )
}

// ============================================================================
// MODUL PENGAJUAN LAINNYA
// ============================================================================

function RequestPage({
  records,
  setRecords,
  employees,
  isAdmin,
  initialFilter,
  log,
  notify,
}: {
  records: Request[]
  setRecords: (r: Request[]) => void
  employees: Employee[]
  isAdmin: boolean
  initialFilter: string
  log: (action: string, target: string, description: string) => void
  notify: (msg: string, type?: "success" | "error" | "info") => void
}) {
  const initialRequest = records.find((r) => r.id === initialFilter)
  const [category, setCategory] = useState<string>(
    initialRequest?.category ??
    (CATEGORIES.includes(initialFilter as never)
      ? initialFilter
      : CATEGORIES[0]),
  )
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("")
  const [selected, setSelected] = useState<Request | null>(
    initialRequest ?? null,
  )
  const [modal, setModal] = useState<"add" | "status" | null>(null)

  const [formEmployeeId, setFormEmployeeId] = useState(employees[0]?.id || "")

  const filtered = records.filter(
    (r) =>
      r.category === category &&
      `${r.nomor} ${emp(employees, r.employeeId)?.nama} ${emp(
        employees,
        r.employeeId,
      )?.nip}`
        .toLowerCase()
        .includes(search.toLowerCase()) &&
      (!status || r.status === status),
  )

  const employeeOptions = employees.map((e) => ({
    value: e.id,
    label: e.nama,
    sublabel: `${e.nip} · ${e.loker}`,
  }))

  const add = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const now = new Date().toISOString()

    const item: Request = {
      id: crypto.randomUUID(),
      nomor: String(f.get("nomor")),
      category: String(f.get("category")),
      employeeId: formEmployeeId,
      tanggal: String(f.get("tanggal")),
      status: String(f.get("status")) as RequestStatus,
      catatan: String(f.get("note") || ""),
      updated: now,
      history: [],
    }

    const next = [item, ...records]
    setRecords(next)
    setCategory(item.category)
    syncRequests(next, item)
    log("Menambah Pengajuan", item.nomor, `Kategori: ${item.category}`)
    notify("Pengajuan berhasil ditambahkan.", "success")
    setModal(null)
  }

  const update = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!selected) return
    const f = new FormData(e.currentTarget)
    const nextStatus = String(f.get("status")) as RequestStatus
    const now = new Date().toISOString()
    const note = String(f.get("note") || "")

    const newHistoryItem = {
      from: selected.status,
      to: nextStatus,
      note,
      author: "Administrator",
      at: now,
    }

    const updatedItem: Request = {
      ...selected,
      status: nextStatus,
      updated: now,
      history: [...selected.history, newHistoryItem],
    }

    const next = records.map((r) => (r.id === selected.id ? updatedItem : r))
    setRecords(next)
    setSelected(updatedItem)
    syncRequests(next, updatedItem, newHistoryItem)
    log(
      "Mengubah status pengajuan",
      selected.nomor,
      `Status diubah menjadi: ${nextStatus}`,
    )
    notify(`Status pengajuan diubah menjadi ${nextStatus}.`, "success")
    setModal(null)
  }

  return (
    <>
      <PageHead
        page="pengajuan"
        action={
          isAdmin ? (
            <Button
              icon="plus"
              onClick={() => {
                setFormEmployeeId(employees[0]?.id || "")
                setModal("add")
              }}
            >
              Tambah Pengajuan
            </Button>
          ) : (
            <Badge tone="neutral">Akses Baca Saja</Badge>
          )
        }
      />

      <div className="category-tabs">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            className={category === c ? "active" : ""}
            onClick={() => setCategory(c)}
          >
            <span>{c}</span>
            <Badge tone={category === c ? "accent" : "neutral"}>
              {records.filter((r) => r.category === c).length}
            </Badge>
          </button>
        ))}
      </div>

      <Filters
        search={search}
        setSearch={setSearch}
        clear={() => {
          setSearch("")
          setStatus("")
        }}
      >
        <Select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Semua Status</option>
          <option value="Pending">Pending</option>
          <option value="Sirkulir Ajuan ke YPT">Sirkulir Ajuan ke YPT</option>
          <option value="Closed">Closed</option>
        </Select>
      </Filters>

      <Card className="table-card">
        <SectionHead
          title={category}
          subtitle={`${filtered.length} dokumen ditemukan${isAdmin ? " · Klik status untuk pembaruan cepat" : ""
            }`}
        />
        {filtered.length ? (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Nomor Pengajuan</th>
                    <th>Pegawai</th>
                    <th>Loker</th>
                    <th>Tanggal Pengajuan</th>
                    <th>Status</th>
                    <th>Diperbarui</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.nomor}</strong>
                      </td>
                      <td>
                        <strong>{emp(employees, r.employeeId)?.nama}</strong>
                        <small>{emp(employees, r.employeeId)?.nip}</small>
                      </td>
                      <td>{emp(employees, r.employeeId)?.loker}</td>
                      <td>{shortDate(r.tanggal)}</td>
                      <td>
                        {isAdmin ? (
                          <QuickEdit
                            tone={statusTone(r.status)}
                            label="Ubah status pengajuan"
                            onClick={() => {
                              setSelected(r)
                              setModal("status")
                            }}
                          >
                            {r.status}
                          </QuickEdit>
                        ) : (
                          <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                        )}
                      </td>
                      <td>{shortDate(r.updated)}</td>
                      <td>
                        <button
                          className="table-action"
                          onClick={() => setSelected(r)}
                        >
                          <Icon name="eye" />
                          Detail
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mobile-records">
              {filtered.map((r) => (
                <RecordCard key={r.id}>
                  <div className="record-top">
                    <strong>{r.nomor}</strong>
                    {isAdmin ? (
                      <QuickEdit
                        tone={statusTone(r.status)}
                        label="Ubah status"
                        onClick={() => {
                          setSelected(r)
                          setModal("status")
                        }}
                      >
                        {r.status}
                      </QuickEdit>
                    ) : (
                      <Badge tone={statusTone(r.status)}>{r.status}</Badge>
                    )}
                  </div>
                  <DataValue label="Pegawai">
                    {docEmpLabel(employees, r, "Belum diisi")}
                  </DataValue>
                  <DataValue label="Tanggal">{shortDate(r.tanggal)}</DataValue>
                  <Button variant="secondary" onClick={() => setSelected(r)}>
                    Lihat Detail
                  </Button>
                </RecordCard>
              ))}
            </div>
          </>
        ) : (
          <Empty
            title="Belum ada pengajuan"
            text="Tidak ada pengajuan pada kategori atau filter ini."
          />
        )}
      </Card>

      {/* DETAIL MODAL */}
      {selected && !modal && (
        <Modal
          title={`Detail Pengajuan · ${selected.nomor}`}
          wide
          onClose={() => setSelected(null)}
        >
          {/* HERO SUMMARY CARD */}
          <div className="detail-hero-card">
            <div className="detail-hero-left">
              <span className="eyebrow" style={{ marginBottom: 4 }}>
                PENGAJUAN USULAN
              </span>
              <strong
                style={{
                  fontSize: 15,
                  fontWeight: 700,
                  lineHeight: 1.35,
                  marginBottom: 6,
                }}
              >
                {selected.nomor}
              </strong>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <Badge tone={statusTone(selected.status)}>
                  {selected.status}
                </Badge>
                <span style={{ fontSize: 10, color: "var(--muted)" }}>
                  Kategori:{" "}
                  <strong style={{ color: "var(--text)" }}>
                    {selected.category}
                  </strong>
                </span>
                {emp(employees, selected.employeeId)?.nama && (
                  <span style={{ fontSize: 10, color: "var(--muted)" }}>
                    Pegawai:{" "}
                    <strong style={{ color: "var(--text)" }}>
                      {emp(employees, selected.employeeId)?.nama}
                    </strong>
                  </span>
                )}
              </div>
            </div>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-end",
                gap: 4,
                flexShrink: 0,
              }}
            >
              <span
                style={{
                  fontSize: 9,
                  color: "var(--muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                }}
              >
                Tanggal Pengajuan
              </span>
              <strong style={{ fontSize: 12, color: "var(--text)" }}>
                {fmtCompact(selected.tanggal)}
              </strong>
              <span
                style={{
                  fontSize: 9,
                  color: "var(--muted)",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                  marginTop: 4,
                }}
              >
                Total Riwayat
              </span>
              <strong style={{ fontSize: 12, color: "var(--primary)" }}>
                {selected.history.length} Catatan
              </strong>
            </div>
          </div>

          <div className="detail-actions">
            {isAdmin && (
              <Button icon="edit" onClick={() => setModal("status")}>
                Ubah Status
              </Button>
            )}
          </div>
          <div className="detail-grid">
            <DetailSection title="Informasi Pengajuan">
              <DataValue label="Nomor Pengajuan">{selected.nomor}</DataValue>
              <DataValue label="Kategori">{selected.category}</DataValue>
              <DataValue label="Tanggal Pengajuan">
                {fmtCompact(selected.tanggal)}
              </DataValue>
              <DataValue label="Status Saat Ini">
                <Badge tone={statusTone(selected.status)}>
                  {selected.status}
                </Badge>
              </DataValue>
              <DataValue label="Catatan">{selected.catatan}</DataValue>
            </DetailSection>
            <DetailSection title="Informasi Pegawai">
              <DataValue label="Nama Pegawai">
                {emp(employees, selected.employeeId)?.nama}
              </DataValue>
              <DataValue label="NIP">
                {emp(employees, selected.employeeId)?.nip}
              </DataValue>
              <DataValue label="Loker">
                {emp(employees, selected.employeeId)?.loker}
              </DataValue>
              <DataValue label="Unit / Fakultas">
                {emp(employees, selected.employeeId)?.unit}
              </DataValue>
            </DetailSection>
          </div>
          <SectionHead
            title="Riwayat Perubahan Status"
            subtitle="Dicatat kronologis lengkap dengan waktu dan catatan"
          />
          {selected.history.length ? (
            <Timeline
              items={selected.history.map((h) => ({
                title: `${h.from} → ${h.to}`,
                rows: [
                  ["Catatan", h.note],
                  ["Dicatat oleh", h.author],
                  ["Waktu pencatatan", fmtCompact(h.at)],
                ],
              }))}
            />
          ) : (
            <Empty
              title="Belum ada perubahan status"
              text="Pengajuan masih berada pada status awal pendaftaran."
            />
          )}
        </Modal>
      )}

      {/* ADD MODAL */}
      {modal === "add" && (
        <Modal
          title="Tambah Pengajuan Administratif"
          onClose={() => setModal(null)}
        >
          <form onSubmit={add}>
            <Field label="Kategori Pengajuan">
              <Select name="category" defaultValue={category}>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Nomor Pengajuan">
              <Input
                name="nomor"
                required
                placeholder="Contoh: PENG/2026/001"
              />
            </Field>
            <Field label="Nama Pegawai (Pencarian NIP/Nama)">
              <SearchableSelect
                value={formEmployeeId}
                onChange={setFormEmployeeId}
                options={employeeOptions}
                placeholder="Pilih pegawai..."
              />
            </Field>
            <div className="form-grid">
              <Field label="Tanggal Pengajuan">
                <Input
                  type="date"
                  name="tanggal"
                  defaultValue={nowLocal().slice(0, 10)}
                  required
                />
              </Field>
              <Field label="Status Awal">
                <Select name="status" defaultValue="Pending">
                  <option value="Pending">Pending</option>
                  <option value="Sirkulir Ajuan ke YPT">
                    Sirkulir Ajuan ke YPT
                  </option>
                  <option value="Closed">Closed</option>
                </Select>
              </Field>
            </div>
            <Field label="Catatan">
              <Textarea
                name="note"
                placeholder="Keterangan pengajuan atau nomor surat..."
              />
            </Field>
            <FormActions close={() => setModal(null)} />
          </form>
        </Modal>
      )}

      {/* STATUS MODAL */}
      {modal === "status" && selected && (
        <Modal
          title="Pembaruan Status Pengajuan"
          onClose={() => setModal(null)}
        >
          <form onSubmit={update}>
            <QuickIntro current={selected.status} type="status pengajuan" />
            <Field label="Status Baru">
              <Select name="status" defaultValue={selected.status}>
                <option value="Pending">Pending</option>
                <option value="Sirkulir Ajuan ke YPT">
                  Sirkulir Ajuan ke YPT
                </option>
                <option value="Closed">Closed</option>
              </Select>
            </Field>
            <Field label="Catatan Perubahan Status">
              <Textarea
                name="note"
                required
                placeholder="Tuliskan nomor memo pengiriman ke YPT atau dasar penutupan berkas..."
              />
            </Field>
            <FormActions close={() => setModal(null)} />
          </form>
        </Modal>
      )}
    </>
  )
}

// ============================================================================
// KELOLA AKUN PENGGUNA (KHUSUS admin@univ.ac.id)
// ============================================================================

function AccountManagerPage({
  actor,
  onActorUpdated,
  notify,
}: {
  actor: UserProfile
  onActorUpdated: (u: UserProfile) => void
  notify: (msg: string, type?: "success" | "error" | "info") => void
}) {
  const [users, setUsers] = useState<UserProfile[]>([])
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null)
  const [editTarget, setEditTarget] = useState<UserProfile | null>(null)

  const [email, setEmail] = useState("")
  const [fullName, setFullName] = useState("")
  const [picShortName, setPicShortName] = useState("")
  const [phone, setPhone] = useState("")
  const [role, setRole] = useState<Role>("Superadmin")
  const [isDrafter, setIsDrafter] = useState(true)
  const [isActive, setIsActive] = useState(true)
  const [password, setPassword] = useState("")

  const loadUsers = async () => {
    setLoading(true)
    const { users: list, error } = await fetchManagedUsers(actor.id, actor.email)
    if (error) notify(error, "error")
    setUsers(list)
    setLoading(false)
  }

  useEffect(() => {
    loadUsers()
  }, [actor.id, actor.email])

  const filteredUsers = users.filter((u) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      u.fullName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q) ||
      (u.picShortName || "").toLowerCase().includes(q)
    )
  })

  const openCreate = () => {
    setEditTarget(null)
    setEmail("")
    setFullName("")
    setPicShortName("")
    setPhone("")
    setRole("Superadmin")
    setIsDrafter(true)
    setIsActive(true)
    setPassword("")
    setModalMode("create")
  }

  const openEdit = (u: UserProfile) => {
    setEditTarget(u)
    setEmail(u.email)
    setFullName(u.fullName)
    setPicShortName(u.picShortName || "")
    setPhone(u.phone || "")
    setRole(u.role)
    setIsDrafter(Boolean(u.isDrafter))
    setIsActive(u.isActive !== false)
    setPassword("")
    setModalMode("edit")
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    if (modalMode === "create") {
      const res = await createManagedUser(actor.id, {
        actorEmail: actor.email,
        email,
        fullName,
        picShortName,
        phone,
        role,
        password,
        isDrafter,
      })
      setSaving(false)
      if (res.error || !res.user) {
        notify(res.error || "Gagal menambah akun.", "error")
        return
      }
      notify(`Akun ${res.user.fullName} berhasil ditambahkan.`, "success")
      setModalMode(null)
      loadUsers()
      return
    }

    if (modalMode === "edit" && editTarget) {
      const res = await updateManagedUser(actor.id, editTarget.id, {
        actorEmail: actor.email,
        fullName,
        picShortName,
        phone,
        role,
        isDrafter,
        isActive,
        newPassword: password || undefined,
      })
      setSaving(false)
      if (res.error || !res.user) {
        notify(res.error || "Gagal menyimpan perubahan.", "error")
        return
      }
      if (
        res.user.id === actor.id ||
        res.user.email.toLowerCase() === actor.email.toLowerCase()
      ) {
        onActorUpdated(res.user)
      }
      notify(`Akun ${res.user.fullName} berhasil diperbarui.`, "success")
      setModalMode(null)
      loadUsers()
    }
  }

  return (
    <>
      <PageHead
        page="akun"
        action={
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <Button
              variant="secondary"
              icon="clock"
              onClick={loadUsers}
              disabled={loading}
            >
              Muat Ulang
            </Button>
            <Button icon="plus" onClick={openCreate}>
              Tambah Akun Baru
            </Button>
          </div>
        }
      />

      <Filters
        search={search}
        setSearch={setSearch}
        clear={() => setSearch("")}
      />

      <Card className="table-card">
        <SectionHead
          title="Daftar Akun Pengguna"
          subtitle={`${filteredUsers.length} dari ${users.length} akun terdaftar di Neon Postgres`}
        />

        {loading ? (
          <div style={{ padding: "40px", textAlign: "center" }}>
            <Spinner />
          </div>
        ) : filteredUsers.length === 0 ? (
          <Empty
            title="Belum ada data akun"
            text="Tambahkan akun anggota baru atau klik Muat Ulang untuk menyegarkan daftar."
          />
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Pengguna</th>
                  <th>Email Login</th>
                  <th>Peran Akses</th>
                  <th>WhatsApp</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => {
                  const initials = getAvatarInitials(u.fullName)
                  const isMaster = u.email.toLowerCase() === "admin@univ.ac.id"
                  return (
                    <tr key={u.id}>
                      <td>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                          }}
                        >
                          <span
                            className="avatar"
                            style={{
                              width: "32px",
                              height: "32px",
                              fontSize: "11px",
                              flexShrink: 0,
                              background: isMaster
                                ? "rgba(139, 92, 246, 0.14)"
                                : u.role === "Superadmin"
                                  ? "rgba(14, 165, 233, 0.14)"
                                  : "var(--primary-soft)",
                              color: isMaster
                                ? "#7c3aed"
                                : u.role === "Superadmin"
                                  ? "#0284c7"
                                  : "var(--primary)",
                            }}
                          >
                            {initials}
                          </span>
                          <div>
                            <strong>{u.fullName}</strong>
                            {u.picShortName && (
                              <small
                                style={{
                                  display: "block",
                                  color: "var(--muted)",
                                }}
                              >
                                Alias PIC: {u.picShortName}
                              </small>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <span style={{ color: "var(--text)" }}>{u.email}</span>
                      </td>
                      <td>
                        <Badge tone={u.role === "Superadmin" ? "accent" : "info"}>
                          {u.role}
                        </Badge>
                      </td>
                      <td>{u.phone || "-"}</td>
                      <td>
                        <Badge tone={u.isActive !== false ? "success" : "danger"}>
                          {u.isActive !== false ? "Aktif" : "Non-Aktif"}
                        </Badge>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="table-action"
                          onClick={() => openEdit(u)}
                        >
                          <Icon name="edit" />
                          <span>Ubah</span>
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {modalMode && (
        <Modal
          title={
            modalMode === "create"
              ? "Tambah Akun Anggota Baru"
              : `Ubah Akun · ${editTarget?.email}`
          }
          onClose={() => setModalMode(null)}
        >
          <form className="form-stack" onSubmit={handleSubmit}>
            {modalMode === "create" && (
              <Field label="Email Login" hint="Contoh: staf@univ.ac.id">
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@univ.ac.id"
                />
              </Field>
            )}
            <Field label="Nama Tampilan">
              <Input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Contoh: Wiwin Ratna"
              />
            </Field>
            <div className="form-grid">
              <Field label="Nama Panggilan / PIC (Opsional)">
                <Input
                  value={picShortName}
                  onChange={(e) => setPicShortName(e.target.value)}
                  placeholder="Contoh: Mba Wiwin"
                />
              </Field>
              <Field label="Nomor WhatsApp (Opsional)">
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0812..."
                />
              </Field>
            </div>
            <div className="form-grid">
              <Field label="Peran Akses">
                <Select
                  value={role}
                  onChange={(e) => setRole(e.target.value as Role)}
                >
                  <option value="Superadmin">Superadmin (Admin/Drafter)</option>
                  <option value="Kaur">Kaur</option>
                  <option value="Kabag">Kabag</option>
                  <option value="Direktur Karir dan Pengembangan Alumni">
                    Direktur Karir dan Pengembangan Alumni
                  </option>
                </Select>
              </Field>
              <Field
                label={
                  modalMode === "create"
                    ? "Kata Sandi Awal"
                    : "Kata Sandi Baru (Opsional)"
                }
                hint={
                  modalMode === "edit"
                    ? "Kosongkan jika tidak ingin mengganti sandi"
                    : "Minimal 6 karakter"
                }
              >
                <Input
                  type="password"
                  required={modalMode === "create"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={modalMode === "edit" ? "••••••••" : "Min. 6 karakter"}
                />
              </Field>
            </div>
            {modalMode === "edit" && editTarget?.email !== "admin@univ.ac.id" && (
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "12px",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                <span>Akun aktif (dapat masuk ke sistem)</span>
              </label>
            )}
            <FormActions
              close={() => setModalMode(null)}
              submitLabel={saving ? "Menyimpan..." : "Simpan Akun"}
            />
          </form>
        </Modal>
      )}
    </>
  )
}

// ============================================================================
// ADMIN: PEGAWAI, REFERENSI SOTK, AUDIT LOG & PENGATURAN
// ============================================================================

function AdminPage({
  page,
  employees,
  setEmployees,
  sotkPositions,
  setSotkPositions,
  activities,
  ba,
  ris,
  requests,
  go,
  log,
  notify,
}: {
  page: Page
  employees: Employee[]
  setEmployees: (e: Employee[]) => void
  sotkPositions: SOTKPosition[]
  setSotkPositions: (s: SOTKPosition[]) => void
  activities: Activity[]
  ba: BA[]
  ris: RIS[]
  requests: Request[]
  go: (p: Page, filter?: string) => void
  log: (action: string, target: string, description: string) => void
  notify: (msg: string, type?: "success" | "error" | "info") => void
}) {
  const [search, setSearch] = useState("")
  const [modal, setModal] = useState(false)
  const [editEmployee, setEditEmployee] = useState<Employee | null>(null)
  const [selectedRelEmployee, setSelectedRelEmployee] =
    useState<Employee | null>(null)

  // SOTK modal states
  const [editPosition, setEditPosition] = useState<SOTKPosition | null>(null)
  const [posModal, setPosModal] = useState(false)

  // 1. DATA REFERENSI SOTK
  if (page === "referensi") {
    const filteredPositions = sotkPositions.filter(
      (p) =>
        p.nama.toLowerCase().includes(search.toLowerCase()) ||
        p.unit.toLowerCase().includes(search.toLowerCase()) ||
        p.kode.toLowerCase().includes(search.toLowerCase()),
    )

    const savePosition = (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      const f = new FormData(e.currentTarget)
      const nama = String(f.get("nama")).trim()
      const kode = String(f.get("kode")).trim()
      const unit = String(f.get("unit")).trim()

      if (editPosition) {
        const updated: SOTKPosition = {
          ...editPosition,
          nama,
          kode,
          unit,
        }
        const next = sotkPositions.map((p) =>
          p.id === editPosition.id ? updated : p,
        )
        setSotkPositions(next)
        syncSOTKPositions(next, updated)
        log("Mengubah Posisi SOTK", nama, `Pembaruan data SOTK ${kode}.`)
        notify("Posisi SOTK berhasil diperbarui.", "success")
      } else {
        if (
          sotkPositions.some((p) => p.nama.toLowerCase() === nama.toLowerCase())
        ) {
          notify("Posisi dengan nama tersebut sudah ada.", "error")
          return
        }
        const created: SOTKPosition = {
          id: crypto.randomUUID(),
          kode:
            kode || `POS-${String(sotkPositions.length + 1).padStart(3, "0")}`,
          nama,
          unit,
          isActive: true,
        }
        const next = [created, ...sotkPositions]
        setSotkPositions(next)
        syncSOTKPositions(next, created)
        log("Menambah Posisi SOTK", nama, `Menambahkan posisi ${kode}.`)
        notify("Posisi SOTK baru berhasil ditambahkan.", "success")
      }
      setPosModal(false)
      setEditPosition(null)
    }

    const resetToOfficial63 = () => {
      setSotkPositions(INITIAL_SOTK_POSITIONS)
      syncSOTKPositions(INITIAL_SOTK_POSITIONS)
      log(
        "Memuat Referensi SOTK Resmi",
        "Master SOTK",
        "Mengimpor 63 posisi resmi SOTK.",
      )
      notify("Berhasil memuat 63 posisi resmi SOTK.", "success")
    }

    return (
      <>
        <PageHead
          page={page}
          action={
            <div style={{ display: "flex", gap: "8px" }}>
              <Button
                variant="secondary"
                icon="layers"
                onClick={resetToOfficial63}
              >
                Muat 63 Posisi Resmi
              </Button>
              <Button
                icon="plus"
                onClick={() => {
                  setEditPosition(null)
                  setPosModal(true)
                }}
              >
                Tambah Posisi SOTK
              </Button>
            </div>
          }
        />
        <Filters
          search={search}
          setSearch={setSearch}
          clear={() => setSearch("")}
        />
        <Card className="table-card">
          <SectionHead
            title="Daftar Referensi Posisi SOTK"
            subtitle={`${filteredPositions.length} dari ${sotkPositions.length} posisi resmi terdaftar`}
          />
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama Posisi</th>
                  <th>Unit / Bidang</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredPositions.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.kode}</strong>
                    </td>
                    <td>
                      <strong>{p.nama}</strong>
                    </td>
                    <td>{p.unit}</td>
                    <td>
                      <Badge tone={p.isActive ? "success" : "neutral"}>
                        {p.isActive ? "Aktif" : "Non-Aktif"}
                      </Badge>
                    </td>
                    <td>
                      <button
                        className="table-action"
                        onClick={() => {
                          setEditPosition(p)
                          setPosModal(true)
                        }}
                      >
                        <Icon name="edit" />
                        Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {posModal && (
          <Modal
            title={editPosition ? "Edit Posisi SOTK" : "Tambah Posisi SOTK"}
            onClose={() => {
              setPosModal(false)
              setEditPosition(null)
            }}
          >
            <form onSubmit={savePosition}>
              <Field label="Kode Posisi">
                <Input
                  name="kode"
                  defaultValue={
                    editPosition?.kode ||
                    `POS-${String(sotkPositions.length + 1).padStart(3, "0")}`
                  }
                  required
                />
              </Field>
              <Field label="Nama Posisi SOTK">
                <Input
                  name="nama"
                  defaultValue={editPosition?.nama || ""}
                  placeholder="Contoh: Kepala Bagian Layanan SDM"
                  required
                />
              </Field>
              <Field label="Unit / Direktorat / Fakultas">
                <Input
                  name="unit"
                  defaultValue={editPosition?.unit || ""}
                  placeholder="Contoh: Direktorat SDM"
                  required
                />
              </Field>
              <FormActions
                close={() => {
                  setPosModal(false)
                  setEditPosition(null)
                }}
              />
            </form>
          </Modal>
        )}
      </>
    )
  }

  // 2. RIWAYAT AKTIVITAS / AUDIT LOG
  if (page === "aktivitas") {
    const filteredActivities = activities.filter((a) =>
      `${a.user} ${a.action} ${a.target} ${a.description}`
        .toLowerCase()
        .includes(search.toLowerCase()),
    )

    return (
      <>
        <PageHead page={page} />
        <Filters
          search={search}
          setSearch={setSearch}
          clear={() => setSearch("")}
        />
        <Card>
          <SectionHead
            title="Catatan Audit Keamanan & Perubahan Data"
            subtitle="Audit log bersifat permanen dan tidak dapat diubah oleh pengguna mana pun"
          />
          <div className="activity-table">
            <div className="activity-row activity-header">
              <span>Pengguna</span>
              <span>Tindakan</span>
              <span>Target</span>
              <span>Waktu (WIB)</span>
              <span>Deskripsi Lengkap</span>
            </div>
            {filteredActivities.length ? (
              filteredActivities.map((a) => (
                <div className="activity-row" key={a.id}>
                  <span>
                    <strong>{a.user}</strong>
                    {a.role && (
                      <small style={{ color: "var(--muted)" }}>{a.role}</small>
                    )}
                  </span>
                  <span>{a.action}</span>
                  <span>
                    <Badge tone="neutral">{a.target}</Badge>
                  </span>
                  <span>{fmt(a.at)}</span>
                  <span>{a.description}</span>
                </div>
              ))
            ) : (
              <Empty
                title="Tidak ada catatan aktivitas"
                text="Aktivitas perubahan dokumen akan tercatat secara otomatis di sini."
              />
            )}
          </div>
        </Card>
      </>
    )
  }

  // 3. DATA PEGAWAI (DEFAULT FOR ADMIN)
  const filteredEmployees = employees.filter((e) =>
    `${e.nama} ${e.nip} ${e.loker} ${e.unit}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  )

  const saveEmployee = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const nama = String(f.get("nama")).trim()
    const nip = String(f.get("nip")).trim()
    const loker = String(f.get("loker")).trim()
    const unit = String(f.get("unit")).trim()
    const jabatan = String(f.get("jabatan") || "").trim()

    if (editEmployee) {
      const updated: Employee = {
        ...editEmployee,
        nama,
        nip,
        loker,
        unit,
        jabatan: jabatan || undefined,
      }
      const next = employees.map((x) =>
        x.id === editEmployee.id ? updated : x,
      )
      setEmployees(next)
      syncEmployees(next, updated)
      log("Mengubah data pegawai", nama, `Pembaruan data pegawai NIP ${nip}.`)
      notify("Data pegawai berhasil diperbarui.", "success")
    } else {
      if (employees.some((x) => x.nip === nip)) {
        notify("NIP tersebut sudah terdaftar. NIP harus unik.", "error")
        return
      }
      const created: Employee = {
        id: crypto.randomUUID(),
        nama,
        nip,
        loker,
        unit,
        jabatan: jabatan || undefined,
      }
      const next = [created, ...employees]
      setEmployees(next)
      syncEmployees(next, created)
      log("Menambah pegawai baru", nama, `Pendaftaran pegawai NIP ${nip}.`)
      notify("Pegawai baru berhasil ditambahkan.", "success")
    }
    setModal(false)
    setEditEmployee(null)
  }

  return (
    <>
      <PageHead
        page={page}
        action={
          <Button
            icon="plus"
            onClick={() => {
              setEditEmployee(null)
              setModal(true)
            }}
          >
            Tambah Pegawai
          </Button>
        }
      />
      <Filters
        search={search}
        setSearch={setSearch}
        clear={() => setSearch("")}
      />
      <Card className="table-card">
        <SectionHead
          title="Daftar Pegawai"
          subtitle={`${filteredEmployees.length} pegawai terdaftar`}
        />
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Nama Pegawai</th>
                <th>NIP</th>
                <th>Loker</th>
                <th>Unit / Fakultas</th>
                <th>Jabatan</th>
                <th>Dokumen Terkait</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.map((e) => {
                const baCount = ba.filter((b) =>
                  docEmpIds(b).includes(e.id),
                ).length
                const risCount = ris.filter((r) =>
                  docEmpIds(r).includes(e.id),
                ).length
                const reqCount = requests.filter(
                  (p) => p.employeeId === e.id,
                ).length
                const totalDocs = baCount + risCount + reqCount

                return (
                  <tr key={e.id}>
                    <td>
                      <strong>{e.nama}</strong>
                    </td>
                    <td>{e.nip}</td>
                    <td>{e.loker}</td>
                    <td>{e.unit}</td>
                    <td>{e.jabatan || "-"}</td>
                    <td>
                      <button
                        className="table-action"
                        onClick={() => setSelectedRelEmployee(e)}
                      >
                        <Badge tone={totalDocs ? "accent" : "neutral"}>
                          {totalDocs} Dokumen
                        </Badge>
                      </button>
                    </td>
                    <td>
                      <button
                        className="table-action"
                        onClick={() => {
                          setEditEmployee(e)
                          setModal(true)
                        }}
                      >
                        <Icon name="edit" />
                        Edit
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* MODAL TAMBAH / EDIT PEGAWAI */}
      {modal && (
        <Modal
          title={editEmployee ? "Edit Data Pegawai" : "Tambah Pegawai Baru"}
          onClose={() => {
            setModal(false)
            setEditEmployee(null)
          }}
        >
          <form onSubmit={saveEmployee}>
            <Field label="Nama Lengkap Pegawai">
              <Input
                name="nama"
                defaultValue={editEmployee?.nama || ""}
                placeholder="Contoh: Dr. Ir. Budi Santoso, M.T."
                required
              />
            </Field>
            <Field
              label="Nomor Induk Pegawai (NIP)"
              hint="NIP wajib unik dan tidak boleh ganda"
            >
              <Input
                name="nip"
                defaultValue={editEmployee?.nip || ""}
                placeholder="Contoh: 198205142008121001"
                required
              />
            </Field>
            <div className="form-grid">
              <Field label="Loker">
                <Input
                  name="loker"
                  defaultValue={editEmployee?.loker || ""}
                  placeholder="Contoh: Kampus Utama"
                  required
                />
              </Field>
              <Field label="Unit / Fakultas">
                <Input
                  name="unit"
                  defaultValue={editEmployee?.unit || ""}
                  placeholder="Contoh: Fakultas Informatika"
                  required
                />
              </Field>
            </div>
            <Field label="Jabatan (Opsional)">
              <Input
                name="jabatan"
                defaultValue={editEmployee?.jabatan || ""}
                placeholder="Contoh: Dosen Lektor Kepala"
              />
            </Field>
            <FormActions
              close={() => {
                setModal(false)
                setEditEmployee(null)
              }}
            />
          </form>
        </Modal>
      )}

      {/* MODAL RELASI DOKUMEN PEGAWAI */}
      {selectedRelEmployee && (
        <Modal
          title={`Dokumen Terkait · ${selectedRelEmployee.nama}`}
          wide
          onClose={() => setSelectedRelEmployee(null)}
        >
          {/* HERO SUMMARY CARD */}
          {(() => {
            const empBA = ba.filter((b) =>
              docEmpIds(b).includes(selectedRelEmployee.id),
            )
            const empRIS = ris.filter((r) =>
              docEmpIds(r).includes(selectedRelEmployee.id),
            )
            const empReq = requests.filter(
              (p) => p.employeeId === selectedRelEmployee.id,
            )
            return (
              <div className="detail-hero-card">
                <div className="detail-hero-left">
                  <span className="eyebrow" style={{ marginBottom: 4 }}>
                    PEGAWAI UNIVERSITAS
                  </span>
                  <strong
                    style={{
                      fontSize: 16,
                      fontWeight: 700,
                      lineHeight: 1.35,
                      marginBottom: 4,
                    }}
                  >
                    {selectedRelEmployee.nama}
                  </strong>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={{ fontSize: 10, color: "var(--muted)" }}>
                      NIP:{" "}
                      <strong style={{ color: "var(--text)" }}>
                        {selectedRelEmployee.nip}
                      </strong>
                    </span>
                    <span style={{ fontSize: 10, color: "var(--muted)" }}>
                      Unit:{" "}
                      <strong style={{ color: "var(--text)" }}>
                        {selectedRelEmployee.unit}
                      </strong>
                    </span>
                    <span style={{ fontSize: 10, color: "var(--muted)" }}>
                      Loker:{" "}
                      <strong style={{ color: "var(--text)" }}>
                        {selectedRelEmployee.loker}
                      </strong>
                    </span>
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-end",
                    gap: 5,
                    flexShrink: 0,
                  }}
                >
                  <span
                    style={{
                      fontSize: 9,
                      color: "var(--muted)",
                      textTransform: "uppercase",
                      letterSpacing: "0.5px",
                    }}
                  >
                    Total Dokumen Terkait
                  </span>
                  <div
                    style={{
                      display: "flex",
                      gap: 6,
                      flexWrap: "wrap",
                      justifyContent: "flex-end",
                    }}
                  >
                    <Badge tone="accent">{empBA.length} Berita Acara</Badge>
                    <Badge tone="info">{empRIS.length} RIS/SK</Badge>
                    <Badge tone="neutral">{empReq.length} Pengajuan</Badge>
                  </div>
                </div>
              </div>
            )
          })()}

          <div className="detail-section" style={{ marginBottom: 12 }}>
            <div className="detail-section-title">
              Dokumen Berita Acara (BA)
            </div>
            {ba.filter((b) => docEmpIds(b).includes(selectedRelEmployee.id))
              .length ? (
              <div className="attention-list">
                {ba
                  .filter((b) => docEmpIds(b).includes(selectedRelEmployee.id))
                  .map((b) => (
                    <button
                      key={b.id}
                      onClick={() => {
                        setSelectedRelEmployee(null)
                        go("ba", b.id)
                      }}
                    >
                      <span className="attention-icon">
                        <Icon name="file" />
                      </span>
                      <span>
                        <strong>{b.nomor}</strong>
                        <small>
                          {b.nde} · Posisi: {b.handling.at(-1)?.posisi}
                        </small>
                      </span>
                      <Badge tone={statusTone(b.continuation)}>
                        {b.continuation}
                      </Badge>
                      <Icon name="chevron" />
                    </button>
                  ))}
              </div>
            ) : (
              <Empty
                title="Tidak ada BA"
                text="Pegawai ini belum memiliki dokumen Berita Acara."
              />
            )}
          </div>

          <div className="detail-section" style={{ marginBottom: 12 }}>
            <div className="detail-section-title">Dokumen RIS/SK</div>
            {ris.filter((r) => docEmpIds(r).includes(selectedRelEmployee.id))
              .length ? (
              <div className="attention-list">
                {ris
                  .filter((r) => docEmpIds(r).includes(selectedRelEmployee.id))
                  .map((r) => (
                    <button
                      key={r.id}
                      onClick={() => {
                        setSelectedRelEmployee(null)
                        go("ris", r.id)
                      }}
                    >
                      <span className="attention-icon gold">
                        <Icon name="layers" />
                      </span>
                      <span>
                        <strong>{r.nomor}</strong>
                        <small>
                          {getRISCategory(r)} · {currentStage(r).nama}
                        </small>
                      </span>
                      <Badge tone="info">{currentStage(r).nama}</Badge>
                      <Icon name="chevron" />
                    </button>
                  ))}
              </div>
            ) : (
              <Empty
                title="Tidak ada RIS/SK"
                text="Pegawai ini belum memiliki dokumen RIS/SK."
              />
            )}
          </div>

          <div className="detail-section">
            <div className="detail-section-title">Pengajuan Lainnya</div>
            {requests.filter((p) => p.employeeId === selectedRelEmployee.id)
              .length ? (
              <div className="attention-list">
                {requests
                  .filter((p) => p.employeeId === selectedRelEmployee.id)
                  .map((p) => (
                    <button
                      key={p.id}
                      onClick={() => {
                        setSelectedRelEmployee(null)
                        go("pengajuan", p.id)
                      }}
                    >
                      <span className="attention-icon">
                        <Icon name="inbox" />
                      </span>
                      <span>
                        <strong>{p.nomor}</strong>
                        <small>{p.category}</small>
                      </span>
                      <Badge tone={statusTone(p.status)}>{p.status}</Badge>
                      <Icon name="chevron" />
                    </button>
                  ))}
              </div>
            ) : (
              <Empty
                title="Tidak ada pengajuan"
                text="Pegawai ini belum memiliki pengajuan administratif."
              />
            )}
          </div>
        </Modal>
      )}
    </>
  )
}

// ============================================================================
// MAIN APPLICATION COMPONENT
// ============================================================================

export default function App() {
  const [sessionUser, setSessionUser] = useState<UserProfile | null>(null)
  const [loadingSession, setLoadingSession] = useState(true)
  const [page, setPage] = useState<Page>("ringkasan")
  const [filter, setFilter] = useState("")

  // Datasets
  const [ba, setBa] = useState<BA[]>([])
  const [ris, setRis] = useState<RIS[]>([])
  const [requests, setRequests] = useState<Request[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [sotkPositions, setSotkPositions] = useState<SOTKPosition[]>([])
  const [activities, setActivities] = useState<Activity[]>([])

  // Profile edit modal (Ubah Nama & Profil sendiri)
  const [profileModal, setProfileModal] = useState(false)
  const [profileNameInput, setProfileNameInput] = useState("")
  const [profilePhoneInput, setProfilePhoneInput] = useState("")
  const [profilePasswordInput, setProfilePasswordInput] = useState("")
  const [savingProfile, setSavingProfile] = useState(false)

  const openProfileModal = () => {
    if (!sessionUser) return
    setProfileNameInput(sessionUser.fullName)
    setProfilePhoneInput(sessionUser.phone || "")
    setProfilePasswordInput("")
    setProfileModal(true)
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!sessionUser) return
    setSavingProfile(true)
    const res = await updateMyProfile({
      userId: sessionUser.id,
      email: sessionUser.email,
      fullName: profileNameInput,
      phone: profilePhoneInput || undefined,
      newPassword: profilePasswordInput || undefined,
    })
    setSavingProfile(false)
    if (res.error || !res.user) {
      notify(res.error || "Gagal menyimpan profil.", "error")
      return
    }
    setSessionUser(res.user)
    setProfileModal(false)
    notify("Nama dan profil berhasil diperbarui.", "success")
  }

  // Toast notification
  const [toast, setToast] = useState<{
    msg: string
    type: "success" | "error" | "info"
  } | null>(null)

  const notify = (
    msg: string,
    type: "success" | "error" | "info" = "success",
  ) => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3500)
  }

  // Restore session and load datasets
  useEffect(() => {
    async function init() {
      try {
        const restored = await restoreSession()
        if (restored) {
          setSessionUser(restored)
        }
        const data = await loadInitialDatasets()
        setBa(data.baList)
        setRis(data.risList)
        setRequests(data.requests)
        setEmployees(data.employees)
        setSotkPositions(data.sotkPositions)
        setActivities(data.activities)
      } catch (err) {
        console.error("Initialization error:", err)
      } finally {
        setLoadingSession(false)
      }
    }
    init()
  }, [])

  const isAdmin = sessionUser?.role === "Superadmin"

  const [detailOrigin, setDetailOrigin] = useState<Page | null>(null)

  const go = (p: Page, f = "") => {
    setPage((prev) => {
      const openingDocFromDashboard =
        prev === "ringkasan" &&
        Boolean(f) &&
        ((p === "ba" && ba.some((x) => x.id === f)) ||
          (p === "ris" && ris.some((x) => x.id === f)))
      setDetailOrigin(openingDocFromDashboard ? "ringkasan" : null)
      return p
    })
    setFilter(f)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const log = (action: string, target: string, description: string) => {
    const item: Activity = {
      id: crypto.randomUUID(),
      user: sessionUser?.email || "admin@instansi.ac.id",
      role: sessionUser?.role,
      action,
      target,
      description,
      at: new Date().toISOString(),
    }
    const next = [item, ...activities]
    setActivities(next)
    syncActivities(next, item)
  }

  const handleLogout = async () => {
    await logoutUser()
    setSessionUser(null)
    setPage("ringkasan")
    notify("Anda telah keluar dari sesi.", "info")
  }

  const quickAddEmployee = (input: {
    nama: string
    nip: string
    loker: string
    unit: string
  }): string | null => {
    const cleanNip = input.nip.trim()
    const cleanNama = input.nama.trim()
    if (!cleanNip || !cleanNama) return null
    const existing = employees.find((e) => e.nip === cleanNip)
    if (existing) {
      notify(`NIP ${cleanNip} sudah terdaftar (${existing.nama}).`, "info")
      return existing.id
    }
    const created: Employee = {
      id: crypto.randomUUID(),
      nama: cleanNama,
      nip: cleanNip,
      loker: input.loker.trim() || "Direktorat SDM",
      unit: input.unit.trim() || "Telkom University",
    }
    const next = [created, ...employees]
    setEmployees(next)
    syncEmployees(next, created)
    log(
      "Menambah Pegawai (Input Cepat)",
      created.nama,
      `Menambahkan pegawai baru ${created.nama} (${created.nip}).`,
    )
    notify(`Pegawai ${created.nama} ditambahkan ke Data Pegawai.`, "success")
    return created.id
  }

  const visibleBa = useMemo(() => {
    const isKaurUser =
      sessionUser?.role === "Kaur" || sessionUser?.email?.includes("kaur")
    if (isKaurUser) return ba
    const isAulUser =
      sessionUser?.email === "admin@univ.ac.id" ||
      sessionUser?.fullName?.includes("Mba Aul") ||
      sessionUser?.fullName?.includes("Aulia")
    const isWahyuUser =
      sessionUser?.email?.includes("wahyu") ||
      sessionUser?.fullName?.includes("Wahyu")
    if (isAulUser) return ba.filter((r) => r.picName === "Mba Aul" || !r.picName)
    if (isWahyuUser) return ba.filter((r) => r.picName === "Mas Wahyu")
    return ba
  }, [ba, sessionUser])

  const content = useMemo(() => {
    if (!sessionUser) return null

    if (page === "ringkasan") {
      return (
        <Dashboard
          ba={visibleBa}
          ris={ris}
          requests={requests}
          employees={employees}
          sotkPositions={sotkPositions}
          go={go}
          isAdmin={isAdmin}
        />
      )
    }
    if (page === "ba") {
      return (
        <BAPage
          records={ba}
          setRecords={setBa}
          employees={employees}
          sotkPositions={sotkPositions}
          isAdmin={isAdmin}
          user={sessionUser}
          initialFilter={filter}
          log={log}
          notify={notify}
          onQuickAddEmployee={quickAddEmployee}
          onCloseDetail={
            detailOrigin
              ? () => {
                  const target = detailOrigin
                  setDetailOrigin(null)
                  setFilter("")
                  setPage(target)
                }
              : undefined
          }
        />
      )
    }
    if (page === "ris") {
      return (
        <RISPage
          records={ris}
          setRecords={setRis}
          employees={employees}
          ba={visibleBa}
          isAdmin={isAdmin}
          initialFilter={filter}
          log={log}
          notify={notify}
          onQuickAddEmployee={quickAddEmployee}
          onCloseDetail={
            detailOrigin
              ? () => {
                  const target = detailOrigin
                  setDetailOrigin(null)
                  setFilter("")
                  setPage(target)
                }
              : undefined
          }
        />
      )
    }
    if (page === "pengajuan") {
      return (
        <RequestPage
          records={requests}
          setRecords={setRequests}
          employees={employees}
          isAdmin={isAdmin}
          initialFilter={filter}
          log={log}
          notify={notify}
        />
      )
    }

    // Role-protected admin pages
    if (!isAdmin) {
      return (
        <Dashboard
          ba={ba}
          ris={ris}
          requests={requests}
          employees={employees}
          sotkPositions={sotkPositions}
          go={go}
          isAdmin={false}
        />
      )
    }

    if (page === "akun" && sessionUser.email.toLowerCase() === "admin@univ.ac.id") {
      return (
        <AccountManagerPage
          actor={sessionUser}
          onActorUpdated={(updated) => setSessionUser(updated)}
          notify={notify}
        />
      )
    }

    return (
      <AdminPage
        page={page}
        employees={employees}
        setEmployees={setEmployees}
        sotkPositions={sotkPositions}
        setSotkPositions={setSotkPositions}
        activities={activities}
        ba={ba}
        ris={ris}
        requests={requests}
        go={go}
        log={log}
        notify={notify}
      />
    )
  }, [
    sessionUser,
    page,
    filter,
    ba,
    visibleBa,
    ris,
    requests,
    employees,
    sotkPositions,
    activities,
    isAdmin,
    detailOrigin,
  ])

  if (loadingSession) {
    return (
      <div
        style={{
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "var(--bg)",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <img
            src="/logo-pantau.png"
            alt="Pantau"
            style={{
              height: 44,
              width: "auto",
              margin: "0 auto 14px",
              display: "block",
            }}
          />
          <p style={{ fontWeight: 500, color: "var(--text)" }}>
            Memuat Monitoring Dokumen & Penugasan NDE...
          </p>
        </div>
      </div>
    )
  }

  if (!sessionUser) {
    return (
      <Login
        onLogin={(user) => {
          setSessionUser(user)
          notify(`Selamat datang, ${user.fullName}!`, "success")
        }}
      />
    )
  }

  return (
    <div className="app">
      <AppHeader
        page={page}
        setPage={go}
        user={sessionUser}
        onEditProfile={openProfileModal}
        logout={handleLogout}
      />
      <main className="main-content">{content}</main>

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        page={page}
        setPage={go}
        user={sessionUser}
        onEditProfile={openProfileModal}
        logout={handleLogout}
      />

      {profileModal && (
        <Modal
          title="Ubah Nama &amp; Profil Akun"
          onClose={() => setProfileModal(false)}
        >
          <form className="form-stack" onSubmit={handleSaveProfile}>
            <Field label="Email Akun">
              <Input value={sessionUser.email} disabled />
            </Field>
            <Field
              label="Nama Tampilan"
              hint="Nama ini muncul di pojok kanan atas dan riwayat penugasan."
            >
              <Input
                required
                value={profileNameInput}
                onChange={(e) => setProfileNameInput(e.target.value)}
                placeholder="Contoh: Wiwin Ratna"
              />
            </Field>
            <Field label="Nomor WhatsApp (Opsional)">
              <Input
                value={profilePhoneInput}
                onChange={(e) => setProfilePhoneInput(e.target.value)}
                placeholder="0812..."
              />
            </Field>
            <Field
              label="Kata Sandi Baru (Opsional)"
              hint="Kosongkan jika tidak ingin mengganti kata sandi."
            >
              <Input
                type="password"
                value={profilePasswordInput}
                onChange={(e) => setProfilePasswordInput(e.target.value)}
                placeholder="••••••••"
              />
            </Field>
            <FormActions
              close={() => setProfileModal(false)}
              submitLabel={savingProfile ? "Menyimpan..." : "Simpan Perubahan"}
            />
          </form>
        </Modal>
      )}

      {/* Toast notifications container */}
      <div className="toast-region" aria-live="polite">
        {toast && (
          <div className={`toast-msg ${toast.type}`}>
            <Icon
              name={
                toast.type === "success"
                  ? "check"
                  : toast.type === "error"
                    ? "alert"
                    : "bell"
              }
              size={16}
            />
            <span>{toast.msg}</span>
          </div>
        )}
      </div>
    </div>
  )
}
