-- ═══════════════════════════════════════════════════════════════════════════
-- SERENA MESSENGER — AUTH FIX PATCH v3 (FINAL)
-- Root causes fixed:
--   1. Column "passwordhash" (lowercase in DB) ≠ "passwordHash" in trigger
--      → Rename column to properly-quoted "passwordHash"
--   2. on_auth_user_created trigger broken / missing → recreate SECURITY DEFINER
--   3. otp_store missing UPDATE policy → upsert fails for anon clients
--
-- Run this ENTIRE script in: Supabase → SQL Editor → New Query → Run
-- ═══════════════════════════════════════════════════════════════════════════

-- ─────────────────────────────────────────────────────────────────────────
-- STEP 1: Rename the column so it is stored as case-sensitive "passwordHash"
--         (PostgreSQL lowercases unquoted identifiers at CREATE TABLE time)
-- ─────────────────────────────────────────────────────────────────────────
DO $$
BEGIN
  -- Only rename if the lower-case version exists (safe re-run)
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name   = 'users'
      AND column_name  = 'passwordhash'
  ) THEN
    ALTER TABLE public.users RENAME COLUMN passwordhash TO "passwordHash";
  END IF;
END;
$$;

-- ─────────────────────────────────────────────────────────────────────────
-- STEP 2: Drop any existing broken trigger + function
-- ─────────────────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

-- ─────────────────────────────────────────────────────────────────────────
-- STEP 3: Create the robust trigger function
--   • SECURITY DEFINER  → bypasses all RLS (runs as function owner)
--   • EXCEPTION handler → NEVER blocks auth user creation even if PG fails
--   • Unique handle generation with counter loop
--   • ON CONFLICT (id) DO UPDATE → safe for re-signups
-- ─────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_name    TEXT;
  v_handle  TEXT;
  v_base    TEXT;
  v_counter INT := 0;
BEGIN
  -- Extract display name from Supabase Auth metadata (options.data.name)
  v_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data->>'name'),      ''),
    NULLIF(TRIM(NEW.raw_user_meta_data->>'full_name'), ''),
    NULLIF(TRIM(split_part(COALESCE(NEW.email, ''), '@', 1)), ''),
    'User'
  );

  -- Build alphanumeric handle base (min 3 chars)
  v_base := lower(regexp_replace(v_name, '[^a-zA-Z0-9]', '', 'g'));
  IF length(v_base) < 3 THEN v_base := 'user'; END IF;

  v_handle := v_base;

  -- Guarantee uniqueness
  WHILE EXISTS (SELECT 1 FROM public.users WHERE handle = v_handle) LOOP
    v_counter := v_counter + 1;
    v_handle  := v_base || v_counter::TEXT;
  END LOOP;

  -- Upsert the profile row (ON CONFLICT = safe re-run for same user)
  INSERT INTO public.users (id, name, handle, email, phone, "passwordHash")
  VALUES (
    NEW.id,
    v_name,
    v_handle,
    NEW.email,
    NEW.phone,
    'supabase-auth'
  )
  ON CONFLICT (id) DO UPDATE
    SET
      email = COALESCE(EXCLUDED.email, public.users.email),
      phone = COALESCE(EXCLUDED.phone, public.users.phone),
      name  = CASE
                WHEN public.users.name = 'User' THEN EXCLUDED.name
                ELSE public.users.name
              END;

  RETURN NEW;

EXCEPTION WHEN OTHERS THEN
  -- Log the error but do NOT re-raise — this ensures auth user creation
  -- always succeeds even if the profile insert fails for any reason.
  RAISE WARNING 'handle_new_user: % %', SQLERRM, SQLSTATE;
  RETURN NEW;
END;
$$;

GRANT EXECUTE ON FUNCTION public.handle_new_user() TO postgres, service_role;

-- ─────────────────────────────────────────────────────────────────────────
-- STEP 4: Attach the trigger to auth.users
-- ─────────────────────────────────────────────────────────────────────────
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ─────────────────────────────────────────────────────────────────────────
-- STEP 5: otp_store — full RLS policy set (INSERT + SELECT + UPDATE + DELETE)
-- ─────────────────────────────────────────────────────────────────────────
ALTER TABLE public.otp_store ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can insert OTP"                ON public.otp_store;
DROP POLICY IF EXISTS "Anyone can read OTP for verification" ON public.otp_store;
DROP POLICY IF EXISTS "Anyone can update OTP"               ON public.otp_store;
DROP POLICY IF EXISTS "Anyone can delete OTP"               ON public.otp_store;

CREATE POLICY "Anyone can insert OTP"
  ON public.otp_store FOR INSERT WITH CHECK (true);

CREATE POLICY "Anyone can read OTP for verification"
  ON public.otp_store FOR SELECT USING (true);

CREATE POLICY "Anyone can update OTP"
  ON public.otp_store FOR UPDATE USING (true) WITH CHECK (true);

CREATE POLICY "Anyone can delete OTP"
  ON public.otp_store FOR DELETE USING (true);

-- ─────────────────────────────────────────────────────────────────────────
-- STEP 6: users table RLS
-- ─────────────────────────────────────────────────────────────────────────
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users are viewable by everyone"     ON public.users;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.users;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.users;

CREATE POLICY "Users are viewable by everyone"
  ON public.users FOR SELECT USING (true);

CREATE POLICY "Users can insert their own profile"
  ON public.users FOR INSERT WITH CHECK (
    auth.uid() = id OR auth.uid() IS NOT NULL
  );

CREATE POLICY "Users can update their own profile"
  ON public.users FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- ─────────────────────────────────────────────────────────────────────────
-- VERIFICATION — Results of these SELECTs confirm the fix worked
-- ─────────────────────────────────────────────────────────────────────────

-- 1. Confirm "passwordHash" column exists (should return 1 row)
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name   = 'users'
  AND column_name  = 'passwordHash';

-- 2. Confirm trigger on auth.users
SELECT tgname, tgenabled
FROM pg_trigger t
JOIN pg_class c  ON t.tgrelid = c.oid
JOIN pg_namespace n ON c.relnamespace = n.oid
WHERE n.nspname = 'auth' AND c.relname = 'users' AND tgname = 'on_auth_user_created';

-- 3. Confirm all 7 policies exist (4 for otp_store, 3 for users)
SELECT tablename, policyname, cmd
FROM pg_policies
WHERE tablename IN ('otp_store', 'users')
ORDER BY tablename, policyname;

-- ─────────────────────────────────────────────────────────────────────────
-- STEP 7: Storage Bucket Setup (avatars)
-- ─────────────────────────────────────────────────────────────────────────
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public avatars" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload avatars" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can update avatars" ON storage.objects;

CREATE POLICY "Public avatars"
ON storage.objects FOR SELECT
USING (bucket_id = 'avatars');

CREATE POLICY "Authenticated users can upload avatars"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can update avatars"
ON storage.objects FOR UPDATE
USING (bucket_id = 'avatars' AND auth.role() = 'authenticated');
