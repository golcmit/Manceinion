import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = searchParams.get("next") ?? "/";
  const safeNext = next.startsWith("/") ? next : "/";

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
    const params = new URLSearchParams({
      error: "auth_callback_failed",
      error_description: error.message,
    });
    return NextResponse.redirect(`${origin}/login?${params.toString()}`);
  }

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    if (!error) {
      return NextResponse.redirect(`${origin}${safeNext}`);
    }
    const params = new URLSearchParams({
      error: "auth_callback_failed",
      error_description: error.message,
    });
    return NextResponse.redirect(`${origin}/login?${params.toString()}`);
  }

  const errorCode = searchParams.get("error_code");
  const errorDesc = searchParams.get("error_description");
  const params = new URLSearchParams({ error: "auth_callback_failed" });
  if (errorCode) params.set("error_code", errorCode);
  if (errorDesc) params.set("error_description", errorDesc);

  return NextResponse.redirect(`${origin}/login?${params.toString()}`);
}
