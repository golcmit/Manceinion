"use client";

import { useState, type FormEvent } from "react";
import { X, Wand2, Calculator, AlertCircle, Plus } from "lucide-react";
import type {
  CharacterWithRelations,
  FamilyRow,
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
import { createFamilyAction } from "@/app/actions/families";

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

const INPUT_CLASS =
  "mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-subtle focus:border-border-strong focus:outline-none";

interface CharacterFormModalProps {
  mode: "create" | "edit";
  initialCharacter?: CharacterWithRelations | null;
  families: FamilyRow[];
  onClose: () => void;
  onSaved: (characterId?: string) => void;
}

export function CharacterFormModal({
  mode,
  initialCharacter,
  families,
  onClose,
  onSaved,
}: CharacterFormModalProps) {
  const [fullName, setFullName] = useState(initialCharacter?.full_name ?? "");
  const [firstName, setFirstName] = useState(initialCharacter?.first_name ?? "");
  const [lastName, setLastName] = useState(initialCharacter?.last_name ?? "");
  const [displayName, setDisplayName] = useState(
    initialCharacter?.display_name ?? ""
  );
  const [localFamilies, setLocalFamilies] = useState<FamilyRow[]>(families);
  const [familyId, setFamilyId] = useState<string>(
    initialCharacter?.family_id ?? ""
  );
  const [showQuickAddFamily, setShowQuickAddFamily] = useState(false);
  const [newFamilyName, setNewFamilyName] = useState("");
  const [newFamilyReading, setNewFamilyReading] = useState("");
  const [addingFamily, setAddingFamily] = useState(false);
  const [quickFamilyError, setQuickFamilyError] = useState<string | null>(null);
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

  async function handleQuickAddFamily() {
    setQuickFamilyError(null);
    const trimmed = newFamilyName.trim();
    if (!trimmed) {
      setQuickFamilyError("家系名を入力してください。");
      return;
    }

    setAddingFamily(true);
    try {
      const result = await createFamilyAction({
        name: trimmed,
        reading: newFamilyReading.trim() || null,
      });
      if (!result.ok || !result.data) {
        setQuickFamilyError(
          result.ok ? "家系の追加に失敗しました。" : result.error
        );
        return;
      }
      const created = result.data.family;
      setLocalFamilies((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
      );
      setFamilyId(created.family_id);
      setNewFamilyName("");
      setNewFamilyReading("");
      setShowQuickAddFamily(false);
    } finally {
      setAddingFamily(false);
    }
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
      family_id: familyId || null,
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
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-2xl shadow-black/60">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-border/80 px-6 py-4">
          <div>
            <p className="text-[10px] font-medium tracking-[0.22em] uppercase text-subtle">
              {mode === "create" ? "New Entry" : "Edit Entry"}
            </p>
            <h2 className="mt-0.5 text-base font-semibold text-foreground">
              {mode === "create" ? "新規キャラクター登録" : "キャラクター編集"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="rounded-lg p-1.5 text-subtle transition hover:bg-surface-elevated hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="space-y-6 overflow-y-auto px-6 py-5"
        >
          {errorMessage && (
            <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-950/30 p-3 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* 基本名称 */}
          <section className="space-y-3">
            <h3 className="text-[11px] font-medium tracking-[0.14em] uppercase text-subtle">
              基本情報・名称
            </h3>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs text-muted">
                  原語フルネーム (Full Name){" "}
                  <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="例: Harry James Potter"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs text-muted">
                  原語名 (First Name)
                </label>
                <input
                  type="text"
                  placeholder="例: Harry"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs text-muted">
                  原語姓 (Last Name)
                </label>
                <input
                  type="text"
                  placeholder="例: Potter"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className={INPUT_CLASS}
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
                  className={INPUT_CLASS}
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
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs text-muted">
                    所属家系・ルーツ (Family)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuickAddFamily((v) => !v);
                      setQuickFamilyError(null);
                    }}
                    className="inline-flex cursor-pointer items-center gap-0.5 text-[11px] text-subtle transition hover:text-foreground"
                  >
                    <Plus className="h-3 w-3" />
                    <span>{showQuickAddFamily ? "閉じる" : "新規家系を追加"}</span>
                  </button>
                </div>
                <select
                  value={familyId}
                  onChange={(e) => setFamilyId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">未選択</option>
                  {localFamilies.map((f) => (
                    <option key={f.family_id} value={f.family_id}>
                      {f.reading ? `${f.name} (${f.reading})` : f.name}
                    </option>
                  ))}
                </select>
                {showQuickAddFamily && (
                  <div className="mt-2 space-y-2 rounded-lg border border-border bg-background/80 p-2.5">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        placeholder="家系名 (例: Black)"
                        value={newFamilyName}
                        onChange={(e) => setNewFamilyName(e.target.value)}
                        className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground placeholder:text-subtle focus:border-border-strong focus:outline-none"
                      />
                      <input
                        type="text"
                        placeholder="読み・表記 (任意)"
                        value={newFamilyReading}
                        onChange={(e) => setNewFamilyReading(e.target.value)}
                        className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground placeholder:text-subtle focus:border-border-strong focus:outline-none"
                      />
                    </div>
                    {quickFamilyError && (
                      <p className="text-[11px] text-red-300">
                        {quickFamilyError}
                      </p>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={addingFamily || !newFamilyName.trim()}
                        onClick={handleQuickAddFamily}
                        className="cursor-pointer rounded-md bg-foreground px-2.5 py-1 text-[11px] font-medium text-background transition hover:bg-zinc-200 disabled:opacity-50"
                      >
                        {addingFamily ? "追加中..." : "追加して選択"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs text-muted">
                  性別 (Gender)
                </label>
                <input
                  type="text"
                  placeholder="例: 男性 / 女性 / その他"
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </section>

          {/* 英国学年度・生年月日 */}
          <section className="space-y-3.5 rounded-lg border border-border/80 bg-background/60 p-4">
            <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.14em] uppercase text-subtle">
              <Calculator className="h-3.5 w-3.5" />
              <h3>英国学年度（9月1日境界自動算出）</h3>
            </div>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-muted">
                  生年月日 (YYYY-MM-DD・任意)
                </label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className={`${INPUT_CLASS} tabular-nums`}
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
                  className={`${INPUT_CLASS} tabular-nums disabled:opacity-50`}
                />
                {dobDerivedYear !== null && (
                  <p className="mt-1.5 text-[11px] text-muted tabular-nums">
                    生年月日から自動算出: {dobDerivedYear}年9月入学
                  </p>
                )}
              </div>
            </div>

            {/* 世代からの逆算ツール */}
            <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3 text-xs">
              <span className="text-subtle">世代から逆算:</span>
              <select
                value={genBase}
                onChange={(e) =>
                  setGenBase(e.target.value as "harry" | "marauders")
                }
                className="rounded-lg border border-border bg-surface px-2.5 py-1 text-foreground focus:border-border-strong focus:outline-none"
              >
                <option value="harry">ハリー世代 (1991)</option>
                <option value="marauders">親世代 (1971)</option>
              </select>
              <input
                type="number"
                value={genOffset}
                onChange={(e) => setGenOffset(Number(e.target.value))}
                className="w-20 rounded-lg border border-border bg-surface px-2.5 py-1 text-foreground tabular-nums focus:border-border-strong focus:outline-none"
                aria-label="学年差（+で先輩、-で後輩）"
              />
              <button
                type="button"
                onClick={applyRelativeGeneration}
                className="rounded-lg border border-border bg-surface-elevated px-2.5 py-1 font-medium text-foreground transition hover:border-border-strong hover:bg-zinc-800"
              >
                入学年に反映
              </button>
            </div>

            {Number.isInteger(effectiveEnrolmentYear) && (
              <div className="flex flex-wrap gap-2 text-xs">
                <span className="rounded-md border border-border bg-surface px-2.5 py-0.5 text-foreground">
                  {formatRelativeGenerationLabel(
                    effectiveEnrolmentYear,
                    "harry"
                  )}
                </span>
                <span className="rounded-md border border-border bg-surface px-2.5 py-0.5 text-muted">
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
            <h3 className="text-[11px] font-medium tracking-[0.14em] uppercase text-subtle">
              血統・所属寮・得意科目
            </h3>
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-muted">
                  血統 (Pedigree) <span className="text-red-400">*</span>
                </label>
                <select
                  value={pedigree}
                  onChange={(e) =>
                    handlePedigreeChange(e.target.value as PedigreeType)
                  }
                  className={INPUT_CLASS}
                >
                  {PEDIGREE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-muted">
                  所属寮 (House)
                </label>
                <select
                  value={isNonMagical ? "None" : house}
                  disabled={isNonMagical}
                  onChange={(e) => setHouse(e.target.value as HouseType)}
                  className={`${INPUT_CLASS} disabled:opacity-50`}
                >
                  {HOUSE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {isNonMagical && (
                  <p className="mt-1.5 text-[11px] text-amber-300/90">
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
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className="block text-xs text-muted">苦手科目</label>
                <input
                  type="text"
                  placeholder="例: 魔法薬学"
                  value={worstSub}
                  onChange={(e) => setWorstSub(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>
          </section>

          {/* 杖 (Wand) */}
          <section className="space-y-3.5 rounded-lg border border-border/80 bg-background/60 p-4">
            <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.14em] uppercase text-subtle">
              <Wand2 className="h-3.5 w-3.5" />
              <h3>杖 (Wand・任意)</h3>
            </div>
            {isNonMagical ? (
              <p className="text-xs text-subtle">
                血統が Muggle または Squib の場合、杖は所持できません。
              </p>
            ) : (
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-muted">
                    木材 (Wood)
                  </label>
                  <input
                    type="text"
                    placeholder="例: 柊"
                    value={wandWood}
                    onChange={(e) => setWandWood(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">芯 (Core)</label>
                  <input
                    type="text"
                    placeholder="例: 不死鳥の尾羽根"
                    value={wandCore}
                    onChange={(e) => setWandCore(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">
                    長さ (インチ等)
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="0.1"
                    placeholder="例: 11"
                    value={wandLength}
                    onChange={(e) => setWandLength(e.target.value)}
                    className={`${INPUT_CLASS} tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">柔軟性</label>
                  <input
                    type="text"
                    placeholder="例: しなやか"
                    value={wandFlexibility}
                    onChange={(e) => setWandFlexibility(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-muted">
                    由来・特記事項
                  </label>
                  <input
                    type="text"
                    placeholder="例: オリバンダー製"
                    value={wandDescription}
                    onChange={(e) => setWandDescription(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            )}
          </section>

          {/* 設定詳細 */}
          <section className="space-y-2">
            <label className="block text-[11px] font-medium tracking-[0.14em] uppercase text-subtle">
              設定詳細・フレーバーテキスト (Notes)
            </label>
            <textarea
              rows={4}
              placeholder="キャラクターの経歴、性格、特記事項など..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-subtle focus:border-border-strong focus:outline-none"
            />
          </section>

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 border-t border-border/80 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border bg-background px-4 py-2 text-xs font-medium text-muted transition hover:border-border-strong hover:text-foreground"
            >
              キャンセル
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-foreground px-5 py-2 text-xs font-medium text-background transition hover:bg-zinc-200 disabled:opacity-50"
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
