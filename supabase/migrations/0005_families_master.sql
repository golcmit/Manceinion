-- Manceinion Migration 0005: Separate Family (House of Origin) Master table
-- Introduces public.families and links public.characters.family_id -> public.families.family_id

-- ============================================================================
-- 1. Create public.families table
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.families (
  family_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) > 0),
  reading text,
  pedigree public.pedigree_type,
  motto text,
  description text,
  created_by uuid REFERENCES public.users(user_id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Prevent duplicate family names ignoring case & surrounding whitespace
CREATE UNIQUE INDEX IF NOT EXISTS uq_families_name_lower
  ON public.families (lower(btrim(name)));

-- Trigram indexes for fuzzy / partial-match search
CREATE INDEX IF NOT EXISTS idx_families_name_trgm
  ON public.families USING gin (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_families_reading_trgm
  ON public.families USING gin (reading gin_trgm_ops);

-- updated_at trigger
DROP TRIGGER IF EXISTS trg_families_updated_at ON public.families;
CREATE TRIGGER trg_families_updated_at
  BEFORE UPDATE ON public.families
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 2. Add family_id foreign key to public.characters & backfill existing data
-- ============================================================================
ALTER TABLE public.characters
  ADD COLUMN IF NOT EXISTS family_id uuid REFERENCES public.families(family_id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_characters_family_id
  ON public.characters (family_id);

-- Backfill unique house_of_origin values into public.families
INSERT INTO public.families (name, created_by)
SELECT DISTINCT ON (lower(btrim(c.house_of_origin)))
  btrim(c.house_of_origin) AS name,
  c.author_id AS created_by
FROM public.characters AS c
WHERE c.house_of_origin IS NOT NULL
  AND char_length(btrim(c.house_of_origin)) > 0
ORDER BY lower(btrim(c.house_of_origin)), c.created_at ASC
ON CONFLICT DO NOTHING;

-- Link existing characters to their backfilled family_id
UPDATE public.characters AS c
SET family_id = f.family_id
FROM public.families AS f
WHERE c.family_id IS NULL
  AND c.house_of_origin IS NOT NULL
  AND char_length(btrim(c.house_of_origin)) > 0
  AND lower(btrim(c.house_of_origin)) = lower(btrim(f.name));

-- ============================================================================
-- 3. Grants & Row Level Security (RLS)
-- ============================================================================
GRANT SELECT, INSERT, UPDATE, DELETE ON public.families TO authenticated;

ALTER TABLE public.families ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Approved users can view all families" ON public.families;
CREATE POLICY "Approved users can view all families"
  ON public.families FOR SELECT
  TO authenticated
  USING (public.is_approved_user());

DROP POLICY IF EXISTS "Creators and Admins can insert families" ON public.families;
CREATE POLICY "Creators and Admins can insert families"
  ON public.families FOR INSERT
  TO authenticated
  WITH CHECK (
    public.can_create_content()
    AND (auth.uid() = created_by OR public.is_admin())
  );

DROP POLICY IF EXISTS "Creators can update only their own families" ON public.families;
CREATE POLICY "Creators can update only their own families"
  ON public.families FOR UPDATE
  TO authenticated
  USING (
    public.is_admin()
    OR (public.can_create_content() AND auth.uid() = created_by)
  )
  WITH CHECK (
    public.is_admin()
    OR (public.can_create_content() AND auth.uid() = created_by)
  );

DROP POLICY IF EXISTS "Creators can delete only their own families" ON public.families;
CREATE POLICY "Creators can delete only their own families"
  ON public.families FOR DELETE
  TO authenticated
  USING (
    public.is_admin()
    OR (public.can_create_content() AND auth.uid() = created_by)
  );

NOTIFY pgrst, 'reload schema';
