-- Manceinion Migration 0006: Comprehensive Security Hardening
-- 1. Strict anon/PUBLIC privilege revocation
-- 2. Hide Pending users from non-Admin approved users
-- 3. Enforce 1:1 character <-> wand ownership & automatic orphan wand cleanup in DB
-- 4. Enforce DB-level text length CHECK constraints across all tables

-- ============================================================================
-- 1. Revoke default PUBLIC / anon privileges on tables and SECURITY DEFINER functions
-- ============================================================================
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_create_content() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_approved_user() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_create_content() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_approved_user() TO authenticated;

-- ============================================================================
-- 2. Tighten public.users SELECT policy (Pending users visible only to self & Admin)
-- ============================================================================
DROP POLICY IF EXISTS "Approved users can view all profiles; pending users can view own profile" ON public.users;
CREATE POLICY "Approved users can view approved profiles; Pending visible only to self and Admin"
  ON public.users FOR SELECT
  TO authenticated
  USING (
    auth.uid() = user_id
    OR public.is_admin()
    OR (public.is_approved_user() AND role <> 'Pending')
  );

-- ============================================================================
-- 3. Character <-> Wand 1:1 ownership integrity & automatic orphan wand cleanup
-- ============================================================================

-- Ensure a single wand cannot be shared across multiple characters
CREATE UNIQUE INDEX IF NOT EXISTS uq_characters_wand_id
  ON public.characters (wand_id)
  WHERE wand_id IS NOT NULL;

-- Enforce that characters.wand_id belongs to the same author_id (or caller is Admin)
CREATE OR REPLACE FUNCTION public.enforce_character_wand_ownership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  wand_owner uuid;
BEGIN
  IF NEW.wand_id IS NOT NULL THEN
    SELECT author_id INTO wand_owner
    FROM public.wands
    WHERE wand_id = NEW.wand_id;

    IF wand_owner IS NULL THEN
      RAISE EXCEPTION 'Referenced wand does not exist'
        USING ERRCODE = '23503';
    END IF;

    IF wand_owner <> NEW.author_id AND NOT public.is_admin() THEN
      RAISE EXCEPTION 'Cannot attach a wand owned by another user'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_character_wand_ownership() FROM PUBLIC, anon;

DROP TRIGGER IF EXISTS trg_characters_wand_ownership ON public.characters;
CREATE TRIGGER trg_characters_wand_ownership
  BEFORE INSERT OR UPDATE OF wand_id, author_id ON public.characters
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_character_wand_ownership();

-- Automatically delete orphaned wand when its owning character is deleted or unlinked
CREATE OR REPLACE FUNCTION public.cleanup_orphaned_wand()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.wand_id IS NOT NULL THEN
      DELETE FROM public.wands WHERE wand_id = OLD.wand_id;
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF OLD.wand_id IS NOT NULL AND OLD.wand_id IS DISTINCT FROM NEW.wand_id THEN
      DELETE FROM public.wands WHERE wand_id = OLD.wand_id;
    END IF;
    RETURN NEW;
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.cleanup_orphaned_wand() FROM PUBLIC, anon;

DROP TRIGGER IF EXISTS trg_characters_cleanup_wand ON public.characters;
CREATE TRIGGER trg_characters_cleanup_wand
  AFTER UPDATE OF wand_id OR DELETE ON public.characters
  FOR EACH ROW
  EXECUTE FUNCTION public.cleanup_orphaned_wand();

-- ============================================================================
-- 4. DB-level max length CHECK constraints (PostgREST payload protection)
-- ============================================================================

-- users
ALTER TABLE public.users
  DROP CONSTRAINT IF EXISTS chk_users_display_name_len,
  ADD CONSTRAINT chk_users_display_name_len CHECK (char_length(display_name) <= 40);

-- families
ALTER TABLE public.families
  DROP CONSTRAINT IF EXISTS chk_families_name_len,
  ADD CONSTRAINT chk_families_name_len CHECK (char_length(name) <= 80),
  DROP CONSTRAINT IF EXISTS chk_families_reading_len,
  ADD CONSTRAINT chk_families_reading_len CHECK (reading IS NULL OR char_length(reading) <= 120),
  DROP CONSTRAINT IF EXISTS chk_families_motto_len,
  ADD CONSTRAINT chk_families_motto_len CHECK (motto IS NULL OR char_length(motto) <= 200),
  DROP CONSTRAINT IF EXISTS chk_families_description_len,
  ADD CONSTRAINT chk_families_description_len CHECK (description IS NULL OR char_length(description) <= 4000);

-- wands
ALTER TABLE public.wands
  DROP CONSTRAINT IF EXISTS chk_wands_wood_len,
  ADD CONSTRAINT chk_wands_wood_len CHECK (char_length(wood) <= 100),
  DROP CONSTRAINT IF EXISTS chk_wands_core_len,
  ADD CONSTRAINT chk_wands_core_len CHECK (char_length(core) <= 100),
  DROP CONSTRAINT IF EXISTS chk_wands_length_max,
  ADD CONSTRAINT chk_wands_length_max CHECK (length IS NULL OR length <= 1000),
  DROP CONSTRAINT IF EXISTS chk_wands_flexibility_len,
  ADD CONSTRAINT chk_wands_flexibility_len CHECK (flexibility IS NULL OR char_length(flexibility) <= 100),
  DROP CONSTRAINT IF EXISTS chk_wands_description_len,
  ADD CONSTRAINT chk_wands_description_len CHECK (description IS NULL OR char_length(description) <= 2000);

-- characters
ALTER TABLE public.characters
  DROP CONSTRAINT IF EXISTS chk_characters_full_name_len,
  ADD CONSTRAINT chk_characters_full_name_len CHECK (char_length(full_name) <= 200),
  DROP CONSTRAINT IF EXISTS chk_characters_first_name_len,
  ADD CONSTRAINT chk_characters_first_name_len CHECK (first_name IS NULL OR char_length(first_name) <= 100),
  DROP CONSTRAINT IF EXISTS chk_characters_last_name_len,
  ADD CONSTRAINT chk_characters_last_name_len CHECK (last_name IS NULL OR char_length(last_name) <= 100),
  DROP CONSTRAINT IF EXISTS chk_characters_display_name_len,
  ADD CONSTRAINT chk_characters_display_name_len CHECK (char_length(display_name) <= 120),
  DROP CONSTRAINT IF EXISTS chk_characters_house_of_origin_len,
  ADD CONSTRAINT chk_characters_house_of_origin_len CHECK (house_of_origin IS NULL OR char_length(house_of_origin) <= 120),
  DROP CONSTRAINT IF EXISTS chk_characters_alias_len,
  ADD CONSTRAINT chk_characters_alias_len CHECK (alias IS NULL OR char_length(alias) <= 300),
  DROP CONSTRAINT IF EXISTS chk_characters_gender_len,
  ADD CONSTRAINT chk_characters_gender_len CHECK (gender IS NULL OR char_length(gender) <= 60),
  DROP CONSTRAINT IF EXISTS chk_characters_fav_sub_len,
  ADD CONSTRAINT chk_characters_fav_sub_len CHECK (fav_sub IS NULL OR char_length(fav_sub) <= 120),
  DROP CONSTRAINT IF EXISTS chk_characters_worst_sub_len,
  ADD CONSTRAINT chk_characters_worst_sub_len CHECK (worst_sub IS NULL OR char_length(worst_sub) <= 120),
  DROP CONSTRAINT IF EXISTS chk_characters_notes_len,
  ADD CONSTRAINT chk_characters_notes_len CHECK (notes IS NULL OR char_length(notes) <= 10000);

NOTIFY pgrst, 'reload schema';
