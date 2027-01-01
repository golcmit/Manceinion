import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type {
  CharacterWithRelations,
  UserRow,
} from "@/lib/supabase/database.types";
import { CharacterExplorer } from "@/components/CharacterExplorer";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [{ data: profile }, { data: authors }, { data: characters }] =
    await Promise.all([
      supabase
        .from("users")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase
        .from("users")
        .select("user_id, display_name, role")
        .order("display_name", { ascending: true }),
      supabase
        .from("characters")
        .select(
          `
          *,
          author:users!characters_author_id_fkey(user_id, display_name, role),
          wand:wands!characters_wand_id_fkey(*)
        `
        )
        .order("year_of_enrolment", { ascending: true })
        .order("full_name", { ascending: true }),
    ]);

  const currentUser: UserRow = profile ?? {
    user_id: user.id,
    display_name: user.email?.split("@")[0] ?? "Creator",
    role: "Creator",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return (
    <CharacterExplorer
      currentUser={currentUser}
      initialCharacters={
        (characters ?? []) as unknown as CharacterWithRelations[]
      }
      authors={authors ?? []}
    />
  );
}
