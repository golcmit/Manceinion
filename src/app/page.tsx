import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type {
  CharacterWithRelations,
  FamilyRow,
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

  const { data: profile } = await supabase
    .from("users")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!profile || profile.role === "Pending") {
    redirect("/pending");
  }

  const [{ data: authors }, { data: families }, { data: characters }] =
    await Promise.all([
      supabase
        .from("users")
        .select("user_id, display_name, role")
        .neq("role", "Pending")
        .order("display_name", { ascending: true }),
      supabase
        .from("families")
        .select("*")
        .order("name", { ascending: true }),
      supabase
        .from("characters")
        .select(
          `
          *,
          author:users!characters_author_id_fkey(user_id, display_name, role),
          wand:wands!characters_wand_id_fkey(*),
          family:families!characters_family_id_fkey(*)
        `
        )
        .order("year_of_enrolment", { ascending: true })
        .order("full_name", { ascending: true }),
    ]);

  const currentUser: UserRow = profile;

  return (
    <CharacterExplorer
      currentUser={currentUser}
      initialCharacters={
        (characters ?? []) as unknown as CharacterWithRelations[]
      }
      authors={authors ?? []}
      families={(families ?? []) as FamilyRow[]}
    />
  );
}
