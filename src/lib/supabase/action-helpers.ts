import type { PostgrestError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

export async function requireAuthenticatedClient() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  return { supabase, user };
}

export function mapDatabaseError(
  context: string,
  error: PostgrestError,
  fallbackMessage: string,
  options?: { duplicateMessage?: string }
): string {
  console.error(`[${context}] Database error`, {
    code: error.code,
    message: error.message,
  });

  switch (error.code) {
    case "23505":
      return options?.duplicateMessage ?? "すでに同じデータが登録されています。";
    case "42501":
      return "この操作を行う権限がありません。";
    case "23514":
      return "入力内容が制約条件を満たしていません（文字数や値の範囲を確認してください）。";
    case "23503":
      return "参照先のデータが見つかりませんでした。";
    case "22P02":
      return "入力データの形式が不正です。";
    default:
      return fallbackMessage;
  }
}
