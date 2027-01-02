"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, LogOut, RefreshCw } from "lucide-react";

interface PendingApprovalCardProps {
  userId: string;
}

export function PendingApprovalCard({ userId }: PendingApprovalCardProps) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  async function handleCopy() {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(userId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError(true);
    }
  }

  function handleRefresh() {
    setRefreshing(true);
    router.refresh();
    window.setTimeout(() => setRefreshing(false), 600);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
      <div className="rounded-xl border border-border bg-surface/90 p-8 shadow-2xl shadow-black/50 backdrop-blur-sm">
        <div className="text-center">
          {/* Subtle 4-house emblem dots */}
          <div
            className="mx-auto flex items-center justify-center gap-2"
            aria-hidden="true"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-gryffindor" />
            <span className="h-1.5 w-1.5 rounded-full bg-slytherin" />
            <span className="h-1.5 w-1.5 rounded-full bg-ravenclaw" />
            <span className="h-1.5 w-1.5 rounded-full bg-hufflepuff" />
          </div>

          <p className="mt-5 text-[11px] font-medium tracking-[0.32em] uppercase text-subtle">
            Hogwarts Archives
          </p>
          <h1 className="mt-1.5 font-serif text-3xl font-medium tracking-[0.04em] text-foreground">
            Manceinion
          </h1>

          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-950/30 px-3 py-1 text-[11px] font-medium text-amber-200">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
            <span>承認待ち（仮登録）</span>
          </div>
        </div>

        <div className="mt-6 space-y-3 text-center">
          <h2 className="text-base font-semibold text-foreground">
            仮登録が完了しました！
          </h2>
          <p className="text-xs leading-relaxed text-muted">
            本登録のため、以下の ID を管理者の Twitter DM に送信してください。
          </p>
        </div>

        <div className="mt-5 rounded-lg border border-border bg-background/90 p-3">
          <p className="text-[10px] font-medium tracking-[0.18em] uppercase text-subtle">
            User ID (UUID)
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <code className="min-w-0 flex-1 select-all break-all font-mono text-xs text-foreground">
              {userId}
            </code>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground transition hover:border-border-strong hover:bg-surface-elevated"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">コピー済み</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-muted" />
                  <span>コピー</span>
                </>
              )}
            </button>
          </div>
          {copyError && (
            <p className="mt-2 text-[11px] text-amber-300">
              自動コピーに失敗しました。上の ID を手動で選択してコピーしてください。
            </p>
          )}
        </div>

        <p className="mt-4 text-xs leading-relaxed text-subtle">
          本登録は管理者が手動で行うため、完了までに数時間〜数日を要する可能性があります。本登録完了後、このページを再読み込みするとアーカイブへアクセスできます。
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-foreground px-4 py-2 text-xs font-medium text-background transition hover:bg-zinc-200 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            <span>承認状態を再確認</span>
          </button>

          <form action="/auth/signout" method="post" className="sm:w-auto">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-4 py-2 text-xs text-muted transition hover:border-border-strong hover:text-foreground"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>ログアウト</span>
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
