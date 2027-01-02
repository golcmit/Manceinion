"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookOpen,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type {
  FamilyRow,
  PedigreeType,
  UserRow,
} from "@/lib/supabase/database.types";
import {
  createFamilyAction,
  deleteFamilyAction,
  updateFamilyAction,
} from "@/app/actions/families";

const PEDIGREE_OPTIONS: { value: PedigreeType; label: string }[] = [
  { value: "Pure-blood", label: "純血 (Pure-blood)" },
  { value: "Half-blood", label: "半純血 (Half-blood)" },
  { value: "Muggle-born", label: "マグル生まれ (Muggle-born)" },
  { value: "Squib", label: "スクイブ (Squib)" },
  { value: "Muggle", label: "マグル (Muggle)" },
  { value: "Unknown", label: "不明 (Unknown)" },
];

const INPUT_CLASS =
  "mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-subtle focus:border-border-strong focus:outline-none";

interface FamilyMasterModalProps {
  currentUser: UserRow;
  families: FamilyRow[];
  memberCountByFamilyId: Record<string, number>;
  onSelectFilterFamily?: (familyId: string) => void;
  onClose: () => void;
}

export function FamilyMasterModal({
  currentUser,
  families,
  memberCountByFamilyId,
  onSelectFilterFamily,
  onClose,
}: FamilyMasterModalProps) {
  const router = useRouter();
  const canCreate =
    currentUser.role === "Admin" || currentUser.role === "Creator";

  const [query, setQuery] = useState("");
  const [formMode, setFormMode] = useState<"create" | "edit" | null>(null);
  const [editingFamily, setEditingFamily] = useState<FamilyRow | null>(null);

  // Form fields
  const [name, setName] = useState("");
  const [reading, setReading] = useState("");
  const [pedigree, setPedigree] = useState<PedigreeType | "">("");
  const [motto, setMotto] = useState("");
  const [description, setDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const filteredFamilies = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return families;
    return families.filter((f) => {
      const haystack = [
        f.name,
        f.reading ?? "",
        f.motto ?? "",
        f.description ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [families, query]);

  function openCreateForm() {
    setErrorMessage(null);
    setEditingFamily(null);
    setName("");
    setReading("");
    setPedigree("");
    setMotto("");
    setDescription("");
    setFormMode("create");
  }

  function openEditForm(family: FamilyRow) {
    setErrorMessage(null);
    setEditingFamily(family);
    setName(family.name);
    setReading(family.reading ?? "");
    setPedigree(family.pedigree ?? "");
    setMotto(family.motto ?? "");
    setDescription(family.description ?? "");
    setFormMode("edit");
  }

  function closeForm() {
    setFormMode(null);
    setEditingFamily(null);
    setErrorMessage(null);
  }

  function canModify(family: FamilyRow): boolean {
    return (
      currentUser.role === "Admin" ||
      (canCreate && family.created_by === currentUser.user_id)
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      const payload = {
        name,
        reading: reading || null,
        pedigree: pedigree || null,
        motto: motto || null,
        description: description || null,
      };

      const result =
        formMode === "edit" && editingFamily
          ? await updateFamilyAction(editingFamily.family_id, payload)
          : await createFamilyAction(payload);

      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }

      closeForm();
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(family: FamilyRow) {
    const count = memberCountByFamilyId[family.family_id] ?? 0;
    const message =
      count > 0
        ? `家系「${family.name}」を削除しますか？現在紐付いている ${count} 名のキャラクターの家系参照は解除されます。`
        : `家系「${family.name}」を削除しますか？この操作は取り消せません。`;

    if (!window.confirm(message)) return;

    setErrorMessage(null);
    setDeletingId(family.family_id);
    try {
      const result = await deleteFamilyAction(family.family_id);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      router.refresh();
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="family-master-modal-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-2xl shadow-black/60">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/80 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background">
              <BookOpen className="h-4 w-4 text-foreground" />
            </div>
            <div>
              <p className="text-[10px] font-medium tracking-[0.22em] uppercase text-subtle">
                Family Master
              </p>
              <h2
                id="family-master-modal-title"
                className="text-base font-semibold text-foreground"
              >
                家系マスタ（{families.length}件）
              </h2>
            </div>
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

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {errorMessage && (
            <div className="flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-950/30 p-3 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Create / Edit Form */}
          {formMode && (
            <form
              onSubmit={handleSubmit}
              className="space-y-3.5 rounded-xl border border-border-strong bg-background/80 p-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-foreground">
                  {formMode === "create"
                    ? "新しい家系を登録"
                    : `家系「${editingFamily?.name}」を編集`}
                </h3>
                <button
                  type="button"
                  onClick={closeForm}
                  className="text-xs text-subtle hover:text-foreground"
                >
                  閉じる
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs text-muted">
                    家系名 <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    placeholder="例: Black / Potter"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">
                    読み・日本語表記（任意）
                  </label>
                  <input
                    type="text"
                    placeholder="例: ブラック家"
                    value={reading}
                    onChange={(e) => setReading(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted">
                    代表的な血統区分（任意）
                  </label>
                  <select
                    value={pedigree}
                    onChange={(e) =>
                      setPedigree(e.target.value as PedigreeType | "")
                    }
                    className={INPUT_CLASS}
                  >
                    <option value="">指定なし</option>
                    {PEDIGREE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-muted">
                    家訓・モットー（任意）
                  </label>
                  <input
                    type="text"
                    placeholder="例: Toujours Pur（常に純粋）"
                    value={motto}
                    onChange={(e) => setMotto(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs text-muted">
                    家系の由来・メモ（任意）
                  </label>
                  <textarea
                    rows={2}
                    placeholder="名家設定や家系の特徴など..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={submitting}
                  className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs text-muted transition hover:border-border-strong hover:text-foreground disabled:opacity-50"
                >
                  キャンセル
                </button>
                <button
                  type="submit"
                  disabled={submitting || name.trim().length === 0}
                  className="rounded-lg bg-foreground px-4 py-1.5 text-xs font-medium text-background transition hover:bg-zinc-200 disabled:opacity-50"
                >
                  {submitting
                    ? "保存中..."
                    : formMode === "create"
                      ? "家系を登録"
                      : "変更を保存"}
                </button>
              </div>
            </form>
          )}

          {/* Toolbar */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-subtle" />
              <input
                type="search"
                placeholder="家系名・読み・家訓で検索..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full rounded-lg border border-border bg-background py-1.5 pr-3 pl-8 text-xs text-foreground placeholder:text-subtle focus:border-border-strong focus:outline-none"
              />
            </div>

            {canCreate && !formMode && (
              <button
                type="button"
                onClick={openCreateForm}
                className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-foreground px-3.5 py-1.5 text-xs font-medium text-background transition hover:bg-zinc-200"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>家系を追加</span>
              </button>
            )}
          </div>

          {/* Family List */}
          {filteredFamilies.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border bg-background/40 p-8 text-center text-xs text-muted">
              {families.length === 0
                ? "まだ家系が登録されていません。"
                : "条件に一致する家系が見つかりませんでした。"}
            </div>
          ) : (
            <ul className="space-y-2.5">
              {filteredFamilies.map((f) => {
                const count = memberCountByFamilyId[f.family_id] ?? 0;
                const modifiable = canModify(f);
                return (
                  <li
                    key={f.family_id}
                    className="rounded-xl border border-border/80 bg-background/60 p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-foreground">
                            {f.name}
                          </span>
                          {f.reading && (
                            <span className="text-xs text-muted">
                              ({f.reading})
                            </span>
                          )}
                          {f.pedigree && (
                            <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] text-muted">
                              {f.pedigree}
                            </span>
                          )}
                          <span className="rounded-full bg-surface-elevated px-2 py-0.5 text-[10px] text-subtle tabular-nums">
                            {count}名
                          </span>
                        </div>
                        {f.motto && (
                          <p className="mt-1 font-serif text-xs italic text-muted">
                            “{f.motto}”
                          </p>
                        )}
                        {f.description && (
                          <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-subtle">
                            {f.description}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {onSelectFilterFamily && count > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectFilterFamily(f.family_id);
                              onClose();
                            }}
                            className="cursor-pointer rounded-md border border-border bg-surface px-2 py-1 text-[11px] text-muted transition hover:border-border-strong hover:text-foreground"
                          >
                            一覧で表示
                          </button>
                        )}
                        {modifiable && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditForm(f)}
                              title="編集"
                              className="cursor-pointer rounded-md border border-border bg-surface p-1.5 text-muted transition hover:border-border-strong hover:text-foreground"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={deletingId === f.family_id}
                              onClick={() => handleDelete(f)}
                              title="削除"
                              className="cursor-pointer rounded-md border border-red-500/30 bg-surface p-1.5 text-red-300 transition hover:bg-red-950/40 disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
