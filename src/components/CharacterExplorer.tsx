"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, LogOut, MoreVertical } from "lucide-react";
import type {
  CharacterWithRelations,
  FamilyRow,
  HouseType,
  PedigreeType,
  UserRow,
} from "@/lib/supabase/database.types";
import {
  formatRelativeGenerationLabel,
  getHogwartsStatusAtYear,
  HARRY_ENROLMENT_YEAR,
  isContemporary,
} from "@/lib/domain/school-year";
import { deleteCharacterAction } from "@/app/actions/characters";
import { CharacterFormModal } from "./CharacterFormModal";
import { DisplayNameModal } from "./DisplayNameModal";
import { FamilyMasterModal } from "./FamilyMasterModal";
import { cn } from "@/lib/utils";

const HOUSES: {
  value: HouseType;
  label: string;
  badgeClass: string;
  dotClass: string;
  barClass: string;
}[] = [
  {
    value: "Gryffindor",
    label: "Gryffindor",
    badgeClass: "bg-red-950/50 border-red-500/30 text-red-200",
    dotClass: "bg-red-500",
    barClass: "bg-gryffindor",
  },
  {
    value: "Slytherin",
    label: "Slytherin",
    badgeClass: "bg-emerald-950/50 border-emerald-500/30 text-emerald-200",
    dotClass: "bg-emerald-500",
    barClass: "bg-slytherin",
  },
  {
    value: "Ravenclaw",
    label: "Ravenclaw",
    badgeClass: "bg-blue-950/50 border-blue-500/30 text-blue-200",
    dotClass: "bg-blue-500",
    barClass: "bg-ravenclaw",
  },
  {
    value: "Hufflepuff",
    label: "Hufflepuff",
    badgeClass: "bg-amber-950/40 border-amber-400/30 text-amber-200",
    dotClass: "bg-amber-400",
    barClass: "bg-hufflepuff",
  },
  {
    value: "None",
    label: "None",
    badgeClass: "bg-zinc-800/70 border-zinc-700/80 text-zinc-400",
    dotClass: "bg-zinc-500",
    barClass: "bg-no-house",
  },
];

const PEDIGREES: PedigreeType[] = [
  "Pure-blood",
  "Half-blood",
  "Muggle-born",
  "Squib",
  "Muggle",
  "Unknown",
];

type SortKey = "enrolment_asc" | "enrolment_desc" | "name_asc" | "created_desc";

interface CharacterExplorerProps {
  currentUser: UserRow;
  initialCharacters: CharacterWithRelations[];
  authors: Pick<UserRow, "user_id" | "display_name" | "role">[];
  families: FamilyRow[];
}

function getHouseStyle(house: HouseType) {
  return (
    HOUSES.find((h) => h.value === house) ?? HOUSES[HOUSES.length - 1]
  );
}

function formatHogwartsStatus(enrolmentYear: number, targetYear: number): string {
  const status = getHogwartsStatusAtYear(enrolmentYear, targetYear);
  if (status.status === "enrolled") {
    return `${status.grade}年生（在学中）`;
  }
  if (status.status === "pre-enrolment") {
    return `入学${status.yearsUntilEnrolment}年前`;
  }
  return `卒業後${status.yearsSinceGraduation}年`;
}

export function CharacterExplorer({
  currentUser,
  initialCharacters,
  authors,
  families,
}: CharacterExplorerProps) {
  const router = useRouter();

  // Filters & search state
  const [query, setQuery] = useState("");
  const [selectedHouses, setSelectedHouses] = useState<HouseType[]>([]);
  const [selectedPedigree, setSelectedPedigree] = useState<PedigreeType | "ALL">(
    "ALL"
  );
  const [selectedAuthorId, setSelectedAuthorId] = useState<string>("ALL");
  const [selectedFamilyId, setSelectedFamilyId] = useState<string>("ALL");
  const [timelineYearInput, setTimelineYearInput] = useState<string>("");
  const [sortBy, setSortBy] = useState<SortKey>("enrolment_asc");
  const [showFilters, setShowFilters] = useState(false);

  // Selection & modal state
  const [selectedId, setSelectedId] = useState<string | null>(
    initialCharacters[0]?.character_id ?? null
  );
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [showNameModal, setShowNameModal] = useState(false);
  const [showFamilyModal, setShowFamilyModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showDetailMenu, setShowDetailMenu] = useState(false);
  const detailMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setShowDetailMenu(false);
  }, [selectedId]);

  useEffect(() => {
    if (!showDetailMenu) return;

    function handlePointerDown(event: MouseEvent) {
      if (
        detailMenuRef.current &&
        !detailMenuRef.current.contains(event.target as Node)
      ) {
        setShowDetailMenu(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setShowDetailMenu(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [showDetailMenu]);

  const memberCountByFamilyId = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of initialCharacters) {
      if (c.family_id) {
        counts[c.family_id] = (counts[c.family_id] ?? 0) + 1;
      }
    }
    return counts;
  }, [initialCharacters]);

  const canCreate =
    currentUser.role === "Admin" || currentUser.role === "Creator";

  const parsedTimelineYear = useMemo(() => {
    const trimmed = timelineYearInput.trim();
    if (!trimmed) return null;
    const n = Number(trimmed);
    return Number.isInteger(n) && n >= 900 && n <= 2500 ? n : null;
  }, [timelineYearInput]);

  const filteredCharacters = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    const filtered = initialCharacters.filter((c) => {
      // 表記揺れ吸収の部分一致検索
      if (normalizedQuery) {
        const haystack = [
          c.full_name,
          c.first_name ?? "",
          c.last_name ?? "",
          c.display_name,
          c.alias ?? "",
          c.family?.name ?? "",
          c.family?.reading ?? "",
          c.house_of_origin ?? "",
          c.gender ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) {
          return false;
        }
      }

      // 所属寮 OR フィルタ
      if (selectedHouses.length > 0 && !selectedHouses.includes(c.house)) {
        return false;
      }

      // 血統フィルタ
      if (selectedPedigree !== "ALL" && c.pedigree !== selectedPedigree) {
        return false;
      }

      // 作者フィルタ
      if (selectedAuthorId !== "ALL" && c.author_id !== selectedAuthorId) {
        return false;
      }

      // 家系フィルタ
      if (selectedFamilyId !== "ALL" && c.family_id !== selectedFamilyId) {
        return false;
      }

      // タイムライン在籍検索
      if (parsedTimelineYear !== null) {
        if (c.pedigree === "Muggle" || c.pedigree === "Squib") {
          return false;
        }
        const status = getHogwartsStatusAtYear(
          c.year_of_enrolment,
          parsedTimelineYear
        );
        if (status.status !== "enrolled") {
          return false;
        }
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case "enrolment_asc":
          return (
            a.year_of_enrolment - b.year_of_enrolment ||
            a.full_name.localeCompare(b.full_name)
          );
        case "enrolment_desc":
          return (
            b.year_of_enrolment - a.year_of_enrolment ||
            a.full_name.localeCompare(b.full_name)
          );
        case "name_asc":
          return a.full_name.localeCompare(b.full_name);
        case "created_desc":
          return b.created_at.localeCompare(a.created_at);
      }
    });
  }, [
    initialCharacters,
    query,
    selectedHouses,
    selectedPedigree,
    selectedAuthorId,
    selectedFamilyId,
    parsedTimelineYear,
    sortBy,
  ]);

  const selectedCharacter = useMemo(() => {
    if (!selectedId) return filteredCharacters[0] ?? null;
    return (
      initialCharacters.find((c) => c.character_id === selectedId) ??
      filteredCharacters[0] ??
      null
    );
  }, [selectedId, initialCharacters, filteredCharacters]);

  const contemporaries = useMemo(() => {
    if (!selectedCharacter) return [];
    if (
      selectedCharacter.pedigree === "Muggle" ||
      selectedCharacter.pedigree === "Squib"
    ) {
      return [];
    }
    return initialCharacters
      .filter(
        (c) =>
          c.character_id !== selectedCharacter.character_id &&
          c.pedigree !== "Muggle" &&
          c.pedigree !== "Squib" &&
          isContemporary(
            selectedCharacter.year_of_enrolment,
            c.year_of_enrolment
          )
      )
      .sort((a, b) => a.year_of_enrolment - b.year_of_enrolment);
  }, [selectedCharacter, initialCharacters]);

  const canModifySelected =
    selectedCharacter != null &&
    (currentUser.role === "Admin" ||
      selectedCharacter.author_id === currentUser.user_id);

  function toggleHouse(house: HouseType) {
    setSelectedHouses((prev) =>
      prev.includes(house) ? prev.filter((h) => h !== house) : [...prev, house]
    );
  }

  function clearFilters() {
    setQuery("");
    setSelectedHouses([]);
    setSelectedPedigree("ALL");
    setSelectedAuthorId("ALL");
    setSelectedFamilyId("ALL");
    setTimelineYearInput("");
  }

  async function handleDelete() {
    if (!selectedCharacter || !canModifySelected) return;
    const confirmed = window.confirm(
      `「${selectedCharacter.display_name}」を削除しますか？この操作は取り消せません。`
    );
    if (!confirmed) return;

    setActionError(null);
    setDeleting(true);
    try {
      const result = await deleteCharacterAction(selectedCharacter.character_id);
      if (!result.ok) {
        setActionError(result.error);
        return;
      }
      setSelectedId(null);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  const activeFilterCount =
    selectedHouses.length +
    (selectedPedigree !== "ALL" ? 1 : 0) +
    (selectedAuthorId !== "ALL" ? 1 : 0) +
    (selectedFamilyId !== "ALL" ? 1 : 0) +
    (parsedTimelineYear !== null ? 1 : 0);

  const selectedHouseStyle = selectedCharacter
    ? getHouseStyle(selectedCharacter.house)
    : null;

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border/80 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <h1 className="font-display text-3xl font-normal tracking-[0.03em] text-foreground sm:text-[32px]">
              Manceinion
            </h1>
            <span className="hidden h-4 w-px bg-border sm:inline-block" />
            <span className="hidden text-[11px] font-medium tracking-[0.26em] uppercase text-subtle sm:inline">
              Hogwarts Archives
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowNameModal(true)}
              title="表示名（作者名）を変更"
              className="group flex cursor-pointer items-center gap-2 rounded-[2px] border border-border bg-surface px-3 py-1.5 text-xs transition hover:border-border-strong hover:bg-surface-elevated"
            >
              <span className="font-medium text-foreground">
                {currentUser.display_name}
              </span>
              <span className="rounded-[2px] bg-surface-elevated px-2 py-0.5 text-[10px] font-medium text-muted">
                {currentUser.role}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowFamilyModal(true)}
              className="inline-flex cursor-pointer items-center rounded-[2px] border border-border bg-surface px-3 py-1.5 text-xs text-muted transition hover:border-border-strong hover:text-foreground"
            >
              <span>家系マスタ</span>
            </button>

            {canCreate && (
              <button
                type="button"
                onClick={() => setModalMode("create")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[2px] bg-foreground px-3.5 py-1.5 text-xs font-medium text-background transition hover:bg-zinc-200"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>キャラ追加</span>
              </button>
            )}

            <form action="/auth/signout" method="post">
              <button
                type="submit"
                title="ログアウト"
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-border bg-surface px-2.5 py-1.5 text-xs text-muted transition hover:border-border-strong hover:text-foreground"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">ログアウト</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Search & Filter Bar */}
        <section className="rounded-[2px] border border-border/80 bg-surface/60 px-4 py-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-end">
            <div className="flex-1">
              <input
                type="search"
                placeholder="名前・英名・愛称・家系で検索（部分一致）..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full rounded-none border-0 border-b border-border bg-transparent px-1 py-2 text-sm text-foreground placeholder:text-subtle transition-colors focus:border-foreground focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="並び替え"
                className="rounded-none border-0 border-b border-border bg-transparent px-1.5 py-2 text-xs text-foreground transition-colors focus:border-foreground focus:outline-none [&>option]:bg-surface"
              >
                <option value="enrolment_asc">入学年度 昇順</option>
                <option value="enrolment_desc">入学年度 降順</option>
                <option value="name_asc">英名 A-Z 順</option>
                <option value="created_desc">登録日 新しい順</option>
              </select>

              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[2px] border px-3 py-1.5 text-xs font-medium transition",
                  showFilters || activeFilterCount > 0
                    ? "border-foreground/40 bg-surface-elevated text-foreground"
                    : "border-border bg-background text-muted hover:border-border-strong hover:text-foreground"
                )}
              >
                <span>絞り込み</span>
                {activeFilterCount > 0 && (
                  <span className="rounded-[2px] bg-foreground px-1.5 font-mono text-[10px] font-semibold text-background tabular-nums">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              {(query || activeFilterCount > 0) && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center rounded-[2px] px-2 py-1.5 text-xs text-subtle transition hover:text-foreground"
                >
                  <span>リセット</span>
                </button>
              )}
            </div>
          </div>

          {showFilters && (
            <div className="mt-5 grid gap-5 border-t border-border/80 pt-4 md:grid-cols-2 lg:grid-cols-4">
              {/* 所属寮 (OR) */}
              <div className="lg:col-span-2">
                <p className="text-[11px] font-medium tracking-[0.12em] uppercase text-subtle">
                  所属寮（複数選択可）
                </p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {HOUSES.map((h) => {
                    const active = selectedHouses.includes(h.value);
                    return (
                      <button
                        key={h.value}
                        type="button"
                        onClick={() => toggleHouse(h.value)}
                        className={cn(
                          "inline-flex items-center rounded-[2px] border px-3 py-1 text-xs font-medium transition",
                          active
                            ? h.badgeClass
                            : "border-border bg-background text-muted hover:border-border-strong hover:text-foreground"
                        )}
                      >
                        <span>{h.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 血統 & 作者 */}
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] font-medium tracking-[0.12em] uppercase text-subtle">
                    血統
                  </label>
                  <select
                    value={selectedPedigree}
                    onChange={(e) =>
                      setSelectedPedigree(e.target.value as PedigreeType | "ALL")
                    }
                    className="mt-1 w-full rounded-none border-0 border-b border-border bg-transparent px-1 py-1.5 text-xs text-foreground transition-colors focus:border-foreground focus:outline-none [&>option]:bg-surface"
                  >
                    <option value="ALL">すべて</option>
                    {PEDIGREES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium tracking-[0.12em] uppercase text-subtle">
                    作者
                  </label>
                  <select
                    value={selectedAuthorId}
                    onChange={(e) => setSelectedAuthorId(e.target.value)}
                    className="mt-1 w-full rounded-none border-0 border-b border-border bg-transparent px-1 py-1.5 text-xs text-foreground transition-colors focus:border-foreground focus:outline-none [&>option]:bg-surface"
                  >
                    <option value="ALL">すべての作者</option>
                    {authors.map((a) => (
                      <option key={a.user_id} value={a.user_id}>
                        {a.display_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium tracking-[0.12em] uppercase text-subtle">
                    家系
                  </label>
                  <select
                    value={selectedFamilyId}
                    onChange={(e) => setSelectedFamilyId(e.target.value)}
                    className="mt-1 w-full rounded-none border-0 border-b border-border bg-transparent px-1 py-1.5 text-xs text-foreground transition-colors focus:border-foreground focus:outline-none [&>option]:bg-surface"
                  >
                    <option value="ALL">すべての家系</option>
                    {families.map((f) => (
                      <option key={f.family_id} value={f.family_id}>
                        {f.reading ? `${f.name} (${f.reading})` : f.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* タイムライン検索 */}
              <div>
                <label className="block text-[11px] font-medium tracking-[0.12em] uppercase text-subtle">
                  タイムライン在籍検索（西暦）
                </label>
                <input
                  type="number"
                  min={900}
                  max={2500}
                  placeholder="例: 1993"
                  value={timelineYearInput}
                  onChange={(e) => setTimelineYearInput(e.target.value)}
                  className="mt-1 w-full rounded-none border-0 border-b border-border bg-transparent px-1 py-1.5 font-mono text-xs text-foreground tabular-nums placeholder:font-sans placeholder:text-subtle transition-colors focus:border-foreground focus:outline-none"
                />
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {[
                    { year: 1971, label: "1971 (親1年)" },
                    { year: 1991, label: "1991 (ハリー1年)" },
                    { year: 1993, label: "1993 (ハリー3年)" },
                    { year: 1997, label: "1997 (最終決戦)" },
                  ].map((preset) => (
                    <button
                      key={preset.year}
                      type="button"
                      onClick={() => setTimelineYearInput(String(preset.year))}
                      className="rounded-[2px] border border-border bg-background px-2 py-0.5 text-[11px] text-muted tabular-nums transition hover:border-border-strong hover:text-foreground"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Master-Detail Split View */}
        <div className="mt-10 grid gap-8 lg:grid-cols-12">
          {/* Left: Character List */}
          <section className="lg:col-span-5">
            <div className="mb-2.5 flex items-center justify-between px-0.5 text-xs text-subtle">
              <span className="tabular-nums">
                表示中:{" "}
                <strong className="font-medium text-foreground">
                  {filteredCharacters.length}
                </strong>{" "}
                / {initialCharacters.length} 名
              </span>
              {parsedTimelineYear !== null && (
                <span className="rounded-[2px] border border-border bg-surface px-2 py-0.5 text-[11px] text-foreground tabular-nums">
                  {parsedTimelineYear}年度 在籍者のみ
                </span>
              )}
            </div>

            {filteredCharacters.length === 0 ? (
              <div className="rounded-[2px] border border-dashed border-border bg-surface/40 p-10 text-center">
                <p className="text-sm text-muted">
                  条件に一致するキャラクターが見つかりませんでした。
                </p>
                {canCreate && initialCharacters.length === 0 && (
                  <button
                    type="button"
                    onClick={() => setModalMode("create")}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-[2px] bg-foreground px-4 py-2 text-xs font-medium text-background transition hover:bg-zinc-200"
                  >
                    <Plus className="h-4 w-4" />
                    最初のキャラクターを登録する
                  </button>
                )}
              </div>
            ) : (
              <ul className="divide-y divide-border/80 border-y border-border">
                {filteredCharacters.map((c) => {
                  const isSelected =
                    selectedCharacter?.character_id === c.character_id;
                  const houseStyle = getHouseStyle(c.house);
                  return (
                    <li key={c.character_id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(c.character_id)}
                        className={cn(
                          "group relative w-full py-3.5 pr-3 pl-4 text-left transition",
                          isSelected
                            ? "bg-surface-elevated/85"
                            : "bg-transparent hover:bg-surface/65"
                        )}
                      >
                        {/* Subtle left house indicator bar */}
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute inset-y-0 left-0 w-[3px] transition-opacity",
                            houseStyle.barClass,
                            isSelected
                              ? "opacity-100"
                              : "opacity-35 group-hover:opacity-75"
                          )}
                        />

                        <div className="flex items-start justify-between gap-2.5">
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-medium text-foreground">
                              {c.display_name}
                            </p>
                            <p className="truncate font-serif text-[15px] italic text-muted">
                              {c.full_name}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "inline-flex shrink-0 items-center rounded-[2px] border px-2 py-0.5 text-[11px] font-medium",
                              houseStyle.badgeClass
                            )}
                          >
                            {c.house}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-subtle">
                          <span className="font-mono font-medium text-muted tabular-nums">
                            {c.year_of_enrolment}年入学
                          </span>
                          <span>
                            {formatRelativeGenerationLabel(
                              c.year_of_enrolment,
                              "harry"
                            )}
                          </span>
                          {parsedTimelineYear !== null && (
                            <span className="rounded-[2px] bg-surface-elevated px-1.5 py-0.5 text-foreground tabular-nums">
                              {parsedTimelineYear}年:{" "}
                              {formatHogwartsStatus(
                                c.year_of_enrolment,
                                parsedTimelineYear
                              )}
                            </span>
                          )}
                          <span className="ml-auto">
                            {c.author?.display_name ?? "不明"}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Right: Character Detail */}
          <section className="lg:col-span-7">
            {selectedCharacter && selectedHouseStyle ? (
              <article className="relative overflow-hidden rounded-[2px] border border-border bg-surface/90 shadow-xl shadow-black/30">
                {/* Top house accent hairline */}
                <div
                  aria-hidden="true"
                  className={cn("h-[2px] w-full", selectedHouseStyle.barClass)}
                />

                <div className="p-6">
                  {actionError && (
                    <div className="mb-4 rounded-[2px] border border-red-500/30 bg-red-950/30 p-3 text-xs text-red-200">
                      {actionError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/80 pb-5">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "inline-flex items-center rounded-[2px] border px-2.5 py-0.5 text-xs font-medium",
                            selectedHouseStyle.badgeClass
                          )}
                        >
                          {selectedCharacter.house}
                        </span>
                        <span className="rounded-[2px] border border-border bg-background px-2.5 py-0.5 text-xs text-muted">
                          {selectedCharacter.pedigree}
                        </span>
                        {selectedCharacter.gender && (
                          <span className="rounded-[2px] border border-border bg-background px-2.5 py-0.5 text-xs text-muted">
                            {selectedCharacter.gender}
                          </span>
                        )}
                      </div>

                      <h2 className="mt-3.5 text-2xl font-semibold tracking-tight text-foreground">
                        {selectedCharacter.display_name}
                      </h2>
                      <p className="mt-0.5 font-serif text-xl italic text-muted">
                        {selectedCharacter.full_name}
                      </p>
                      {selectedCharacter.alias && (
                        <p className="mt-1.5 text-xs text-subtle">
                          愛称・別名:{" "}
                          <span className="text-muted">
                            {selectedCharacter.alias}
                          </span>
                        </p>
                      )}
                    </div>

                    {canModifySelected && (
                      <div ref={detailMenuRef} className="relative">
                        <button
                          type="button"
                          onClick={() => setShowDetailMenu((v) => !v)}
                          aria-label="操作メニュー"
                          aria-haspopup="menu"
                          aria-expanded={showDetailMenu}
                          className="inline-flex cursor-pointer items-center justify-center rounded-[2px] border border-border bg-background p-1.5 text-muted transition hover:border-border-strong hover:bg-surface-elevated hover:text-foreground"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>

                        {showDetailMenu && (
                          <div
                            role="menu"
                            aria-label="キャラクター操作"
                            className="absolute top-full right-0 z-20 mt-1.5 w-32 rounded-[2px] border border-border bg-surface py-1 shadow-xl shadow-black/50"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setShowDetailMenu(false);
                                setModalMode("edit");
                              }}
                              className="flex w-full cursor-pointer items-center px-3 py-1.5 text-left text-xs text-foreground transition hover:bg-surface-elevated"
                            >
                              編集
                            </button>
                            <div className="my-1 border-t border-border/80" />
                            <button
                              type="button"
                              role="menuitem"
                              disabled={deleting}
                              onClick={() => {
                                setShowDetailMenu(false);
                                handleDelete();
                              }}
                              className="flex w-full cursor-pointer items-center px-3 py-1.5 text-left text-xs text-red-300 transition hover:bg-red-950/40 disabled:opacity-50"
                            >
                              {deleting ? "削除中..." : "削除"}
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 学年度・タイムライン情報 */}
                  <div className="mt-5 rounded-[2px] border border-border/80 bg-background/60 p-4">
                    <div className="text-[11px] font-medium tracking-[0.14em] uppercase text-subtle">
                      <span>イギリス式学年度・世代情報</span>
                    </div>
                    <dl className="mt-3.5 grid gap-3.5 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-[11px] text-subtle">
                          入学年度（秋）
                        </dt>
                        <dd className="mt-0.5 font-mono font-medium text-foreground tabular-nums">
                          {selectedCharacter.year_of_enrolment}年9月入学
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-subtle">生年月日</dt>
                        <dd className="mt-0.5 font-mono text-foreground tabular-nums">
                          {selectedCharacter.date_of_birth ?? "未設定"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-subtle">ハリー基準</dt>
                        <dd className="mt-0.5 font-medium text-foreground">
                          {formatRelativeGenerationLabel(
                            selectedCharacter.year_of_enrolment,
                            "harry"
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] text-subtle">親世代基準</dt>
                        <dd className="mt-0.5 text-muted">
                          {formatRelativeGenerationLabel(
                            selectedCharacter.year_of_enrolment,
                            "marauders"
                          )}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-[11px] text-subtle">
                          ハリー1年次（1991年）の在籍状況
                        </dt>
                        <dd className="mt-0.5 text-foreground">
                          {selectedCharacter.pedigree === "Muggle" ||
                          selectedCharacter.pedigree === "Squib"
                            ? "ホグワーツ非在籍（Muggle / Squib）"
                            : formatHogwartsStatus(
                                selectedCharacter.year_of_enrolment,
                                HARRY_ENROLMENT_YEAR
                              )}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  {/* 属性・科目 */}
                  <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-[11px] text-subtle">
                        所属家系・ルーツ
                      </dt>
                      <dd className="mt-0.5 text-foreground">
                        {selectedCharacter.family ? (
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedFamilyId(
                                    selectedCharacter.family!.family_id
                                  );
                                  setShowFilters(true);
                                }}
                                title="この家系で絞り込む"
                                className="cursor-pointer font-medium text-foreground underline decoration-border-strong underline-offset-4 transition hover:decoration-foreground"
                              >
                                {selectedCharacter.family.name}
                              </button>
                              {selectedCharacter.family.reading && (
                                <span className="text-xs text-muted">
                                  ({selectedCharacter.family.reading})
                                </span>
                              )}
                            </div>
                            {selectedCharacter.family.motto && (
                              <p className="font-serif text-xs italic text-muted">
                                “{selectedCharacter.family.motto}”
                              </p>
                            )}
                            {selectedCharacter.family.description && (
                              <p className="text-xs leading-relaxed text-subtle">
                                {selectedCharacter.family.description}
                              </p>
                            )}
                          </div>
                        ) : (
                          selectedCharacter.house_of_origin ?? "—"
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-subtle">
                        作者（オーナー）
                      </dt>
                      <dd className="mt-0.5 text-foreground">
                        {selectedCharacter.author?.display_name ?? "不明"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-subtle">得意科目</dt>
                      <dd className="mt-0.5 text-foreground">
                        {selectedCharacter.fav_sub ?? "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-subtle">苦手科目</dt>
                      <dd className="mt-0.5 text-foreground">
                        {selectedCharacter.worst_sub ?? "—"}
                      </dd>
                    </div>
                  </dl>

                  {/* 杖 */}
                  <div className="mt-5 rounded-[2px] border border-border/80 bg-background/60 p-4">
                    <div className="text-[11px] font-medium tracking-[0.14em] uppercase text-subtle">
                      <span>所持する杖</span>
                    </div>
                    {selectedCharacter.wand ? (
                      <div className="mt-2.5 space-y-1 text-sm text-foreground">
                        <p>
                          {selectedCharacter.wand.wood} /{" "}
                          {selectedCharacter.wand.core}
                          {selectedCharacter.wand.length != null &&
                            ` / ${selectedCharacter.wand.length}インチ`}
                          {selectedCharacter.wand.flexibility &&
                            ` / ${selectedCharacter.wand.flexibility}`}
                        </p>
                        {selectedCharacter.wand.description && (
                          <p className="text-xs leading-relaxed text-muted">
                            {selectedCharacter.wand.description}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-subtle">
                        未登録 / 所持なし
                      </p>
                    )}
                  </div>

                  {/* 設定詳細 */}
                  {selectedCharacter.notes && (
                    <div className="mt-5">
                      <h3 className="text-[11px] font-medium tracking-[0.14em] uppercase text-subtle">
                        設定詳細・メモ
                      </h3>
                      <p className="mt-2 whitespace-pre-wrap rounded-[2px] border border-border/70 bg-background/50 p-4 text-sm leading-relaxed text-foreground/90">
                        {selectedCharacter.notes}
                      </p>
                    </div>
                  )}

                  {/* 同時期在学者 */}
                  <div className="mt-6 border-t border-border/80 pt-5">
                    <div className="text-[11px] font-medium tracking-[0.14em] uppercase text-subtle">
                      <span>同時期在学者（{contemporaries.length}名）</span>
                    </div>
                    {contemporaries.length === 0 ? (
                      <p className="mt-2 text-xs text-subtle">
                        登録されている同時期在学者はいません。
                      </p>
                    ) : (
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {contemporaries.map((peer) => {
                          const peerHouse = getHouseStyle(peer.house);
                          const diff =
                            selectedCharacter.year_of_enrolment -
                            peer.year_of_enrolment;
                          const diffLabel =
                            diff === 0
                              ? "同学年"
                              : diff > 0
                                ? `${diff}学年上`
                                : `${Math.abs(diff)}学年下`;
                          return (
                            <button
                              key={peer.character_id}
                              type="button"
                              onClick={() => setSelectedId(peer.character_id)}
                              className="inline-flex items-center gap-1.5 rounded-[2px] border border-border bg-background/80 px-3 py-1 text-xs text-foreground transition hover:border-border-strong hover:bg-surface-elevated"
                            >
                              <span
                                className={cn(
                                  "h-1.5 w-1.5 rounded-[2px]",
                                  peerHouse.dotClass
                                )}
                              />
                              <span>{peer.display_name}</span>
                              <span className="text-[10px] text-subtle">
                                {diffLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ) : (
              <div className="rounded-[2px] border border-dashed border-border bg-surface/40 p-12 text-center text-sm text-muted">
                左の一覧からキャラクターを選択すると詳細が表示されます。
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Create / Edit Modal */}
      {modalMode && (
        <CharacterFormModal
          mode={modalMode}
          initialCharacter={modalMode === "edit" ? selectedCharacter : null}
          families={families}
          onClose={() => setModalMode(null)}
          onSaved={(savedId) => {
            setModalMode(null);
            if (savedId) setSelectedId(savedId);
            router.refresh();
          }}
        />
      )}

      {/* Family Master Modal */}
      {showFamilyModal && (
        <FamilyMasterModal
          currentUser={currentUser}
          families={families}
          memberCountByFamilyId={memberCountByFamilyId}
          onSelectFilterFamily={(familyId) => {
            setSelectedFamilyId(familyId);
            setShowFilters(true);
          }}
          onClose={() => setShowFamilyModal(false)}
        />
      )}

      {/* Initial Onboarding or Header Display Name Modal */}
      {!currentUser.is_profile_initialized ? (
        <DisplayNameModal
          mode="initial"
          currentDisplayName={currentUser.display_name}
        />
      ) : (
        showNameModal && (
          <DisplayNameModal
            mode="edit"
            currentDisplayName={currentUser.display_name}
            onClose={() => setShowNameModal(false)}
          />
        )
      )}
    </div>
  );
}
