export interface DrafterPIC {
  id: string
  name: string
  fullName: string
  roleLabel: string
  phone: string
  avatar: string
  badgeTone: "accent" | "info"
}

export const DEFAULT_PICS: DrafterPIC[] = [
  {
    id: "aul",
    name: "Mba Aul",
    fullName: "Aulia Rahma (Mba Aul)",
    roleLabel: "Administrator Utama / Drafter 1",
    phone: "081234567890",
    avatar: "AR",
    badgeTone: "accent",
  },
  {
    id: "wahyu",
    name: "Mas Wahyu",
    fullName: "Wahyu Pratama (Mas Wahyu)",
    roleLabel: "Staf Drafter 2",
    phone: "089876543210",
    avatar: "WP",
    badgeTone: "info",
  },
]

export function cleanPhoneNumber(phone?: string): string {
  let cleaned = (phone || "").replace(/\D/g, "")
  if (cleaned.startsWith("0")) {
    cleaned = "62" + cleaned.slice(1)
  }
  return cleaned
}

export function buildWhatsAppTaskMessage(options: {
  picName: string
  nde: string
  employeeName: string
  nip?: string
  proposedPosition: string
  jenis: string
  catatan?: string
  assignedBy?: string
}): string {
  return `*PENUGASAN DRAF BERITA ACARA (BA)* 📋

Halo *${options.picName}*, ada penugasan pengerjaan draf BA baru dari *${options.assignedBy || "Kaur Pengembangan Karir"}*:

• *Nomor NDE*: ${options.nde}
• *Nama Pegawai*: ${options.employeeName}${options.nip ? ` (${options.nip})` : ""}
• *Jenis Pergerakan*: ${options.jenis}
• *Posisi Usulan*: ${options.proposedPosition}
${options.catatan ? `• *Instruksi Disposisi*: ${options.catatan}\n` : ""}
Mohon segera diproses penyusunan drafnya dan diperbarui posisi penanganannya di aplikasi *Pantau*. Terima kasih! 🙏

_Sistem Monitoring Dokumen & Pengajuan (Pantau)_`
}

export function buildWhatsAppTaskUrl(options: {
  phone?: string
  picName: string
  nde: string
  employeeName: string
  nip?: string
  proposedPosition: string
  jenis: string
  catatan?: string
  assignedBy?: string
}): string {
  const clean = cleanPhoneNumber(options.phone)
  const text = buildWhatsAppTaskMessage(options)
  return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`
}

export function buildWhatsAppReminderMessage(options: {
  picName: string
  nde: string
  employeeName: string
  currentPosition?: string
  nomorBA?: string
}): string {
  return `*PENGINGAT MONITORING DOKUMEN BA* ⏳

Halo *${options.picName}*, izin menanyakan perkembangan pengerjaan draf Berita Acara berikut:

• *Nomor NDE*: ${options.nde}
${options.nomorBA && options.nomorBA !== "Belum diisi" ? `• *Nomor BA*: ${options.nomorBA}\n` : ""}• *Nama Pegawai*: ${options.employeeName}
• *Posisi Penanganan Saat Ini*: ${options.currentPosition || "Dalam Proses"}

Apakah ada kendala pada berkas ini? Mohon update progres penanganannya di sistem *Pantau* ya. Terima kasih! 🙏`
}

export function buildWhatsAppReminderUrl(options: {
  phone?: string
  picName: string
  nde: string
  employeeName: string
  currentPosition?: string
  nomorBA?: string
}): string {
  const clean = cleanPhoneNumber(options.phone)
  const text = buildWhatsAppReminderMessage(options)
  return `https://wa.me/${clean}?text=${encodeURIComponent(text)}`
}
