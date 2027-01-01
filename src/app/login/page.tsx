"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { AlertCircle } from "lucide-react";

type OAuthProvider = "google" | "discord";

function translateAuthError(
  code: string | null,
  description: string | null
): string {
  if (code === "access_denied") {
    return "ログインがキャンセルされました。もう一度お試しください。";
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

function DiscordIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.11 13.11 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const [loadingProvider, setLoadingProvider] = useState<OAuthProvider | null>(
    null
  );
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
        hashParams.get("error_code") ??
        searchParams.get("error_code") ??
        hashParams.get("error") ??
        searchParams.get("error");
      const description =
        hashParams.get("error_description") ??
        searchParams.get("error_description");
      setErrorMessage(translateAuthError(code, description));
    }
  }, []);

  async function handleOAuthLogin(provider: OAuthProvider) {
    setErrorMessage(null);
    setLoadingProvider(provider);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setErrorMessage(error.message);
        setLoadingProvider(null);
      }
    } catch (err) {
      const providerLabel = provider === "google" ? "Google" : "Discord";
      setErrorMessage(
        err instanceof Error
          ? err.message
          : `${providerLabel}ログインの開始に失敗しました。`
      );
      setLoadingProvider(null);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-6 py-16">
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
          <h1 className="mt-1.5 font-serif text-4xl font-medium tracking-[0.06em] text-foreground">
            Manceinion
          </h1>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Google または Discord アカウントでログインしてください。
          </p>
        </div>

        {errorMessage && (
          <div className="mt-6 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-950/30 p-3 text-xs leading-relaxed text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="mt-8 space-y-2.5">
          <button
            type="button"
            onClick={() => handleOAuthLogin("google")}
            disabled={loadingProvider !== null}
            className="flex w-full items-center justify-center gap-2.5 rounded-lg bg-foreground px-4 py-2.5 text-sm font-medium text-background transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <GoogleIcon />
            <span>
              {loadingProvider === "google"
                ? "Googleへ移動中..."
                : "Google でログイン"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleOAuthLogin("discord")}
            disabled={loadingProvider !== null}
            className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-[#5865F2]/50 bg-[#5865F2] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#4752C4] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <DiscordIcon />
            <span>
              {loadingProvider === "discord"
                ? "Discordへ移動中..."
                : "Discord でログイン"}
            </span>
          </button>
        </div>
      </div>
    </main>
  );
}
