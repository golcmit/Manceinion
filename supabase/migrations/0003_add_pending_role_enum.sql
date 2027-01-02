-- Manceinion Migration 0003: Add 'Pending' value to public.user_role enum
-- Note: PostgreSQL requires ALTER TYPE ... ADD VALUE to be committed in its own
-- transaction before the new enum value can be referenced in defaults, functions, or policies.

ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'Pending';
