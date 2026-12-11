-- ==============================================================================
-- QUERY SEED PENGGUNA RESMI SUPABASE AUTH & PROFILES (LENGKAP DENGAN IDENTITIES)
-- Jalankan query ini di SQL Editor Supabase untuk langsung membuat 4 akun resmi
-- Password untuk semua akun adalah: bangkarir2026
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Perbaiki fungsi trigger handle_new_user (memperbaiki typo coalesfe di database Supabase)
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
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    role = EXCLUDED.role;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Berikan izin akses skema public ke role anon dan authenticated (PostgREST / Supabase Client)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated;

-- 3. Normalisasi nilai kolom token yang NULL di auth.users (mencegah error internal GoTrue)
UPDATE auth.users 
SET 
  confirmation_token = COALESCE(confirmation_token, ''),
  recovery_token = COALESCE(recovery_token, ''),
  email_change = COALESCE(email_change, ''),
  email_change_token_new = COALESCE(email_change_token_new, '')
WHERE 
  confirmation_token IS NULL 
  OR recovery_token IS NULL 
  OR email_change IS NULL 
  OR email_change_token_new IS NULL;

-- 4. Bersihkan akun lama yang belum lengkap jika ada
DELETE FROM auth.identities WHERE provider = 'email' AND identity_data->>'email' IN ('admin@univ.ac.id', 'kaur@univ.ac.id', 'kabag@univ.ac.id', 'direktur@univ.ac.id');
DELETE FROM auth.users WHERE email IN ('admin@univ.ac.id', 'kaur@univ.ac.id', 'kabag@univ.ac.id', 'direktur@univ.ac.id');

-- 5. Buat 4 Akun Resmi Lengkap (auth.users + auth.identities + public.profiles)
DO $$
DECLARE
  v_admin_id UUID := 'a0000000-0000-0000-0000-000000000001'::uuid;
  v_kaur_id  UUID := 'a0000000-0000-0000-0000-000000000002'::uuid;
  v_kabag_id UUID := 'a0000000-0000-0000-0000-000000000003'::uuid;
  v_dir_id   UUID := 'a0000000-0000-0000-0000-000000000004'::uuid;
  v_encrypted_pw TEXT;
BEGIN
  -- Hash password 'bangkarir2026'
  v_encrypted_pw := crypt('bangkarir2026', gen_salt('bf'));

  -- 1. SUPERADMIN (Full CRUD: BA, RIS/SK, Pengajuan, Pegawai, SOTK, Audit Log)
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    recovery_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000', v_admin_id, 'authenticated', 'authenticated',
    'admin@univ.ac.id', v_encrypted_pw, now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Administrator Utama","role":"Superadmin"}'::jsonb,
    now(), now(), '', '', '', ''
  );

  INSERT INTO auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) VALUES (
    v_admin_id, v_admin_id, v_admin_id::text,
    format('{"sub":"%s","email":"%s"}', v_admin_id, 'admin@univ.ac.id')::jsonb,
    'email', now(), now(), now()
  );

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (v_admin_id, 'admin@univ.ac.id', 'Administrator Utama', 'Superadmin')
  ON CONFLICT (id) DO UPDATE SET role = 'Superadmin', full_name = 'Administrator Utama', email = 'admin@univ.ac.id';

  -- 2. KAUR (View-Only)
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    recovery_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000', v_kaur_id, 'authenticated', 'authenticated',
    'kaur@univ.ac.id', v_encrypted_pw, now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Kepala Urusan (Kaur)","role":"Kaur"}'::jsonb,
    now(), now(), '', '', '', ''
  );

  INSERT INTO auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) VALUES (
    v_kaur_id, v_kaur_id, v_kaur_id::text,
    format('{"sub":"%s","email":"%s"}', v_kaur_id, 'kaur@univ.ac.id')::jsonb,
    'email', now(), now(), now()
  );

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (v_kaur_id, 'kaur@univ.ac.id', 'Kepala Urusan (Kaur)', 'Kaur')
  ON CONFLICT (id) DO UPDATE SET role = 'Kaur', full_name = 'Kepala Urusan (Kaur)', email = 'kaur@univ.ac.id';

  -- 3. KABAG (View-Only)
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    recovery_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000', v_kabag_id, 'authenticated', 'authenticated',
    'kabag@univ.ac.id', v_encrypted_pw, now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Kepala Bagian (Kabag)","role":"Kabag"}'::jsonb,
    now(), now(), '', '', '', ''
  );

  INSERT INTO auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) VALUES (
    v_kabag_id, v_kabag_id, v_kabag_id::text,
    format('{"sub":"%s","email":"%s"}', v_kabag_id, 'kabag@univ.ac.id')::jsonb,
    'email', now(), now(), now()
  );

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (v_kabag_id, 'kabag@univ.ac.id', 'Kepala Bagian (Kabag)', 'Kabag')
  ON CONFLICT (id) DO UPDATE SET role = 'Kabag', full_name = 'Kepala Bagian (Kabag)', email = 'kabag@univ.ac.id';

  -- 4. DIREKTUR (View-Only)
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    recovery_sent_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, email_change, email_change_token_new, recovery_token
  ) VALUES (
    '00000000-0000-0000-0000-000000000000', v_dir_id, 'authenticated', 'authenticated',
    'direktur@univ.ac.id', v_encrypted_pw, now(), now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    '{"full_name":"Direktur Karir & Pengembangan Alumni","role":"Direktur Karir dan Pengembangan Alumni"}'::jsonb,
    now(), now(), '', '', '', ''
  );

  INSERT INTO auth.identities (
    id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
  ) VALUES (
    v_dir_id, v_dir_id, v_dir_id::text,
    format('{"sub":"%s","email":"%s"}', v_dir_id, 'direktur@univ.ac.id')::jsonb,
    'email', now(), now(), now()
  );

  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (v_dir_id, 'direktur@univ.ac.id', 'Direktur Karir & Pengembangan Alumni', 'Direktur Karir dan Pengembangan Alumni')
  ON CONFLICT (id) DO UPDATE SET role = 'Direktur Karir dan Pengembangan Alumni', full_name = 'Direktur Karir & Pengembangan Alumni', email = 'direktur@univ.ac.id';

END $$;
