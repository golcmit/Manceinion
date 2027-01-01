"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { Mail, Sparkles, CheckCircle2, AlertCircle } from "lucide-react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMessage("メールアドレスを入力してください。");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback`;
      const trimmedName = displayName.trim();

      const { error } = await supabase.auth.signInWithOtp({
        email: trimmedEmail,
        options: {
          emailRedirectTo: redirectTo,
          data: trimmedName ? { display_name: trimmedName } : undefined,
        },
      });

      if (error) {
        setErrorMessage(error.message);
      } else {
        setSent(true);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "ログインメールの送信に失敗しました。"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-16">
      <div className="rounded-lg border border-border bg-surface/90 p-8 shadow-2xl">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-gold/40 bg-gold/10 text-gold">
            <Sparkles className="h-6 w-6" />
          </div>
          <p className="mt-4 text-xs tracking-[0.28em] uppercase text-gold/80">
            Hogwarts Archives
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold tracking-wider text-gold">
            Manceinion
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            メールアドレスを入力すると、パスワード不要のログイン用リンク（マジックリンク）をお送りします。
          </p>
        </div>

        {sent ? (
          <div className="mt-8 rounded-md border border-gold/40 bg-gold/10 p-4 text-sm text-foreground">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
              <div>
                <p className="font-medium text-gold">
                  ログインリンクを送信しました
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  <span className="text-foreground">{email}</span>{" "}
                  宛てのメールを開き、記載されたリンクをクリックしてログインしてください。
                </p>
                <button
                  type="button"
                  onClick={() => setSent(false)}
                  className="mt-3 text-xs text-gold underline underline-offset-4 hover:text-gold-bright"
                >
                  別のメールアドレスでやり直す
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-medium text-gold/90"
              >
                メールアドレス <span className="text-red-400">*</span>
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="creator@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-md border border-border bg-background/80 py-2.5 pr-3 pl-9 text-sm text-foreground placeholder:text-muted/60 focus:border-gold focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="display_name"
                className="block text-xs font-medium text-gold/90"
              >
                作者名（初回登録時のみ反映・任意）
              </label>
              <input
                id="display_name"
                name="display_name"
                type="text"
                maxLength={50}
                placeholder="例: 星香、末摘花"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-border bg-background/80 px-3 py-2.5 text-sm text-foreground placeholder:text-muted/60 focus:border-gold focus:outline-none"
              />
            </div>

            {errorMessage && (
              <div className="flex items-start gap-2 rounded-md border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <span>{errorMessage}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-gold px-4 py-2.5 text-sm font-semibold text-background transition hover:bg-gold-bright disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "送信中..." : "マジックリンクを送信"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
