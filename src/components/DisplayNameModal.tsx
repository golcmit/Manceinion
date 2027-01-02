"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { UserRoundPen, X } from "lucide-react";
import { updateProfileNameAction } from "@/app/actions/characters";

interface DisplayNameModalProps {
  mode: "initial" | "edit";
  currentDisplayName: string;
  onClose?: () => void;
}

export function DisplayNameModal({
  mode,
  currentDisplayName,
  onClose,
}: DisplayNameModalProps) {
  const router = useRouter();
  const [name, setName] = useState(
    mode === "initial" ? "" : currentDisplayName
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isInitial = mode === "initial";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmed = name.trim();
    if (!trimmed) {
      setError("表示名（作者名）を入力してください。");
      return;
    }

    setSubmitting(true);
    try {
      const result = await updateProfileNameAction(trimmed);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.refresh();
      onClose?.();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="display-name-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-2xl shadow-black/60">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-background">
              <UserRoundPen className="h-4 w-4 text-foreground" />
            </div>
            <div>
              <h2
                id="display-name-modal-title"
                className="text-sm font-semibold text-foreground"
              >
                {isInitial
                  ? "表示名（作者名）を設定してください"
                  : "表示名（作者名）の変更"}
              </h2>
              <p className="text-[11px] text-subtle">
                {isInitial ? "初回ログイン設定" : "プロフィール設定"}
              </p>
            </div>
          </div>

          {!isInitial && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="閉じる"
              className="rounded-lg p-1 text-subtle transition hover:bg-surface-elevated hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <p className="mt-4 text-xs leading-relaxed text-muted">
          {isInitial
            ? "Manceinion 内で他のメンバーに表示されるハンドルネームを入力してください。Google / Discord のアカウント名とは別の名前を使えます（後からヘッダーよりいつでも変更できます）。"
            : "キャラクター一覧や作者フィルタに表示される名前を変更します。"}
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="display-name-input"
              className="block text-xs font-medium text-foreground"
            >
              表示名（作者名）
            </label>
            <input
              id="display-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              autoFocus
              placeholder="例: 創作ネーム"
              className="mt-1.5 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-subtle focus:border-border-strong focus:outline-none"
            />
            <p className="mt-1 text-right text-[11px] text-subtle">
              {name.trim().length} / 40
            </p>
          </div>

          {error && (
            <p className="rounded-lg border border-red-500/30 bg-red-950/30 px-3 py-2 text-xs text-red-200">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            {!isInitial && onClose && (
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="rounded-lg border border-border bg-surface px-3.5 py-2 text-xs text-muted transition hover:border-border-strong hover:text-foreground disabled:opacity-50"
              >
                キャンセル
              </button>
            )}
            <button
              type="submit"
              disabled={submitting || name.trim().length === 0}
              className="rounded-lg bg-foreground px-4 py-2 text-xs font-medium text-background transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? "保存中..."
                : isInitial
                  ? "この名前ではじめる"
                  : "変更を保存"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
