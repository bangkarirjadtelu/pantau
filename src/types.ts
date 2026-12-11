export type Role = "Superadmin" | "Kaur" | "Kabag" | "Direktur Karir dan Pengembangan Alumni"

export type Page = "ringkasan" | "ba" | "ris" | "pengajuan" | "pegawai" | "referensi" | "akun" | "aktivitas" | "pengaturan"

export type UserProfile = {
  id: string
  email: string
  fullName: string
  role: Role
  picShortName?: string
  phone?: string
  isDrafter?: boolean
  isActive?: boolean
  createdAt?: string
}

export type Employee = {
  id: string
  nama: string
  nip: string
  loker: string
  unit: string
  jabatan?: string
}

export type SOTKPosition = {
  id: string
  kode: string
  nama: string
  unit: string
  isActive: boolean
}

export type Handling = {
  id?: string
  posisi: string
  mulai: string
  selesai?: string
  catatan: string
  author: string
  recorded: string
}

export type BAContinuation = "Belum Diputuskan" | "Dilanjutkan ke RIS/SK" | "Tidak Dilanjutkan ke RIS/SK"

export type BA = {
  id: string
  nde: string
  nomor: string
  tanggalDisposisi?: string
  tanggalNDE?: string
  tanggalEksekusi?: string
  tanggalSubmit?: string
  tanggalTerbit?: string
  employeeId: string
  employeeIds?: string[]
  posisiUsulan: string
  tmt?: string
  jenis: string
  catatan: string
  continuation: BAContinuation
  decisionAt?: string
  decisionNote?: string
  risId?: string
  picName?: string
  picPhone?: string
  assignedBy?: string
  assignedAt?: string
  handling: Handling[]
  updated: string
}

export type StageHistory = {
  mulai: string
  selesai?: string
  catatan: string
  author: string
  recorded: string
  action?: string
}

export type Stage = {
  id?: string
  nama: string
  pihak: string
  mulai?: string
  selesai?: string
  persetujuan?: string
  catatan?: string
  author?: string
  recorded?: string
  history?: StageHistory[]
}

export const CAREER_MOVEMENT_CATEGORIES = [
  "Promosi",
  "Demosi",
  "Rotasi",
  "Pengangkatan",
  "Pemberhentian",
  "Pemberhentian & Pengangkatan",
  "Lintas Karir",
  "Pindah Homebase",
  "Lainnya",
] as const

export type CareerMovementCategory =
  | (typeof CAREER_MOVEMENT_CATEGORIES)[number]
  | string

export type RISCategory = CareerMovementCategory

export type RISWorkflow = "A" | "B"

export type RIS = {
  id: string
  nomor: string
  nde: string
  baId?: string
  employeeId: string
  employeeIds?: string[]
  workflow: RISWorkflow
  category?: RISCategory
  keputusan: string
  stages: Stage[]
  updated: string
}

export type RequestStatus = "Pending" | "Sirkulir Ajuan ke YPT" | "Closed"

export type RequestHistory = {
  from: RequestStatus
  to: RequestStatus
  note: string
  author: string
  at: string
}

export type Request = {
  id: string
  nomor: string
  category: string
  employeeId: string
  tanggal: string
  status: RequestStatus
  catatan: string
  updated: string
  history: RequestHistory[]
}

export type Activity = {
  id: string
  user: string
  role?: Role
  action: string
  target: string
  at: string
  description: string
}
