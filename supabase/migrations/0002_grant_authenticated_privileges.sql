-- Manceinion Migration 0002: Grant table & function privileges to authenticated role
-- PostgreSQL evaluates table-level GRANT privileges before RLS policies.
-- RLS remains enabled on all tables, so ownership and role restrictions are strictly enforced.

GRANT USAGE ON SCHEMA public TO authenticated;

GRANT SELECT, UPDATE ON public.users TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.wands TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.characters TO authenticated;

GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_create_content() TO authenticated;

-- Backfill any existing auth.users rows that do not yet have a public.users profile
INSERT INTO public.users (user_id, display_name, role)
SELECT
  au.id,
  COALESCE(
    NULLIF(btrim(au.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(btrim(au.raw_user_meta_data ->> 'name'), ''),
    split_part(COALESCE(au.email, 'user'), '@', 1)
  ),
  'Creator'::public.user_role
FROM auth.users AS au
LEFT JOIN public.users AS pu ON pu.user_id = au.id
WHERE pu.user_id IS NULL;
