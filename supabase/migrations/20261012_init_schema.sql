-- Migration: 20261012_init_schema.sql
-- Aplikasi Monitoring Berita Acara (BA) & RIS/SK (Confidential Monitoring Application)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- 1. ENUM TYPES
-- ==============================================================================
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM (
    'Superadmin',
    'Kaur',
    'Kabag',
    'Direktur Karir dan Pengembangan Alumni'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE public.ba_continuation AS ENUM (
    'Belum Diputuskan',
    'Dilanjutkan ke RIS/SK',
    'Tidak Dilanjutkan ke RIS/SK'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE public.ris_workflow AS ENUM (
    'A',
    'B'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE public.request_status AS ENUM (
    'Pending',
    'Sirkulir Ajuan ke YPT',
    'Closed'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- ==============================================================================
-- 2. TABLES DEFINITIONS
-- ==============================================================================

-- Profiles (linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role public.user_role NOT NULL DEFAULT 'Kaur',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Master Pegawai
CREATE TABLE IF NOT EXISTS public.employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama TEXT NOT NULL,
  nip TEXT UNIQUE NOT NULL,
  loker TEXT NOT NULL,
  unit TEXT NOT NULL,
  jabatan TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Master Referensi Posisi SOTK (63 posisi awal, dikelola superadmin)
CREATE TABLE IF NOT EXISTS public.sotk_positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kode TEXT,
  nama TEXT UNIQUE NOT NULL,
  unit TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Berita Acara (BA)
CREATE TABLE IF NOT EXISTS public.berita_acara (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nde TEXT NOT NULL,
  nomor TEXT NOT NULL DEFAULT 'Belum diisi',
  tanggal_disposisi DATE,
  tanggal_submit DATE,
  tanggal_terbit DATE,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  posisi_usulan TEXT NOT NULL,
  tmt DATE,
  jenis TEXT NOT NULL,
  catatan TEXT DEFAULT '',
  continuation public.ba_continuation NOT NULL DEFAULT 'Belum Diputuskan',
  decision_at TIMESTAMPTZ,
  decision_note TEXT,
  ris_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Riwayat Penanganan BA (Disimpan terpisah, kronologis, tidak saling menimpa)
CREATE TABLE IF NOT EXISTS public.ba_handling_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ba_id UUID NOT NULL REFERENCES public.berita_acara(id) ON DELETE CASCADE,
  posisi TEXT NOT NULL,
  mulai TIMESTAMPTZ NOT NULL,
  selesai TIMESTAMPTZ,
  catatan TEXT DEFAULT '',
  author TEXT NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Dokumen RIS/SK
CREATE TABLE IF NOT EXISTS public.ris_sk (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nomor TEXT NOT NULL,
  nde TEXT NOT NULL,
  ba_id UUID REFERENCES public.berita_acara(id) ON DELETE SET NULL,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  workflow public.ris_workflow NOT NULL,
  keputusan TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Tahapan RIS/SK (Sesuai alur resmi A / B)
CREATE TABLE IF NOT EXISTS public.ris_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ris_id UUID NOT NULL REFERENCES public.ris_sk(id) ON DELETE CASCADE,
  stage_order INT NOT NULL,
  nama TEXT NOT NULL,
  pihak TEXT NOT NULL,
  mulai TIMESTAMPTZ,
  selesai TIMESTAMPTZ,
  persetujuan TIMESTAMPTZ,
  catatan TEXT DEFAULT '',
  author TEXT,
  recorded_at TIMESTAMPTZ
);

-- Pengajuan Administratif Lainnya
CREATE TABLE IF NOT EXISTS public.pengajuan_lainnya (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nomor TEXT NOT NULL,
  category TEXT NOT NULL,
  employee_id UUID NOT NULL REFERENCES public.employees(id) ON DELETE RESTRICT,
  tanggal DATE NOT NULL,
  status public.request_status NOT NULL DEFAULT 'Pending',
  catatan TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Riwayat Perubahan Status Pengajuan
CREATE TABLE IF NOT EXISTS public.pengajuan_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID NOT NULL REFERENCES public.pengajuan_lainnya(id) ON DELETE CASCADE,
  from_status public.request_status NOT NULL,
  to_status public.request_status NOT NULL,
  note TEXT NOT NULL,
  author TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Audit Log (Catatan perubahan kritis yang immutable)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  user_role TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT NOT NULL,
  description TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ==============================================================================
-- 3. INDEXES
-- ==============================================================================
CREATE INDEX IF NOT EXISTS idx_employees_nip ON public.employees(nip);
CREATE INDEX IF NOT EXISTS idx_employees_nama ON public.employees(nama);
CREATE INDEX IF NOT EXISTS idx_sotk_nama ON public.sotk_positions(nama);
CREATE INDEX IF NOT EXISTS idx_ba_nomor ON public.berita_acara(nomor);
CREATE INDEX IF NOT EXISTS idx_ba_nde ON public.berita_acara(nde);
CREATE INDEX IF NOT EXISTS idx_ba_employee ON public.berita_acara(employee_id);
CREATE INDEX IF NOT EXISTS idx_ba_handling_ba_id ON public.ba_handling_history(ba_id);
CREATE INDEX IF NOT EXISTS idx_ris_nomor ON public.ris_sk(nomor);
CREATE INDEX IF NOT EXISTS idx_ris_employee ON public.ris_sk(employee_id);
CREATE INDEX IF NOT EXISTS idx_ris_stages_ris_id ON public.ris_stages(ris_id);
CREATE INDEX IF NOT EXISTS idx_pengajuan_category ON public.pengajuan_lainnya(category);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);

-- ==============================================================================
-- 4. HELPER FUNCTIONS & TRIGGERS
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.is_superadmin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'Superadmin'
  );
$$;

-- Trigger untuk sync updated_at otomatis
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_employees_updated_at ON public.employees;
CREATE TRIGGER trg_employees_updated_at BEFORE UPDATE ON public.employees
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_sotk_updated_at ON public.sotk_positions;
CREATE TRIGGER trg_sotk_updated_at BEFORE UPDATE ON public.sotk_positions
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_ba_updated_at ON public.berita_acara;
CREATE TRIGGER trg_ba_updated_at BEFORE UPDATE ON public.berita_acara
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_ris_updated_at ON public.ris_sk;
CREATE TRIGGER trg_ris_updated_at BEFORE UPDATE ON public.ris_sk
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_pengajuan_updated_at ON public.pengajuan_lainnya;
CREATE TRIGGER trg_pengajuan_updated_at BEFORE UPDATE ON public.pengajuan_lainnya
FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Auto-create profile saat user sign up di auth.users
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE((NEW.raw_user_meta_data->>'full_name'), split_part(NEW.email, '@', 1)),
    COALESCE((NEW.raw_user_meta_data->>'role')::public.user_role, 'Kaur'::public.user_role)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- 5. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sotk_positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.berita_acara ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ba_handling_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ris_sk ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ris_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pengajuan_lainnya ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pengajuan_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 5.1 Profiles Policies
CREATE POLICY "Authenticated users can view profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Superadmin can manage profiles"
  ON public.profiles FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

-- 5.2 Employees Policies (View-only for Kaur/Kabag/Direktur, Full for Superadmin)
CREATE POLICY "Authenticated users can view employees"
  ON public.employees FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Superadmin can insert employees"
  ON public.employees FOR INSERT
  TO authenticated
  WITH CHECK (public.is_superadmin());

CREATE POLICY "Superadmin can update employees"
  ON public.employees FOR UPDATE
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

CREATE POLICY "Superadmin can delete employees"
  ON public.employees FOR DELETE
  TO authenticated
  USING (public.is_superadmin());

-- 5.3 SOTK Positions Policies
CREATE POLICY "Authenticated users can view SOTK positions"
  ON public.sotk_positions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Superadmin can manage SOTK positions"
  ON public.sotk_positions FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

-- 5.4 Berita Acara & Handling History Policies
CREATE POLICY "Authenticated users can view BA"
  ON public.berita_acara FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Superadmin can manage BA"
  ON public.berita_acara FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

CREATE POLICY "Authenticated users can view BA handling"
  ON public.ba_handling_history FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Superadmin can manage BA handling"
  ON public.ba_handling_history FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

-- 5.5 RIS/SK & Stages Policies
CREATE POLICY "Authenticated users can view RIS/SK"
  ON public.ris_sk FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Superadmin can manage RIS/SK"
  ON public.ris_sk FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

CREATE POLICY "Authenticated users can view RIS stages"
  ON public.ris_stages FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Superadmin can manage RIS stages"
  ON public.ris_stages FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

-- 5.6 Pengajuan Lainnya & History Policies
CREATE POLICY "Authenticated users can view Pengajuan"
  ON public.pengajuan_lainnya FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Superadmin can manage Pengajuan"
  ON public.pengajuan_lainnya FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

CREATE POLICY "Authenticated users can view Pengajuan history"
  ON public.pengajuan_status_history FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Superadmin can manage Pengajuan history"
  ON public.pengajuan_status_history FOR ALL
  TO authenticated
  USING (public.is_superadmin())
  WITH CHECK (public.is_superadmin());

-- 5.7 Audit Logs Policies (Append-only by authenticated users, No Update/Delete)
CREATE POLICY "Authenticated users can view audit logs"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert audit logs"
  ON public.audit_logs FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- NO UPDATE and NO DELETE policies on audit_logs => Immutable logs!

-- ==============================================================================
-- 6. DATA SEEDING (63 POSISI RESMI SOTK & INITIAL DATA)
-- ==============================================================================

INSERT INTO public.sotk_positions (kode, nama, unit) VALUES
  ('POS-001', 'Rektor', 'Pimpinan Universitas'),
  ('POS-002', 'Wakil Rektor 1 Bidang Akademik', 'Pimpinan Universitas'),
  ('POS-003', 'Wakil Rektor 2 Bidang Sumber Daya', 'Pimpinan Universitas'),
  ('POS-004', 'Wakil Rektor 3 Bidang Kemahasiswaan', 'Pimpinan Universitas'),
  ('POS-005', 'Wakil Rektor 4 Bidang Riset, Inovasi dan Kerjasama', 'Pimpinan Universitas'),
  ('POS-006', 'Direktur Sumber Daya Manusia', 'Direktorat SDM'),
  ('POS-007', 'Direktur Karir dan Pengembangan Alumni', 'Direktorat KPA'),
  ('POS-008', 'Direktur Akademik', 'Direktorat Akademik'),
  ('POS-009', 'Direktur Kemahasiswaan', 'Direktorat Kemahasiswaan'),
  ('POS-010', 'Direktur Perencanaan, Keuangan dan Logistik', 'Direktorat Keuangan'),
  ('POS-011', 'Direktur Sistem Informasi dan Transformasi Digital', 'Direktorat IT'),
  ('POS-012', 'Direktur Pemasaran dan Admisi', 'Direktorat Admisi'),
  ('POS-013', 'Direktur Riset dan Pengabdian Masyarakat', 'Direktorat PPM'),
  ('POS-014', 'Direktur Kerjasama Strategis', 'Direktorat Kerjasama'),
  ('POS-015', 'Kepala Bagian Pengembangan SDM', 'Direktorat SDM'),
  ('POS-016', 'Kepala Bagian Remunerasi dan Kesejahteraan SDM', 'Direktorat SDM'),
  ('POS-017', 'Kepala Bagian Layanan dan Administrasi Kepegawaian', 'Direktorat SDM'),
  ('POS-018', 'Kepala Bagian Pengelolaan Karir dan Alumni', 'Direktorat KPA'),
  ('POS-019', 'Kepala Bagian Administrasi Akademik', 'Direktorat Akademik'),
  ('POS-020', 'Kepala Bagian Evaluasi dan Penjaminan Mutu', 'Badan Penjaminan Mutu'),
  ('POS-021', 'Kepala Bagian Keuangan dan Akuntansi', 'Direktorat Keuangan'),
  ('POS-022', 'Kepala Bagian Pengadaan dan Logistik', 'Direktorat Logistik'),
  ('POS-023', 'Kepala Bagian Infrastruktur dan Jaringan TI', 'Direktorat IT'),
  ('POS-024', 'Kepala Bagian Pengembangan Sistem Informasi', 'Direktorat IT'),
  ('POS-025', 'Kepala Bagian Komunikasi dan Humas', 'Sekretariat Pimpinan'),
  ('POS-026', 'Kepala Urusan Pengembangan Karir', 'Direktorat SDM'),
  ('POS-027', 'Kepala Urusan Perikatan', 'Direktorat SDM'),
  ('POS-028', 'Kepala Urusan Penilaian Kinerja SDM', 'Direktorat SDM'),
  ('POS-029', 'Kepala Urusan Pelatihan dan Pendidikan SDM', 'Direktorat SDM'),
  ('POS-030', 'Kepala Urusan Remunerasi dan Fasilitas', 'Direktorat SDM'),
  ('POS-031', 'Kepala Urusan Data dan Informasi Kepegawaian', 'Direktorat SDM'),
  ('POS-032', 'Kepala Urusan Sekretariat Pimpinan', 'Sekretariat Pimpinan'),
  ('POS-033', 'Kepala Urusan Tata Usaha dan Kearsipan', 'Sekretariat Pimpinan'),
  ('POS-034', 'Kepala Urusan Layanan Mahasiswa', 'Direktorat Kemahasiswaan'),
  ('POS-035', 'Kepala Urusan Konseling dan Bimbingan Karir', 'Direktorat KPA'),
  ('POS-036', 'Kepala Urusan Hubungan Alumni', 'Direktorat KPA'),
  ('POS-037', 'Kepala Urusan Kurikulum dan Pembelajaran', 'Direktorat Akademik'),
  ('POS-038', 'Kepala Urusan Registrasi dan Kelulusan', 'Direktorat Akademik'),
  ('POS-039', 'Kepala Urusan Anggaran dan Perbendaharaan', 'Direktorat Keuangan'),
  ('POS-040', 'Kepala Urusan Akuntansi dan Perpajakan', 'Direktorat Keuangan'),
  ('POS-041', 'Kepala Urusan Pengadaan Barang dan Jasa', 'Direktorat Logistik'),
  ('POS-042', 'Kepala Urusan Pemeliharaan dan Sarana Prasarana', 'Direktorat Logistik'),
  ('POS-043', 'Kepala Urusan Keamanan dan Ketertiban', 'Direktorat Logistik'),
  ('POS-044', 'Kepala Urusan Operasional Layanan TI', 'Direktorat IT'),
  ('POS-045', 'Kepala Urusan Keamanan Siber dan Tata Kelola TI', 'Direktorat IT'),
  ('POS-046', 'Dekan Fakultas Teknik Elektro', 'Fakultas Teknik Elektro'),
  ('POS-047', 'Dekan Fakultas Rekayasa Industri', 'Fakultas Rekayasa Industri'),
  ('POS-048', 'Dekan Fakultas Informatika', 'Fakultas Informatika'),
  ('POS-049', 'Dekan Fakultas Ekonomi dan Bisnis', 'Fakultas Ekonomi dan Bisnis'),
  ('POS-050', 'Dekan Fakultas Komunikasi dan Bisnis', 'Fakultas Komunikasi dan Bisnis'),
  ('POS-051', 'Dekan Fakultas Industri Kreatif', 'Fakultas Industri Kreatif'),
  ('POS-052', 'Dekan Fakultas Ilmu Terapan', 'Fakultas Ilmu Terapan'),
  ('POS-053', 'Wakil Dekan 1 Fakultas', 'Fakultas'),
  ('POS-054', 'Wakil Dekan 2 Fakultas', 'Fakultas'),
  ('POS-055', 'Ketua Program Studi Sarjana', 'Program Studi'),
  ('POS-056', 'Ketua Program Studi Magister', 'Program Studi'),
  ('POS-057', 'Ketua Program Studi Terapan', 'Program Studi'),
  ('POS-058', 'Sekretaris Program Studi', 'Program Studi'),
  ('POS-059', 'Kepala Laboratorium Keahlian', 'Fakultas / Program Studi'),
  ('POS-060', 'Staf Urusan Administrasi SDM', 'Direktorat SDM'),
  ('POS-061', 'Staf Urusan Perikatan dan Legalitas', 'Direktorat SDM'),
  ('POS-062', 'Staf Urusan Pengembangan Karir Dosen', 'Direktorat SDM'),
  ('POS-063', 'Staf Urusan Pengembangan Karir TPA', 'Direktorat SDM')
ON CONFLICT (nama) DO NOTHING;

-- Seed Sample Employees
INSERT INTO public.employees (id, nama, nip, loker, unit, jabatan) VALUES
  ('11111111-1111-1111-1111-111111111111', 'Dr. Ir. Budi Santoso, M.T.', '198205142008121001', 'Kampus Pusat', 'Fakultas Informatika', 'Dosen Lektor Kepala'),
  ('22222222-2222-2222-2222-222222222222', 'Siti Rahmawati, S.Kom., M.M.', '198811232014042002', 'Kampus Utama', 'Direktorat SDM', 'Kepala Urusan'),
  ('33333333-3333-3333-3333-333333333333', 'Ahmad Hidayat, S.E., M.Ak.', '199203102018011003', 'Gedung Rektorat', 'Direktorat Keuangan', 'Staf Administrasi Keuangan')
ON CONFLICT (nip) DO NOTHING;
