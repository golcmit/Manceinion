-- Manceinion Phase 1 Initial Schema
-- Based on Documents/conceptual_design.md and Documents/technical_specification.md

-- ============================================================================
-- 1. Extensions
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ============================================================================
-- 2. Enum Types
-- ============================================================================
CREATE TYPE public.user_role AS ENUM (
  'Admin',
  'Creator',
  'Viewer'
);

CREATE TYPE public.pedigree_type AS ENUM (
  'Pure-blood',
  'Half-blood',
  'Muggle-born',
  'Squib',
  'Muggle',
  'Unknown'
);

CREATE TYPE public.house_type AS ENUM (
  'Gryffindor',
  'Slytherin',
  'Ravenclaw',
  'Hufflepuff',
  'None'
);

-- ============================================================================
-- 3. Tables
-- ============================================================================

-- User (創作者 / 管理者 / 閲覧者)
CREATE TABLE public.users (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) > 0),
  role public.user_role NOT NULL DEFAULT 'Creator',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Wand (杖)
CREATE TABLE public.wands (
  wand_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.users(user_id) ON DELETE CASCADE,
  wood text NOT NULL CHECK (char_length(btrim(wood)) > 0),
  core text NOT NULL CHECK (char_length(btrim(core)) > 0),
  length numeric(5, 2) CHECK (length IS NULL OR length > 0),
  flexibility text,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Character (魔法使い・登場人物)
CREATE TABLE public.characters (
  character_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.users(user_id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) > 0),
  first_name text,
  last_name text,
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) > 0),
  house_of_origin text,
  alias text,
  year_of_enrolment integer NOT NULL CHECK (year_of_enrolment BETWEEN 900 AND 2500),
  date_of_birth date,
  pedigree public.pedigree_type NOT NULL DEFAULT 'Unknown',
  house public.house_type NOT NULL DEFAULT 'None',
  gender text,
  wand_id uuid REFERENCES public.wands(wand_id) ON DELETE SET NULL,
  fav_sub text,
  worst_sub text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  -- 血統による属性制約: Muggle / Squib は寮所属なし・杖なし
  CONSTRAINT chk_non_magical_attributes CHECK (
    pedigree NOT IN ('Muggle', 'Squib')
    OR (house = 'None' AND wand_id IS NULL)
  )
);

-- ============================================================================
-- 4. Indexes (B-tree & pg_trgm GIN)
-- ============================================================================
CREATE INDEX idx_characters_author_id ON public.characters (author_id);
CREATE INDEX idx_characters_year_of_enrolment ON public.characters (year_of_enrolment);
CREATE INDEX idx_characters_house ON public.characters (house);
CREATE INDEX idx_characters_pedigree ON public.characters (pedigree);
CREATE INDEX idx_characters_full_name_sort ON public.characters (lower(full_name));

CREATE INDEX idx_characters_full_name_trgm ON public.characters USING gin (full_name gin_trgm_ops);
CREATE INDEX idx_characters_first_name_trgm ON public.characters USING gin (first_name gin_trgm_ops);
CREATE INDEX idx_characters_last_name_trgm ON public.characters USING gin (last_name gin_trgm_ops);
CREATE INDEX idx_characters_display_name_trgm ON public.characters USING gin (display_name gin_trgm_ops);
CREATE INDEX idx_characters_alias_trgm ON public.characters USING gin (alias gin_trgm_ops);
CREATE INDEX idx_characters_house_of_origin_trgm ON public.characters USING gin (house_of_origin gin_trgm_ops);

CREATE INDEX idx_wands_author_id ON public.wands (author_id);

-- ============================================================================
-- 5. Functions & Triggers
-- ============================================================================

-- updated_at 自動更新
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_wands_updated_at
  BEFORE UPDATE ON public.wands
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_characters_updated_at
  BEFORE UPDATE ON public.characters
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 英国学年度自動算出 + 血統整合性 + display_name 自動導出
CREATE OR REPLACE FUNCTION public.enforce_character_domain_rules()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  dob_year integer;
  dob_month integer;
  dob_day integer;
  derived_name text;
BEGIN
  -- 1. Date_of_Birth が入力されている場合、9月1日境界で Year_of_Enrolment を自動算出
  --    9月1日以前生まれ: 誕生年 + 11
  --    9月2日以降生まれ: 誕生年 + 12
  IF NEW.date_of_birth IS NOT NULL THEN
    dob_year := EXTRACT(YEAR FROM NEW.date_of_birth)::integer;
    dob_month := EXTRACT(MONTH FROM NEW.date_of_birth)::integer;
    dob_day := EXTRACT(DAY FROM NEW.date_of_birth)::integer;

    IF (dob_month < 9) OR (dob_month = 9 AND dob_day = 1) THEN
      NEW.year_of_enrolment := dob_year + 11;
    ELSE
      NEW.year_of_enrolment := dob_year + 12;
    END IF;
  END IF;

  -- 2. Muggle / Squib の場合は House = None, Wand_ID = NULL に強制正規化
  IF NEW.pedigree IN ('Muggle', 'Squib') THEN
    NEW.house := 'None';
    NEW.wand_id := NULL;
  END IF;

  -- 3. Display_Name 未入力時は First_Name + Last_Name、それも空なら Full_Name から自動導出
  IF NEW.display_name IS NULL OR char_length(btrim(NEW.display_name)) = 0 THEN
    derived_name := NULLIF(btrim(concat_ws(' ', NEW.first_name, NEW.last_name)), '');
    NEW.display_name := COALESCE(derived_name, NEW.full_name);
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_characters_domain_rules
  BEFORE INSERT OR UPDATE ON public.characters
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_character_domain_rules();

-- auth.users 新規作成時に public.users を自動作成
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  initial_name text;
BEGIN
  initial_name := COALESCE(
    NULLIF(btrim(NEW.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(btrim(NEW.raw_user_meta_data ->> 'name'), ''),
    split_part(COALESCE(NEW.email, 'user'), '@', 1)
  );

  INSERT INTO public.users (user_id, display_name, role)
  VALUES (NEW.id, initial_name, 'Creator')
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- ============================================================================
-- 6. Row Level Security (RLS)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.users WHERE user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'Admin', false);
$$;

CREATE OR REPLACE FUNCTION public.can_create_content()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() IN ('Admin', 'Creator'), false);
$$;

-- Enable RLS
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.characters ENABLE ROW LEVEL SECURITY;

-- users policies
CREATE POLICY "Authenticated users can view all user profiles"
  ON public.users FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can update own display_name or Admin can update any user"
  ON public.users FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (
      auth.uid() = user_id
      AND role = public.current_user_role()
    )
  );

-- wands policies
CREATE POLICY "Authenticated users can view all wands"
  ON public.wands FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Creators and Admins can insert their own wands"
  ON public.wands FOR INSERT
  TO authenticated
  WITH CHECK (
    public.can_create_content()
    AND (auth.uid() = author_id OR public.is_admin())
  );

CREATE POLICY "Creators can update only their own wands"
  ON public.wands FOR UPDATE
  TO authenticated
  USING (auth.uid() = author_id OR public.is_admin())
  WITH CHECK (auth.uid() = author_id OR public.is_admin());

CREATE POLICY "Creators can delete only their own wands"
  ON public.wands FOR DELETE
  TO authenticated
  USING (auth.uid() = author_id OR public.is_admin());

-- characters policies
CREATE POLICY "Authenticated users can view all characters"
  ON public.characters FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Creators and Admins can insert their own characters"
  ON public.characters FOR INSERT
  TO authenticated
  WITH CHECK (
    public.can_create_content()
    AND (auth.uid() = author_id OR public.is_admin())
  );

CREATE POLICY "Creators can update only their own characters"
  ON public.characters FOR UPDATE
  TO authenticated
  USING (auth.uid() = author_id OR public.is_admin())
  WITH CHECK (auth.uid() = author_id OR public.is_admin());

CREATE POLICY "Creators can delete only their own characters"
  ON public.characters FOR DELETE
  TO authenticated
  USING (auth.uid() = author_id OR public.is_admin());
