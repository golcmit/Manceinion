"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { FamilyRow, PedigreeType } from "@/lib/supabase/database.types";
import type { ActionResult } from "./characters";

export interface FamilyFormInput {
  name: string;
  reading?: string | null;
  pedigree?: PedigreeType | null;
  motto?: string | null;
  description?: string | null;
}

const VALID_PEDIGREES = new Set<PedigreeType>([
  "Pure-blood",
  "Half-blood",
  "Muggle-born",
  "Squib",
  "Muggle",
  "Unknown",
]);

function cleanOptionalText(value?: string | null): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function validateFamilyInput(input: FamilyFormInput): {
  name: string;
  reading: string | null;
  pedigree: PedigreeType | null;
  motto: string | null;
  description: string | null;
} {
  const name = input.name.trim();
  if (!name) {
    throw new Error("家系名は必須です。");
  }
  if (name.length > 80) {
    throw new Error("家系名は80文字以内で入力してください。");
  }

  let pedigree: PedigreeType | null = null;
  if (input.pedigree) {
    if (!VALID_PEDIGREES.has(input.pedigree)) {
      throw new Error("不正な血統区分が指定されました。");
    }
    pedigree = input.pedigree;
  }

  return {
    name,
    reading: cleanOptionalText(input.reading),
    pedigree,
    motto: cleanOptionalText(input.motto),
    description: cleanOptionalText(input.description),
  };
}

export async function createFamilyAction(
  input: FamilyFormInput
): Promise<ActionResult<{ family: FamilyRow }>> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { ok: false, error: "ログインが必要です。" };
    }

    const normalized = validateFamilyInput(input);

    const { data: created, error } = await supabase
      .from("families")
      .insert({
        name: normalized.name,
        reading: normalized.reading,
        pedigree: normalized.pedigree,
        motto: normalized.motto,
        description: normalized.description,
        created_by: user.id,
      })
      .select("*")
      .single();

    if (error) {
      if (error.code === "23505") {
        return {
          ok: false,
          error: `家系「${normalized.name}」はすでに登録されています。`,
        };
      }
      return {
        ok: false,
        error: `家系の登録に失敗しました: ${error.message}`,
      };
    }

    revalidatePath("/");
    return { ok: true, data: { family: created } };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "予期しないエラーが発生しました。",
    };
  }
}

export async function updateFamilyAction(
  familyId: string,
  input: FamilyFormInput
): Promise<ActionResult<{ family: FamilyRow }>> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { ok: false, error: "ログインが必要です。" };
    }

    const normalized = validateFamilyInput(input);

    const { data: updated, error } = await supabase
      .from("families")
      .update({
        name: normalized.name,
        reading: normalized.reading,
        pedigree: normalized.pedigree,
        motto: normalized.motto,
        description: normalized.description,
      })
      .eq("family_id", familyId)
      .select("*")
      .maybeSingle();

    if (error) {
      if (error.code === "23505") {
        return {
          ok: false,
          error: `家系「${normalized.name}」はすでに登録されています。`,
        };
      }
      return {
        ok: false,
        error: `家系の更新に失敗しました: ${error.message}`,
      };
    }

    if (!updated) {
      return {
        ok: false,
        error: "家系の更新権限がないか、対象の家系が見つかりませんでした。",
      };
    }

    revalidatePath("/");
    return { ok: true, data: { family: updated } };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "予期しないエラーが発生しました。",
    };
  }
}

export async function deleteFamilyAction(
  familyId: string
): Promise<ActionResult> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { ok: false, error: "ログインが必要です。" };
    }

    const { data: deleted, error } = await supabase
      .from("families")
      .delete()
      .eq("family_id", familyId)
      .select("family_id")
      .maybeSingle();

    if (error) {
      return {
        ok: false,
        error: `家系の削除に失敗しました: ${error.message}`,
      };
    }

    if (!deleted) {
      return {
        ok: false,
        error: "家系の削除権限がないか、対象の家系が見つかりませんでした。",
      };
    }

    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "予期しないエラーが発生しました。",
    };
  }
}
