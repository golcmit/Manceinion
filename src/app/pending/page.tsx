import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PendingApprovalCard } from "@/components/PendingApprovalCard";

export const dynamic = "force-dynamic";

export default async function PendingPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (profile && profile.role !== "Pending") {
    redirect("/");
  }

  return <PendingApprovalCard userId={user.id} />;
}
