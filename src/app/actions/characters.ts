"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { HouseType, PedigreeType } from "@/lib/supabase/database.types";
import {
  calculateEnrolmentYear,
  normalizeCharacterDomainAttributes,
} from "@/lib/domain/school-year";

export interface WandInput {
  wood: string;
  core: string;
  length?: number | null;
  flexibility?: string | null;
  description?: string | null;
}

export interface CharacterFormInput {
  full_name: string;
  first_name?: string | null;
  last_name?: string | null;
  display_name?: string | null;
  family_id?: string | null;
  house_of_origin?: string | null;
  alias?: string | null;
  year_of_enrolment: number;
  date_of_birth?: string | null;
  pedigree: PedigreeType;
  house: HouseType;
  gender?: string | null;
  fav_sub?: string | null;
  worst_sub?: string | null;
  notes?: string | null;
  wand?: WandInput | null;
}

export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string };

const VALID_PEDIGREES = new Set<PedigreeType>([
  "Pure-blood",
  "Half-blood",
  "Muggle-born",
  "Squib",
  "Muggle",
  "Unknown",
]);

const VALID_HOUSES = new Set<HouseType>([
  "Gryffindor",
  "Slytherin",
  "Ravenclaw",
  "Hufflepuff",
  "None",
]);

function cleanOptionalText(value?: string | null): string | null {
  if (value == null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function validateAndNormalizeInput(input: CharacterFormInput): {
  full_name: string;
  first_name: string | null;
  last_name: string | null;
  display_name: string;
  family_id: string | null;
  house_of_origin: string | null;
  alias: string | null;
  year_of_enrolment: number;
  date_of_birth: string | null;
  pedigree: PedigreeType;
  house: HouseType;
  gender: string | null;
  fav_sub: string | null;
  worst_sub: string | null;
  notes: string | null;
  wand: WandInput | null;
} {
  const fullName = input.full_name.trim();
  if (!fullName) {
    throw new Error("原語フルネーム（Full Name）は必須です。");
  }

  if (!VALID_PEDIGREES.has(input.pedigree)) {
    throw new Error("不正な血統区分が指定されました。");
  }

  if (!VALID_HOUSES.has(input.house)) {
    throw new Error("不正な所属寮が指定されました。");
  }

  const firstName = cleanOptionalText(input.first_name);
  const lastName = cleanOptionalText(input.last_name);
  const rawDisplayName = cleanOptionalText(input.display_name);
  const derivedDisplayName =
    rawDisplayName ??
    ([firstName, lastName].filter(Boolean).join(" ").trim() || fullName);

  const dob = cleanOptionalText(input.date_of_birth);
  let yearOfEnrolment: number;
  if (dob) {
    yearOfEnrolment = calculateEnrolmentYear(dob);
  } else {
    if (
      !Number.isInteger(input.year_of_enrolment) ||
      input.year_of_enrolment < 900 ||
      input.year_of_enrolment > 2500
    ) {
      throw new Error("入学年度は 900〜2500 の整数で入力してください。");
    }
    yearOfEnrolment = input.year_of_enrolment;
  }

  const isNonMagical =
    input.pedigree === "Muggle" || input.pedigree === "Squib";

  let normalizedWand: WandInput | null = null;
  if (!isNonMagical && input.wand) {
    const wood = input.wand.wood.trim();
    const core = input.wand.core.trim();
    if (wood || core) {
      if (!wood || !core) {
        throw new Error("杖を登録する場合は「木材」と「芯」の両方を入力してください。");
      }
      const parsedLength =
        input.wand.length != null && !Number.isNaN(Number(input.wand.length))
          ? Number(input.wand.length)
          : null;
      if (parsedLength !== null && parsedLength <= 0) {
        throw new Error("杖の長さは正の数値で入力してください。");
      }
      normalizedWand = {
        wood,
        core,
        length: parsedLength,
        flexibility: cleanOptionalText(input.wand.flexibility),
        description: cleanOptionalText(input.wand.description),
      };
    }
  }

  const domainNormalized = normalizeCharacterDomainAttributes({
    pedigree: input.pedigree,
    house: input.house,
    wandId: normalizedWand ? "pending" : null,
  });

  return {
    full_name: fullName,
    first_name: firstName,
    last_name: lastName,
    display_name: derivedDisplayName,
    family_id: cleanOptionalText(input.family_id),
    house_of_origin: cleanOptionalText(input.house_of_origin),
    alias: cleanOptionalText(input.alias),
    year_of_enrolment: yearOfEnrolment,
    date_of_birth: dob,
    pedigree: domainNormalized.pedigree,
    house: domainNormalized.house,
    gender: cleanOptionalText(input.gender),
    fav_sub: cleanOptionalText(input.fav_sub),
    worst_sub: cleanOptionalText(input.worst_sub),
    notes: cleanOptionalText(input.notes),
    wand: domainNormalized.wandId ? normalizedWand : null,
  };
}

export async function createCharacterAction(
  input: CharacterFormInput
): Promise<ActionResult<{ characterId: string }>> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { ok: false, error: "ログインが必要です。" };
    }

    const normalized = validateAndNormalizeInput(input);
    let wandId: string | null = null;
    let syncedHouseOfOrigin = normalized.house_of_origin;

    if (normalized.family_id) {
      const { data: fam } = await supabase
        .from("families")
        .select("name")
        .eq("family_id", normalized.family_id)
        .maybeSingle();
      syncedHouseOfOrigin = fam?.name ?? null;
    } else {
      syncedHouseOfOrigin = null;
    }

    if (normalized.wand) {
      const { data: createdWand, error: wandError } = await supabase
        .from("wands")
        .insert({
          author_id: user.id,
          wood: normalized.wand.wood,
          core: normalized.wand.core,
          length: normalized.wand.length ?? null,
          flexibility: normalized.wand.flexibility ?? null,
          description: normalized.wand.description ?? null,
        })
        .select("wand_id")
        .single();

      if (wandError) {
        return { ok: false, error: `杖の登録に失敗しました: ${wandError.message}` };
      }
      wandId = createdWand.wand_id;
    }

    const { data: createdChar, error: charError } = await supabase
      .from("characters")
      .insert({
        author_id: user.id,
        full_name: normalized.full_name,
        first_name: normalized.first_name,
        last_name: normalized.last_name,
        display_name: normalized.display_name,
        family_id: normalized.family_id,
        house_of_origin: syncedHouseOfOrigin,
        alias: normalized.alias,
        year_of_enrolment: normalized.year_of_enrolment,
        date_of_birth: normalized.date_of_birth,
        pedigree: normalized.pedigree,
        house: normalized.house,
        gender: normalized.gender,
        wand_id: wandId,
        fav_sub: normalized.fav_sub,
        worst_sub: normalized.worst_sub,
        notes: normalized.notes,
      })
      .select("character_id")
      .single();

    if (charError) {
      return {
        ok: false,
        error: `キャラクター登録に失敗しました: ${charError.message}`,
      };
    }

    revalidatePath("/");
    return { ok: true, data: { characterId: createdChar.character_id } };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "予期しないエラーが発生しました。",
    };
  }
}

export async function updateCharacterAction(
  characterId: string,
  input: CharacterFormInput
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

    const { data: existing, error: fetchError } = await supabase
      .from("characters")
      .select("character_id, author_id, wand_id")
      .eq("character_id", characterId)
      .single();

    if (fetchError || !existing) {
      return { ok: false, error: "対象のキャラクターが見つかりません。" };
    }

    const normalized = validateAndNormalizeInput(input);
    let nextWandId: string | null = existing.wand_id;
    let syncedHouseOfOrigin = normalized.house_of_origin;

    if (normalized.family_id) {
      const { data: fam } = await supabase
        .from("families")
        .select("name")
        .eq("family_id", normalized.family_id)
        .maybeSingle();
      syncedHouseOfOrigin = fam?.name ?? null;
    } else {
      syncedHouseOfOrigin = null;
    }

    if (normalized.wand) {
      if (existing.wand_id) {
        const { error: wandUpdateError } = await supabase
          .from("wands")
          .update({
            wood: normalized.wand.wood,
            core: normalized.wand.core,
            length: normalized.wand.length ?? null,
            flexibility: normalized.wand.flexibility ?? null,
            description: normalized.wand.description ?? null,
          })
          .eq("wand_id", existing.wand_id);

        if (wandUpdateError) {
          return {
            ok: false,
            error: `杖の更新に失敗しました: ${wandUpdateError.message}`,
          };
        }
      } else {
        const { data: newWand, error: wandInsertError } = await supabase
          .from("wands")
          .insert({
            author_id: existing.author_id,
            wood: normalized.wand.wood,
            core: normalized.wand.core,
            length: normalized.wand.length ?? null,
            flexibility: normalized.wand.flexibility ?? null,
            description: normalized.wand.description ?? null,
          })
          .select("wand_id")
          .single();

        if (wandInsertError) {
          return {
            ok: false,
            error: `杖の登録に失敗しました: ${wandInsertError.message}`,
          };
        }
        nextWandId = newWand.wand_id;
      }
    } else {
      nextWandId = null;
    }

    const { error: updateError } = await supabase
      .from("characters")
      .update({
        full_name: normalized.full_name,
        first_name: normalized.first_name,
        last_name: normalized.last_name,
        display_name: normalized.display_name,
        family_id: normalized.family_id,
        house_of_origin: syncedHouseOfOrigin,
        alias: normalized.alias,
        year_of_enrolment: normalized.year_of_enrolment,
        date_of_birth: normalized.date_of_birth,
        pedigree: normalized.pedigree,
        house: normalized.house,
        gender: normalized.gender,
        wand_id: nextWandId,
        fav_sub: normalized.fav_sub,
        worst_sub: normalized.worst_sub,
        notes: normalized.notes,
      })
      .eq("character_id", characterId);

    if (updateError) {
      return {
        ok: false,
        error: `キャラクターの更新に失敗しました（権限を確認してください）: ${updateError.message}`,
      };
    }

    if (!normalized.wand && existing.wand_id) {
      await supabase.from("wands").delete().eq("wand_id", existing.wand_id);
    }

    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "予期しないエラーが発生しました。",
    };
  }
}

export async function deleteCharacterAction(
  characterId: string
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

    const { data: existing } = await supabase
      .from("characters")
      .select("wand_id")
      .eq("character_id", characterId)
      .single();

    const { error: deleteError } = await supabase
      .from("characters")
      .delete()
      .eq("character_id", characterId);

    if (deleteError) {
      return {
        ok: false,
        error: `キャラクターの削除に失敗しました（権限を確認してください）: ${deleteError.message}`,
      };
    }

    if (existing?.wand_id) {
      await supabase.from("wands").delete().eq("wand_id", existing.wand_id);
    }

    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "予期しないエラーが発生しました。",
    };
  }
}

export async function updateProfileNameAction(
  displayName: string
): Promise<ActionResult> {
  try {
    const trimmed = displayName.trim();
    if (!trimmed) {
      return { ok: false, error: "表示名（作者名）を入力してください。" };
    }
    if (trimmed.length > 40) {
      return {
        ok: false,
        error: "表示名（作者名）は40文字以内で入力してください。",
      };
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return { ok: false, error: "ログインが必要です。" };
    }

    const { data: updated, error } = await supabase
      .from("users")
      .update({
        display_name: trimmed,
        is_profile_initialized: true,
      })
      .eq("user_id", user.id)
      .select("user_id")
      .maybeSingle();

    if (error) {
      return { ok: false, error: `表示名の更新に失敗しました: ${error.message}` };
    }
    if (!updated) {
      return {
        ok: false,
        error: "表示名の更新権限がないか、対象のユーザーが見つかりませんでした。",
      };
    }

    revalidatePath("/");
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "予期しないエラーが発生しました。",
    };
  }
}
