-- ==============================================================================
-- Neon Lakebase Postgres Schema for Pantau (Monitoring BA & RIS/SK)
-- Target: Neon Postgres (project: jolly-bar-14934372, database: neondb)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. App Users (Mendukung login & pengelolaan akun oleh admin@univ.ac.id)
CREATE TABLE IF NOT EXISTS public.app_users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  pic_short_name TEXT,
  phone TEXT,
  role TEXT NOT NULL CHECK (
    role IN ('Superadmin', 'Kaur', 'Kabag', 'Direktur Karir dan Pengembangan Alumni')
  ),
  is_drafter BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Master Pegawai
CREATE TABLE IF NOT EXISTS public.employees (
  id TEXT PRIMARY KEY,
  nama TEXT NOT NULL,
  nip TEXT UNIQUE NOT NULL,
  loker TEXT NOT NULL,
  unit TEXT NOT NULL,
  jabatan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Master Referensi Posisi SOTK
CREATE TABLE IF NOT EXISTS public.sotk_positions (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  kode TEXT NOT NULL DEFAULT '',
  nama TEXT UNIQUE NOT NULL,
  unit TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Berita Acara (BA)
-- Catatan: employee_id nullable karena mode input cepat Kaur hanya mengisi NDE, tanggal, dan PIC
CREATE TABLE IF NOT EXISTS public.berita_acara (
  id TEXT PRIMARY KEY,
  nde TEXT NOT NULL,
  nomor TEXT NOT NULL DEFAULT 'Belum diisi',
  tanggal_disposisi TEXT,
  tanggal_nde TEXT,
  tanggal_eksekusi TEXT,
  tanggal_submit TEXT,
  tanggal_terbit TEXT,
  employee_id TEXT NOT NULL DEFAULT '',
  employee_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  posisi_usulan TEXT NOT NULL DEFAULT 'Belum diisi',
  tmt TEXT,
  jenis TEXT NOT NULL DEFAULT 'Belum diisi',
  catatan TEXT NOT NULL DEFAULT '',
  continuation TEXT NOT NULL DEFAULT 'Belum Diputuskan' CHECK (
    continuation IN ('Belum Diputuskan', 'Dilanjutkan ke RIS/SK', 'Tidak Dilanjutkan ke RIS/SK')
  ),
  decision_at TEXT,
  decision_note TEXT,
  ris_id TEXT,
  pic_name TEXT,
  pic_phone TEXT,
  assigned_by TEXT,
  assigned_at TEXT,
  updated_at TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Riwayat Penanganan BA
CREATE TABLE IF NOT EXISTS public.ba_handling_history (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  ba_id TEXT NOT NULL REFERENCES public.berita_acara(id) ON DELETE CASCADE,
  step_order INT NOT NULL DEFAULT 0,
  posisi TEXT NOT NULL,
  mulai TEXT NOT NULL,
  selesai TEXT,
  catatan TEXT NOT NULL DEFAULT '',
  author TEXT NOT NULL,
  recorded_at TEXT NOT NULL
);

-- 6. Dokumen RIS/SK
CREATE TABLE IF NOT EXISTS public.ris_sk (
  id TEXT PRIMARY KEY,
  nomor TEXT NOT NULL,
  nde TEXT NOT NULL,
  ba_id TEXT,
  employee_id TEXT NOT NULL,
  employee_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  workflow TEXT NOT NULL CHECK (workflow IN ('A', 'B')),
  category TEXT,
  keputusan TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Tahapan RIS/SK (beserta arsip siklus revisi dalam JSONB history)
CREATE TABLE IF NOT EXISTS public.ris_stages (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  ris_id TEXT NOT NULL REFERENCES public.ris_sk(id) ON DELETE CASCADE,
  stage_order INT NOT NULL,
  nama TEXT NOT NULL,
  pihak TEXT NOT NULL,
  mulai TEXT,
  selesai TEXT,
  persetujuan TEXT,
  catatan TEXT,
  author TEXT,
  recorded_at TEXT,
  history JSONB NOT NULL DEFAULT '[]'::jsonb,
  UNIQUE (ris_id, stage_order)
);

-- 8. Audit Log
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id TEXT PRIMARY KEY,
  user_email TEXT NOT NULL,
  user_role TEXT,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_employees_nip ON public.employees(nip);
CREATE INDEX IF NOT EXISTS idx_employees_nama ON public.employees(nama);
CREATE INDEX IF NOT EXISTS idx_sotk_nama ON public.sotk_positions(nama);
CREATE INDEX IF NOT EXISTS idx_ba_nde ON public.berita_acara(nde);
CREATE INDEX IF NOT EXISTS idx_ba_pic ON public.berita_acara(pic_name);
CREATE INDEX IF NOT EXISTS idx_ba_handling_ba_id ON public.ba_handling_history(ba_id);
CREATE INDEX IF NOT EXISTS idx_ris_nomor ON public.ris_sk(nomor);
CREATE INDEX IF NOT EXISTS idx_ris_stages_ris_id ON public.ris_stages(ris_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- Seed 5 Akun Awal (Password: bangkarir2026)
INSERT INTO public.app_users (id, email, password_hash, full_name, pic_short_name, phone, role, is_drafter)
VALUES
  ('u-admin', 'admin@univ.ac.id', crypt('bangkarir2026', gen_salt('bf')), 'Aulia Rahma (Mba Aul)', 'Mba Aul', '081234567890', 'Superadmin', true),
  ('u-wahyu', 'wahyu@univ.ac.id', crypt('bangkarir2026', gen_salt('bf')), 'Wahyu Pratama (Mas Wahyu)', 'Mas Wahyu', '089876543210', 'Superadmin', true),
  ('u-kaur', 'kaur@univ.ac.id', crypt('bangkarir2026', gen_salt('bf')), 'Kaur Pengembangan Karir', NULL, NULL, 'Kaur', false),
  ('u-kabag', 'kabag@univ.ac.id', crypt('bangkarir2026', gen_salt('bf')), 'Kepala Bagian (Kabag)', NULL, NULL, 'Kabag', false),
  ('u-direktur', 'direktur@univ.ac.id', crypt('bangkarir2026', gen_salt('bf')), 'Direktur Karir & Pengembangan Alumni', NULL, NULL, 'Direktur Karir dan Pengembangan Alumni', false)
ON CONFLICT (email) DO NOTHING;

-- Seed 63 Posisi Resmi SOTK
INSERT INTO public.sotk_positions (id, kode, nama, unit) VALUES
  ('sotk-001', 'POS-001', 'Rektor', 'Pimpinan Universitas'),
  ('sotk-002', 'POS-002', 'Wakil Rektor 1 Bidang Akademik', 'Pimpinan Universitas'),
  ('sotk-003', 'POS-003', 'Wakil Rektor 2 Bidang Sumber Daya', 'Pimpinan Universitas'),
  ('sotk-004', 'POS-004', 'Wakil Rektor 3 Bidang Kemahasiswaan', 'Pimpinan Universitas'),
  ('sotk-005', 'POS-005', 'Wakil Rektor 4 Bidang Riset, Inovasi dan Kerjasama', 'Pimpinan Universitas'),
  ('sotk-006', 'POS-006', 'Direktur Sumber Daya Manusia', 'Direktorat SDM'),
  ('sotk-007', 'POS-007', 'Direktur Karir dan Pengembangan Alumni', 'Direktorat KPA'),
  ('sotk-008', 'POS-008', 'Direktur Akademik', 'Direktorat Akademik'),
  ('sotk-009', 'POS-009', 'Direktur Kemahasiswaan', 'Direktorat Kemahasiswaan'),
  ('sotk-010', 'POS-010', 'Direktur Perencanaan, Keuangan dan Logistik', 'Direktorat Keuangan'),
  ('sotk-011', 'POS-011', 'Direktur Sistem Informasi dan Transformasi Digital', 'Direktorat IT'),
  ('sotk-012', 'POS-012', 'Direktur Pemasaran dan Admisi', 'Direktorat Admisi'),
  ('sotk-013', 'POS-013', 'Direktur Riset dan Pengabdian Masyarakat', 'Direktorat PPM'),
  ('sotk-014', 'POS-014', 'Direktur Kerjasama Strategis', 'Direktorat Kerjasama'),
  ('sotk-015', 'POS-015', 'Kepala Bagian Pengembangan SDM', 'Direktorat SDM'),
  ('sotk-016', 'POS-016', 'Kepala Bagian Remunerasi dan Kesejahteraan SDM', 'Direktorat SDM'),
  ('sotk-017', 'POS-017', 'Kepala Bagian Layanan dan Administrasi Kepegawaian', 'Direktorat SDM'),
  ('sotk-018', 'POS-018', 'Kepala Bagian Pengelolaan Karir dan Alumni', 'Direktorat KPA'),
  ('sotk-019', 'POS-019', 'Kepala Bagian Administrasi Akademik', 'Direktorat Akademik'),
  ('sotk-020', 'POS-020', 'Kepala Bagian Evaluasi dan Penjaminan Mutu', 'Badan Penjaminan Mutu'),
  ('sotk-021', 'POS-021', 'Kepala Bagian Keuangan dan Akuntansi', 'Direktorat Keuangan'),
  ('sotk-022', 'POS-022', 'Kepala Bagian Pengadaan dan Logistik', 'Direktorat Logistik'),
  ('sotk-023', 'POS-023', 'Kepala Bagian Infrastruktur dan Jaringan TI', 'Direktorat IT'),
  ('sotk-024', 'POS-024', 'Kepala Bagian Pengembangan Sistem Informasi', 'Direktorat IT'),
  ('sotk-025', 'POS-025', 'Kepala Bagian Komunikasi dan Humas', 'Sekretariat Pimpinan'),
  ('sotk-026', 'POS-026', 'Kepala Urusan Pengembangan Karir', 'Direktorat SDM'),
  ('sotk-027', 'POS-027', 'Kepala Urusan Perikatan', 'Direktorat SDM'),
  ('sotk-028', 'POS-028', 'Kepala Urusan Penilaian Kinerja SDM', 'Direktorat SDM'),
  ('sotk-029', 'POS-029', 'Kepala Urusan Pelatihan dan Pendidikan SDM', 'Direktorat SDM'),
  ('sotk-030', 'POS-030', 'Kepala Urusan Remunerasi dan Fasilitas', 'Direktorat SDM'),
  ('sotk-031', 'POS-031', 'Kepala Urusan Data dan Informasi Kepegawaian', 'Direktorat SDM'),
  ('sotk-032', 'POS-032', 'Kepala Urusan Sekretariat Pimpinan', 'Sekretariat Pimpinan'),
  ('sotk-033', 'POS-033', 'Kepala Urusan Tata Usaha dan Kearsipan', 'Sekretariat Pimpinan'),
  ('sotk-034', 'POS-034', 'Kepala Urusan Layanan Mahasiswa', 'Direktorat Kemahasiswaan'),
  ('sotk-035', 'POS-035', 'Kepala Urusan Konseling dan Bimbingan Karir', 'Direktorat KPA'),
  ('sotk-036', 'POS-036', 'Kepala Urusan Hubungan Alumni', 'Direktorat KPA'),
  ('sotk-037', 'POS-037', 'Kepala Urusan Kurikulum dan Pembelajaran', 'Direktorat Akademik'),
  ('sotk-038', 'POS-038', 'Kepala Urusan Registrasi dan Kelulusan', 'Direktorat Akademik'),
  ('sotk-039', 'POS-039', 'Kepala Urusan Anggaran dan Perbendaharaan', 'Direktorat Keuangan'),
  ('sotk-040', 'POS-040', 'Kepala Urusan Akuntansi dan Perpajakan', 'Direktorat Keuangan'),
  ('sotk-041', 'POS-041', 'Kepala Urusan Pengadaan Barang dan Jasa', 'Direktorat Logistik'),
  ('sotk-042', 'POS-042', 'Kepala Urusan Pemeliharaan dan Sarana Prasarana', 'Direktorat Logistik'),
  ('sotk-043', 'POS-043', 'Kepala Urusan Keamanan dan Ketertiban', 'Direktorat Logistik'),
  ('sotk-044', 'POS-044', 'Kepala Urusan Operasional Layanan TI', 'Direktorat IT'),
  ('sotk-045', 'POS-045', 'Kepala Urusan Keamanan Siber dan Tata Kelola TI', 'Direktorat IT'),
  ('sotk-046', 'POS-046', 'Dekan Fakultas Teknik Elektro', 'Fakultas Teknik Elektro'),
  ('sotk-047', 'POS-047', 'Dekan Fakultas Rekayasa Industri', 'Fakultas Rekayasa Industri'),
  ('sotk-048', 'POS-048', 'Dekan Fakultas Informatika', 'Fakultas Informatika'),
  ('sotk-049', 'POS-049', 'Dekan Fakultas Ekonomi dan Bisnis', 'Fakultas Ekonomi dan Bisnis'),
  ('sotk-050', 'POS-050', 'Dekan Fakultas Komunikasi dan Bisnis', 'Fakultas Komunikasi dan Bisnis'),
  ('sotk-051', 'POS-051', 'Dekan Fakultas Industri Kreatif', 'Fakultas Industri Kreatif'),
  ('sotk-052', 'POS-052', 'Dekan Fakultas Ilmu Terapan', 'Fakultas Ilmu Terapan'),
  ('sotk-053', 'POS-053', 'Wakil Dekan 1 Fakultas', 'Fakultas'),
  ('sotk-054', 'POS-054', 'Wakil Dekan 2 Fakultas', 'Fakultas'),
  ('sotk-055', 'POS-055', 'Ketua Program Studi Sarjana', 'Program Studi'),
  ('sotk-056', 'POS-056', 'Ketua Program Studi Magister', 'Program Studi'),
  ('sotk-057', 'POS-057', 'Ketua Program Studi Terapan', 'Program Studi'),
  ('sotk-058', 'POS-058', 'Sekretaris Program Studi', 'Program Studi'),
  ('sotk-059', 'POS-059', 'Kepala Laboratorium Keahlian', 'Fakultas / Program Studi'),
  ('sotk-060', 'POS-060', 'Staf Urusan Administrasi SDM', 'Direktorat SDM'),
  ('sotk-061', 'POS-061', 'Staf Urusan Perikatan dan Legalitas', 'Direktorat SDM'),
  ('sotk-062', 'POS-062', 'Staf Urusan Pengembangan Karir Dosen', 'Direktorat SDM'),
  ('sotk-063', 'POS-063', 'Staf Urusan Pengembangan Karir TPA', 'Direktorat SDM')
ON CONFLICT (nama) DO NOTHING;
