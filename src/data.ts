import type { Activity, BA, Employee, Request, RIS, Stage } from "./types"

export const CATEGORIES = [
  "Ajuan Penyetaraan Entry Level Dosen Non PID",
  "Ajuan Penyetaraan Ijazah S1 TPA Pegawai Tetap",
  "Permohonan Hasil Assessment",
] as const

export const WORKFLOW_A: Stage[] = [
  ["Pembuat Naskah", "Staf"],
  ["Approval ke #1", "Kepala Urusan Pengembangan Karir"],
  ["Approval ke #2", "Kepala Bagian Pengembangan SDM"],
  ["Approval ke #3", "Kepala Urusan Perikatan"],
  ["Approval ke #4", "Direktur Sumber Daya Manusia"],
  ["Approval ke #5", "Wakil Rektor Bidang Sumber Daya"],
  ["Approval ke #6", "Kepala Urusan Perikatan"],
  ["Approval ke #7", "Rektor"],
  ["Penomoran SK", "Kepala Urusan Sekretariat Pimpinan"],
  ["Publikasi SK", "Kepala Bagian / Manajer / Ka. Prodi"],
].map(([nama, pihak]) => ({ nama, pihak }))

export const WORKFLOW_B: Stage[] = [
  ["Pembuat Naskah", "Staf"],
  ["Approval ke #1", "Kepala Urusan Pengembangan Karir"],
  ["Approval ke #2", "Kepala Bagian Pengembangan SDM"],
  ["Approval ke #3", "Kepala Urusan Perikatan"],
  ["Approval ke #4", "Direktur Sumber Daya Manusia"],
  ["Approval ke #5", "Kepala Urusan Perikatan"],
  ["Approval ke #6", "Wakil Rektor Bidang Sumber Daya"],
  ["Penomoran SK", "Kepala Urusan Sekretariat Pimpinan"],
  ["Publikasi SK", "Kepala Bagian / Manajer / Ka. Prodi"],
].map(([nama, pihak]) => ({ nama, pihak }))

export const employees: Employee[] = [
  {
    id: "e1",
    nama: "Pegawai Contoh A",
    nip: "NIP-DEMO-001",
    loker: "Loker Contoh",
    unit: "Unit Contoh",
  },
  {
    id: "e2",
    nama: "Pegawai Contoh B",
    nip: "NIP-DEMO-002",
    loker: "Loker Contoh",
    unit: "Unit Contoh",
  },
  {
    id: "e3",
    nama: "Pegawai Contoh C",
    nip: "NIP-DEMO-003",
    loker: "Loker Contoh",
    unit: "Unit Contoh",
  },
]
const dt = (day: string) =>
  `2026-10-${day}T${day === "09" ? "15:38:27" : "09:12:00"}+07:00`
export const baSeed: BA[] = [
  {
    id: "ba1",
    nde: "NDE-DEMO-001",
    nomor: "BA-DEMO-001",
    tanggalDisposisi: "2026-10-07",
    tanggalSubmit: "2026-10-08",
    employeeId: "e1",
    posisiUsulan: "Menunggu data referensi SOTK",
    jenis: "Promosi",
    catatan: "Promosi jabatan struktural akademik.",
    continuation: "Dilanjutkan ke RIS/SK",
    decisionAt: dt("09"),
    decisionNote: "Disetujui untuk proses SK Pengesahan.",
    risId: "ris1",
    picName: "Mba Aul",
    picPhone: "081234567890",
    assignedBy: "Kaur Pengembangan Karir",
    assignedAt: dt("07"),
    handling: [
      {
        posisi: "Kepala Urusan Pengembangan Karir",
        mulai: dt("08"),
        selesai: dt("09"),
        catatan: "Pemeriksaan berkas promosi selesai.",
        author: "Admin Demo",
        recorded: dt("09"),
      },
    ],
    updated: dt("09"),
  },
  {
    id: "ba2",
    nde: "NDE-DEMO-002",
    nomor: "Belum diisi",
    employeeId: "e2",
    posisiUsulan: "Menunggu data referensi SOTK",
    jenis: "Rotasi",
    catatan: "Rotasi antar unit kerja.",
    continuation: "Belum Diputuskan",
    picName: "Mas Wahyu",
    picPhone: "089876543210",
    assignedBy: "Kaur Pengembangan Karir",
    assignedAt: dt("10"),
    handling: [
      {
        posisi: "Kepala Bagian Pengembangan SDM",
        mulai: dt("10"),
        catatan: "Menunggu verifikasi form evaluasi rotasi.",
        author: "Admin Demo",
        recorded: dt("10"),
      },
    ],
    updated: dt("10"),
  },
  {
    id: "ba3",
    nde: "NDE-DEMO-003",
    nomor: "BA-DEMO-003",
    tanggalDisposisi: "2026-10-10",
    employeeId: "e3",
    posisiUsulan: "Menunggu data referensi SOTK",
    jenis: "Demosi",
    catatan: "Penyesuaian formasi jabatan (demosi fungsional).",
    continuation: "Dilanjutkan ke RIS/SK",
    decisionAt: dt("11"),
    decisionNote: "Diteruskan ke alur SK Rektor.",
    risId: "ris3",
    picName: "Mba Aul",
    picPhone: "081234567890",
    assignedBy: "Kaur Pengembangan Karir",
    assignedAt: dt("10"),
    handling: [
      {
        posisi: "Direktur Sumber Daya Manusia",
        mulai: dt("10"),
        selesai: dt("11"),
        catatan: "Penanganan BA selesai.",
        author: "Admin Demo",
        recorded: dt("11"),
      },
    ],
    updated: dt("11"),
  },
  {
    id: "ba4",
    nde: "NDE-DEMO-004",
    nomor: "BA-DEMO-004",
    tanggalDisposisi: "2026-10-12",
    tanggalSubmit: "2026-10-13",
    employeeId: "e1",
    posisiUsulan: "Menunggu data referensi SOTK",
    jenis: "Promosi",
    catatan: "Usulan kenaikan jenjang karir dosen.",
    continuation: "Belum Diputuskan",
    picName: "Mas Wahyu",
    picPhone: "089876543210",
    assignedBy: "Kaur Pengembangan Karir",
    assignedAt: dt("12"),
    handling: [
      {
        posisi: "Kepala Urusan Pengembangan Karir",
        mulai: dt("12"),
        catatan: "Penyusunan naskah draf awal.",
        author: "Admin Demo",
        recorded: dt("12"),
      },
    ],
    updated: dt("13"),
  },
  {
    id: "ba5",
    nde: "NDE-DEMO-005",
    nomor: "BA-DEMO-005",
    tanggalDisposisi: "2026-10-14",
    employeeId: "e2",
    posisiUsulan: "Menunggu data referensi SOTK",
    jenis: "Pengangkatan",
    catatan: "Pengangkatan pegawai tetap.",
    continuation: "Tidak Dilanjutkan ke RIS/SK",
    decisionAt: dt("15"),
    decisionNote: "Dokumen dialihkan ke jalur lain.",
    picName: "Mba Aul",
    picPhone: "081234567890",
    assignedBy: "Kaur Pengembangan Karir",
    assignedAt: dt("14"),
    handling: [
      {
        posisi: "Kepala Bagian Pengembangan SDM",
        mulai: dt("14"),
        selesai: dt("15"),
        catatan: "Selesai ditangani.",
        author: "Admin Demo",
        recorded: dt("15"),
      },
    ],
    updated: dt("15"),
  },
]
export const risSeed: RIS[] = [
  {
    id: "ris1",
    nomor: "RIS-DEMO-001",
    nde: "NDE-DEMO-001",
    baId: "ba1",
    employeeId: "e1",
    workflow: "A",
    category: "Promosi",
    keputusan: "Promosi (Keputusan Rektor)",
    updated: dt("11"),
    stages: WORKFLOW_A.map((s, i) =>
      i === 0
        ? {
            ...s,
            mulai: dt("09"),
            selesai: dt("10"),
            catatan: "Naskah draf awal selesai disiapkan oleh Drafter.",
            author: "Admin Demo",
            recorded: dt("10"),
          }
        : i === 1
          ? {
              ...s,
              mulai: dt("10"),
              catatan: "Pemeriksaan dan persetujuan tahap #1 sedang berlangsung.",
              author: "Admin Demo",
              recorded: dt("10"),
            }
          : { ...s, mulai: undefined, selesai: undefined, catatan: "" },
    ),
  },
  {
    id: "ris2",
    nomor: "RIS-DEMO-002",
    nde: "NDE-DEMO-002",
    employeeId: "e2",
    workflow: "B",
    category: "Rotasi",
    keputusan: "Rotasi (Keputusan Wakil Rektor 2)",
    updated: dt("09"),
    stages: WORKFLOW_B.map((s, i) =>
      i === 0
        ? {
            ...s,
            mulai: dt("08"),
            selesai: dt("09"),
            catatan: "Naskah draf awal selesai oleh Drafter.",
            author: "Admin Demo",
            recorded: dt("09"),
          }
        : i === 1
          ? {
              ...s,
              mulai: dt("09"),
              catatan: "Sedang dalam verifikasi tahap #1.",
              author: "Admin Demo",
              recorded: dt("09"),
            }
          : { ...s, mulai: undefined, selesai: undefined, catatan: "" },
    ),
  },
  {
    id: "ris3",
    nomor: "RIS-DEMO-003",
    nde: "NDE-DEMO-003",
    baId: "ba3",
    employeeId: "e3",
    workflow: "A",
    category: "Demosi",
    keputusan: "Demosi (Keputusan Rektor)",
    updated: dt("12"),
    stages: WORKFLOW_A.map((s, i) =>
      i === 0
        ? {
            ...s,
            mulai: dt("11"),
            selesai: dt("12"),
            catatan: "Draf berkas demosi disiapkan.",
            author: "Admin Demo",
            recorded: dt("12"),
          }
        : { ...s, mulai: undefined, selesai: undefined, catatan: "" },
    ),
  },
]
export const requestSeed: Request[] = CATEGORIES.map((category, i) => ({
  id: `p${i + 1}`,
  nomor: `PENG-DEMO-00${i + 1}`,
  category,
  employeeId: employees[i].id,
  tanggal: `2026-10-${10 + i}`,
  status: (["Pending", "Sirkulir Ajuan ke YPT", "Closed"] as const)[i],
  catatan: "Catatan data demonstrasi.",
  updated: dt(`${10 + i}`),
  history: i
    ? [
        {
          from: "Pending",
          to: (["Pending", "Sirkulir Ajuan ke YPT", "Closed"] as const)[i],
          note: "Perubahan status demonstrasi.",
          author: "Admin Demo",
          at: dt(`${10 + i}`),
        },
      ]
    : [],
}))
export const activitySeed: Activity[] = [
  {
    id: "a1",
    user: "Admin Demo",
    action: "Memperbarui penanganan",
    target: "BA-DEMO-003",
    at: dt("11"),
    description: "Mencatat penyelesaian penanganan BA.",
  },
  {
    id: "a2",
    user: "Admin Demo",
    action: "Memperbarui tahapan",
    target: "RIS-DEMO-001",
    at: dt("11"),
    description: "Memulai tahap Approval ke #1.",
  },
  {
    id: "a3",
    user: "Admin Demo",
    action: "Mengubah status",
    target: "PENG-DEMO-003",
    at: dt("12"),
    description: "Status pengajuan menjadi Closed.",
  },
]
