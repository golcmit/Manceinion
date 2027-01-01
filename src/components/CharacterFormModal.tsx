"use client";

import { useState, type FormEvent } from "react";
import { X, Wand2, Calculator, AlertCircle } from "lucide-react";
import type {
  CharacterWithRelations,
  HouseType,
  PedigreeType,
} from "@/lib/supabase/database.types";
import {
  calculateEnrolmentYear,
  enrolmentYearFromRelativeOffset,
  formatRelativeGenerationLabel,
  HARRY_ENROLMENT_YEAR,
} from "@/lib/domain/school-year";
import {
  createCharacterAction,
  updateCharacterAction,
  type CharacterFormInput,
} from "@/app/actions/characters";

const PEDIGREE_OPTIONS: { value: PedigreeType; label: string }[] = [
  { value: "Pure-blood", label: "純血 (Pure-blood)" },
  { value: "Half-blood", label: "半純血 (Half-blood)" },
  { value: "Muggle-born", label: "マグル生まれ (Muggle-born)" },
  { value: "Squib", label: "スクイブ (Squib)" },
  { value: "Muggle", label: "マグル (Muggle)" },
  { value: "Unknown", label: "不明 (Unknown)" },
];

const HOUSE_OPTIONS: { value: HouseType; label: string }[] = [
  { value: "Gryffindor", label: "グリフィンドール (Gryffindor)" },
  { value: "Slytherin", label: "スリザリン (Slytherin)" },
  { value: "Ravenclaw", label: "レイブンクロー (Ravenclaw)" },
  { value: "Hufflepuff", label: "ハッフルパフ (Hufflepuff)" },
  { value: "None", label: "所属なし (None)" },
];

interface CharacterFormModalProps {
  mode: "create" | "edit";
  initialCharacter?: CharacterWithRelations | null;
  onClose: () => void;
  onSaved: (characterId?: string) => void;
}

export function CharacterFormModal({
  mode,
  initialCharacter,
  onClose,
  onSaved,
}: CharacterFormModalProps) {
  const [fullName, setFullName] = useState(initialCharacter?.full_name ?? "");
  const [firstName, setFirstName] = useState(initialCharacter?.first_name ?? "");
  const [lastName, setLastName] = useState(initialCharacter?.last_name ?? "");
  const [displayName, setDisplayName] = useState(
    initialCharacter?.display_name ?? ""
  );
  const [houseOfOrigin, setHouseOfOrigin] = useState(
    initialCharacter?.house_of_origin ?? ""
  );
  const [alias, setAlias] = useState(initialCharacter?.alias ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(
    initialCharacter?.date_of_birth ?? ""
  );
  const [yearOfEnrolment, setYearOfEnrolment] = useState<number>(
    initialCharacter?.year_of_enrolment ?? HARRY_ENROLMENT_YEAR
  );
  const [pedigree, setPedigree] = useState<PedigreeType>(
    initialCharacter?.pedigree ?? "Unknown"
  );
  const [house, setHouse] = useState<HouseType>(
    initialCharacter?.house ?? "None"
  );
  const [gender, setGender] = useState(initialCharacter?.gender ?? "");
  const [favSub, setFavSub] = useState(initialCharacter?.fav_sub ?? "");
  const [worstSub, setWorstSub] = useState(initialCharacter?.worst_sub ?? "");
  const [notes, setNotes] = useState(initialCharacter?.notes ?? "");

  // Wand fields
  const [wandWood, setWandWood] = useState(initialCharacter?.wand?.wood ?? "");
  const [wandCore, setWandCore] = useState(initialCharacter?.wand?.core ?? "");
  const [wandLength, setWandLength] = useState(
    initialCharacter?.wand?.length != null
      ? String(initialCharacter.wand.length)
      : ""
  );
  const [wandFlexibility, setWandFlexibility] = useState(
    initialCharacter?.wand?.flexibility ?? ""
  );
  const [wandDescription, setWandDescription] = useState(
    initialCharacter?.wand?.description ?? ""
  );

  // Relative generation quick-set helper
  const [genBase, setGenBase] = useState<"harry" | "marauders">("harry");
  const [genOffset, setGenOffset] = useState<number>(0);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isNonMagical = pedigree === "Muggle" || pedigree === "Squib";

  // 生年月日から自動算出された入学年度（有効なYYYY-MM-DDの場合）
  let dobDerivedYear: number | null = null;
  let dobError: string | null = null;
  if (dateOfBirth.trim().length > 0) {
    try {
      dobDerivedYear = calculateEnrolmentYear(dateOfBirth);
    } catch {
      dobError = "生年月日の形式が不正です（YYYY-MM-DD）。";
    }
  }

  const effectiveEnrolmentYear = dobDerivedYear ?? yearOfEnrolment;

  function handlePedigreeChange(next: PedigreeType) {
    setPedigree(next);
    if (next === "Muggle" || next === "Squib") {
      setHouse("None");
    }
  }

  function applyRelativeGeneration() {
    const calculated = enrolmentYearFromRelativeOffset(genBase, genOffset);
    setDateOfBirth("");
    setYearOfEnrolment(calculated);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    if (dobError) {
      setErrorMessage(dobError);
      return;
    }

    const payload: CharacterFormInput = {
      full_name: fullName,
      first_name: firstName,
      last_name: lastName,
      display_name: displayName,
      house_of_origin: houseOfOrigin,
      alias,
      year_of_enrolment: effectiveEnrolmentYear,
      date_of_birth: dateOfBirth || null,
      pedigree,
      house: isNonMagical ? "None" : house,
      gender,
      fav_sub: favSub,
      worst_sub: worstSub,
      notes,
      wand:
        !isNonMagical && (wandWood.trim() || wandCore.trim())
          ? {
              wood: wandWood,
              core: wandCore,
              length: wandLength.trim() ? Number(wandLength) : null,
              flexibility: wandFlexibility,
              description: wandDescription,
            }
          : null,
    };

    setSubmitting(true);
    try {
      const result =
        mode === "create"
          ? await createCharacterAction(payload)
          : await updateCharacterAction(initialCharacter!.character_id, payload);

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      onSaved(result.data?.characterId ?? initialCharacter?.character_id);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 className="font-serif text-lg font-semibold text-gold">
            {mode === "create" ? "新規キャラクター登録" : "キャラクター編集"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="rounded p-1 text-muted hover:bg-surface-elevated hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-6">
          {errorMessage && (
            <div className="flex items-start gap-2 rounded-md border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* 基本名称 */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider uppercase text-gold/80">
              基本情報・名称
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs text-muted">
                  原語フルネーム (Full Name) <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="例: Harry James Potter"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-muted">原語名 (First Name)</label>
                <input
                  type="text"
                  placeholder="例: Harry"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-muted">原語姓 (Last Name)</label>
                <input
                  type="text"
                  placeholder="例: Potter"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-muted">
                  表示名 (未入力時は自動導出)
                </label>
                <input
                  type="text"
                  placeholder="例: ハリー・ポッター"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-muted">
                  愛称・別名・表記揺れ (Alias)
                </label>
                <input
                  type="text"
                  placeholder="例: 生き残った男の子, ハリー"
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-muted">
                  所属家系・ルーツ (House of Origin)
                </label>
                <input
                  type="text"
                  placeholder="例: Potter, Black"
                  value={houseOfOrigin}
                  onChange={(e) => setHouseOfOrigin(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-muted">性別 (Gender)</label>
                <input
                  type="text"
                  placeholder="例: 男性 / 女性 / その他"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 英国学年度・生年月日 */}
          <section className="space-y-3 rounded-md border border-border/70 bg-background/50 p-4">
            <div className="flex items-center gap-2">
              <Calculator className="h-4 w-4 text-gold" />
              <h3 className="text-xs font-semibold tracking-wider uppercase text-gold/90">
                英国学年度（9月1日境界自動算出）
              </h3>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-muted">
                  生年月日 (YYYY-MM-DD・任意)
                </label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                />
                {dobError && (
                  <p className="mt-1 text-xs text-red-400">{dobError}</p>
                )}
              </div>
              <div>
                <label className="block text-xs text-muted">
                  入学年度 (西暦・秋) <span className="text-red-400">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={900}
                  max={2500}
                  disabled={dobDerivedYear !== null}
                  value={effectiveEnrolmentYear}
                  onChange={(e) => setYearOfEnrolment(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none disabled:opacity-60"
                />
                {dobDerivedYear !== null && (
                  <p className="mt-1 text-[11px] text-gold/90">
                    生年月日から自動算出: {dobDerivedYear}年9月入学
                  </p>
                )}
              </div>
            </div>

            {/* 世代からの逆算ツール */}
            <div className="flex flex-wrap items-center gap-2 border-t border-border/50 pt-3 text-xs">
              <span className="text-muted">世代から逆算:</span>
              <select
                value={genBase}
                onChange={(e) =>
                  setGenBase(e.target.value as "harry" | "marauders")
                }
                className="rounded border border-border bg-background px-2 py-1 text-foreground"
              >
                <option value="harry">ハリー世代 (1991)</option>
                <option value="marauders">親世代 (1971)</option>
              </select>
              <input
                type="number"
                value={genOffset}
                onChange={(e) => setGenOffset(Number(e.target.value))}
                className="w-20 rounded border border-border bg-background px-2 py-1 text-foreground"
                aria-label="学年差（+で先輩、-で後輩）"
              />
              <button
                type="button"
                onClick={applyRelativeGeneration}
                className="rounded border border-gold/50 px-2.5 py-1 text-gold hover:bg-gold/10"
              >
                入学年に反映
              </button>
            </div>

            {Number.isInteger(effectiveEnrolmentYear) && (
              <div className="flex flex-wrap gap-3 text-xs text-muted">
                <span className="rounded bg-surface-elevated px-2 py-0.5 text-gold">
                  {formatRelativeGenerationLabel(effectiveEnrolmentYear, "harry")}
                </span>
                <span className="rounded bg-surface-elevated px-2 py-0.5 text-foreground/80">
                  {formatRelativeGenerationLabel(
                    effectiveEnrolmentYear,
                    "marauders"
                  )}
                </span>
              </div>
            )}
          </section>

          {/* 血統・所属寮・科目 */}
          <section className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wider uppercase text-gold/80">
              血統・所属寮・得意科目
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-muted">
                  血統 (Pedigree) <span className="text-red-400">*</span>
                </label>
                <select
                  value={pedigree}
                  onChange={(e) =>
                    handlePedigreeChange(e.target.value as PedigreeType)
                  }
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                >
                  {PEDIGREE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-muted">所属寮 (House)</label>
                <select
                  value={isNonMagical ? "None" : house}
                  disabled={isNonMagical}
                  onChange={(e) => setHouse(e.target.value as HouseType)}
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none disabled:opacity-50"
                >
                  {HOUSE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {isNonMagical && (
                  <p className="mt-1 text-[11px] text-amber-300/90">
                    Muggle / Squib のため所属なし・杖なしに固定されます
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs text-muted">得意科目</label>
                <input
                  type="text"
                  placeholder="例: 闇の魔術に対する防衛術"
                  value={favSub}
                  onChange={(e) => setFavSub(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-muted">苦手科目</label>
                <input
                  type="text"
                  placeholder="例: 魔法薬学"
                  value={worstSub}
                  onChange={(e) => setWorstSub(e.target.value)}
                  className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* 杖 (Wand) */}
          <section className="space-y-3 rounded-md border border-border/70 bg-background/50 p-4">
            <div className="flex items-center gap-2">
              <Wand2 className="h-4 w-4 text-gold" />
              <h3 className="text-xs font-semibold tracking-wider uppercase text-gold/90">
                杖 (Wand・任意)
              </h3>
            </div>
            {isNonMagical ? (
              <p className="text-xs text-muted">
                血統が Muggle または Squib の場合、杖は所持できません。
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-muted">木材 (Wood)</label>
                  <input
                    type="text"
                    placeholder="例: 柊"
                    value={wandWood}
                    onChange={(e) => setWandWood(e.target.value)}
                    className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">芯 (Core)</label>
                  <input
                    type="text"
                    placeholder="例: 不死鳥の尾羽根"
                    value={wandCore}
                    onChange={(e) => setWandCore(e.target.value)}
                    className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">長さ (インチ等)</label>
                  <input
                    type="number"
                    step="0.25"
                    min="0.1"
                    placeholder="例: 11"
                    value={wandLength}
                    onChange={(e) => setWandLength(e.target.value)}
                    className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">柔軟性</label>
                  <input
                    type="text"
                    placeholder="例: しなやか"
                    value={wandFlexibility}
                    onChange={(e) => setWandFlexibility(e.target.value)}
                    className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-muted">由来・特記事項</label>
                  <input
                    type="text"
                    placeholder="例: オリバンダー製"
                    value={wandDescription}
                    onChange={(e) => setWandDescription(e.target.value)}
                    className="mt-1 w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
                  />
                </div>
              </div>
            )}
          </section>

          {/* 設定詳細 */}
          <section className="space-y-2">
            <label className="block text-xs font-semibold tracking-wider uppercase text-gold/80">
              設定詳細・フレーバーテキスト (Notes)
            </label>
            <textarea
              rows={4}
              placeholder="キャラクターの経歴、性格、特記事項など..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-gold focus:outline-none"
            />
          </section>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-border px-4 py-2 text-sm text-muted hover:bg-surface-elevated hover:text-foreground"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded bg-gold px-5 py-2 text-sm font-semibold text-background transition hover:bg-gold-bright disabled:opacity-60"
            >
              {submitting
                ? "保存中..."
                : mode === "create"
                  ? "登録する"
                  : "変更を保存"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
