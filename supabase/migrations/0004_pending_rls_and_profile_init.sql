-- Manceinion Migration 0004: Pending role default, profile initialization flag, and tightened RLS
-- Run this migration AFTER 0003_add_pending_role_enum.sql has been committed.

-- ============================================================================
-- 1. Schema updates on public.users
-- ============================================================================

-- Existing users are already active/initialized; new users default to false
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS is_profile_initialized boolean NOT NULL DEFAULT true;

ALTER TABLE public.users
  ALTER COLUMN is_profile_initialized SET DEFAULT false;

-- Newly created users default to 'Pending' until an Admin approves them
ALTER TABLE public.users
  ALTER COLUMN role SET DEFAULT 'Pending';

-- ============================================================================
-- 2. Update auth signup trigger (do not copy Google/Discord name; assign Pending)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (user_id, display_name, role, is_profile_initialized)
  VALUES (NEW.id, '未設定', 'Pending', false)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- ============================================================================
-- 3. Helper function & tightened RLS policies (block Pending users from data)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_approved_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('Admin', 'Creator', 'Viewer'), false);
$$;

GRANT EXECUTE ON FUNCTION public.is_approved_user() TO authenticated;

-- users policies
DROP POLICY IF EXISTS "Authenticated users can view all user profiles" ON public.users;
CREATE POLICY "Approved users can view all profiles; pending users can view own profile"
  ON public.users FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_approved_user());

DROP POLICY IF EXISTS "Users can update own display_name or Admin can update any user" ON public.users;
CREATE POLICY "Approved users can update own profile or Admin can update any user"
  ON public.users FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    OR (public.is_approved_user() AND auth.uid() = user_id)
  )
  WITH CHECK (
    public.is_admin()
    OR (
      public.is_approved_user()
      AND auth.uid() = user_id
      AND role = public.current_user_role()
    )
  );

-- wands policies
DROP POLICY IF EXISTS "Authenticated users can view all wands" ON public.wands;
CREATE POLICY "Approved users can view all wands"
  ON public.wands FOR SELECT
  TO authenticated
  USING (public.is_approved_user());

DROP POLICY IF EXISTS "Creators can update only their own wands" ON public.wands;
CREATE POLICY "Creators can update only their own wands"
  ON public.wands FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    OR (public.can_create_content() AND auth.uid() = author_id)
  )
  WITH CHECK (
    public.is_admin()
    OR (public.can_create_content() AND auth.uid() = author_id)
  );

DROP POLICY IF EXISTS "Creators can delete only their own wands" ON public.wands;
CREATE POLICY "Creators can delete only their own wands"
  ON public.wands FOR DELETE
  TO authenticated
  USING (
    public.is_admin()
    OR (public.can_create_content() AND auth.uid() = author_id)
  );

-- characters policies
DROP POLICY IF EXISTS "Authenticated users can view all characters" ON public.characters;
CREATE POLICY "Approved users can view all characters"
  ON public.characters FOR SELECT
  TO authenticated
  USING (public.is_approved_user());

DROP POLICY IF EXISTS "Creators can update only their own characters" ON public.characters;
CREATE POLICY "Creators can update only their own characters"
  ON public.characters FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    OR (public.can_create_content() AND auth.uid() = author_id)
  )
  WITH CHECK (
    public.is_admin()
    OR (public.can_create_content() AND auth.uid() = author_id)
  );

DROP POLICY IF EXISTS "Creators can delete only their own characters" ON public.characters;
CREATE POLICY "Creators can delete only their own characters"
  ON public.characters FOR DELETE
  TO authenticated
  USING (
    public.is_admin()
    OR (public.can_create_content() AND auth.uid() = author_id)
  );
