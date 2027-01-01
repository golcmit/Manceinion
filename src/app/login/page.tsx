"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Mail, Sparkles, CheckCircle2, AlertCircle, KeyRound } from "lucide-react";

function translateAuthError(code: string | null, description: string | null): string {
  if (code === "otp_expired") {
    return "ログインリンクの有効期限が切れたか、既に使用されています（メールソフトのリンク自動チェックで消費される場合があります）。もう一度お試しいただくか、Googleログインをご利用ください。";
  }
  if (description) {
    return `ログインに失敗しました: ${description}`;
  }
  return "ログインの検証に失敗しました。もう一度お試しください。";
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.53 5.53 0 0 1-2.4 3.63v3h3.89c2.28-2.1 3.53-5.19 3.53-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.89-3c-1.08.72-2.45 1.15-4.04 1.15-3.11 0-5.74-2.1-6.68-4.92H1.3v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.32 14.32A7.2 7.2 0 0 1 4.94 12c0-.81.14-1.6.38-2.32V6.59H1.3A12 12 0 0 0 0 12c0 1.94.46 3.77 1.3 5.41l4.02-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.59l4.02 3.09c.94-2.82 3.57-4.92 6.68-4.92Z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [otpToken, setOtpToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [sent, setSent] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(
      window.location.hash.startsWith("#")
        ? window.location.hash.slice(1)
        : window.location.hash
    );

    const hasError =
      searchParams.get("error") ||
      hashParams.get("error") ||
      searchParams.get("error_code") ||
      hashParams.get("error_code");

    if (hasError) {
      const code =
        hashParams.get("error_code") ?? searchParams.get("error_code");
      const description =
        hashParams.get("error_description") ??
        searchParams.get("error_description");
      setErrorMessage(translateAuthError(code, description));
    }
  }, []);

  async function handleGoogleLogin() {
    setErrorMessage(null);
    setGoogleLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setErrorMessage(error.message);
        setGoogleLoading(false);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Googleログインの開始に失敗しました。"
      );
      setGoogleLoading(false);
    }
  }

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

  async function handleVerifyOtp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    const token = otpToken.trim();
    if (!token) {
      setErrorMessage("確認コードを入力してください。");
      return;
    }

    setVerifyingOtp(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token,
        type: "email",
      });

      if (error) {
        setErrorMessage(translateAuthError(error.code ?? null, error.message));
        return;
      }

      router.push("/");
      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "確認コードの検証に失敗しました。"
      );
    } finally {
      setVerifyingOtp(false);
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
            Googleアカウント、またはメールアドレスのマジックリンクでログインできます。
          </p>
        </div>

        {errorMessage && (
          <div className="mt-6 flex items-start gap-2 rounded-md border border-red-500/40 bg-red-950/40 p-3 text-xs leading-relaxed text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Google OAuth Login */}
        <div className="mt-6">
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={googleLoading}
            className="flex w-full items-center justify-center gap-2.5 rounded-md border border-border bg-parchment px-4 py-2.5 text-sm font-semibold text-background transition hover:bg-parchment-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            <GoogleIcon />
            <span>
              {googleLoading ? "Googleへ移動中..." : "Google でログイン"}
            </span>
          </button>
        </div>

        <div className="my-6 flex items-center gap-3 text-[11px] text-muted">
          <div className="h-px flex-1 bg-border/70" />
          <span>またはメールでログイン</span>
          <div className="h-px flex-1 bg-border/70" />
        </div>

        {sent ? (
          <div className="space-y-5">
            <div className="rounded-md border border-gold/40 bg-gold/10 p-4 text-sm text-foreground">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
                <div>
                  <p className="font-medium text-gold">
                    ログインリンクを送信しました
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    <span className="text-foreground">{email}</span>{" "}
                    宛てのメールを開き、記載されたリンクを同じブラウザで開いてログインしてください。
                  </p>
                </div>
              </div>
            </div>

            <form
              onSubmit={handleVerifyOtp}
              className="space-y-3 rounded-md border border-border/70 bg-background/50 p-4"
            >
              <label
                htmlFor="otp_token"
                className="flex items-center gap-1.5 text-xs font-medium text-gold/90"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>確認コードでログイン（メールにコードがある場合）</span>
              </label>
              <input
                id="otp_token"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="6〜8桁のコード"
                value={otpToken}
                onChange={(e) => setOtpToken(e.target.value)}
                className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted/60 focus:border-gold focus:outline-none"
              />
              <button
                type="submit"
                disabled={verifyingOtp}
                className="w-full rounded-md border border-gold/60 bg-gold/15 px-3 py-2 text-xs font-semibold text-gold transition hover:bg-gold/25 disabled:opacity-60"
              >
                {verifyingOtp ? "確認中..." : "確認コードでログイン"}
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                setSent(false);
                setOtpToken("");
                setErrorMessage(null);
              }}
              className="block w-full text-center text-xs text-gold underline underline-offset-4 hover:text-gold-bright"
            >
              別のメールアドレスでやり直す / 再送信する
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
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
                  placeholder="user@example.com"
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
                ユーザー名（初回登録時のみ反映・任意）
              </label>
              <input
                id="display_name"
                name="display_name"
                type="text"
                maxLength={50}
                placeholder="例: 田中花子"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 w-full rounded-md border border-border bg-background/80 px-3 py-2.5 text-sm text-foreground placeholder:text-muted/60 focus:border-gold focus:outline-none"
              />
            </div>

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
