import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabaseServer";
import AddUserForm from "./AddUserForm";

export const dynamic = "force-dynamic";

export default async function AddUserPage() {
  const supabase = await createSupabaseServer();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } =
    await supabase
      .from("user_profiles")
      .select("role, is_active")
      .eq("id", user.id)
      .maybeSingle();

  const allowedCreators = [
    "super_admin",
    "club_admin",
    "chairman",
  ];

  if (
    profileError ||
    !profile ||
    profile.is_active !== true ||
    !allowedCreators.includes(profile.role)
  ) {
    redirect("/dashboard");
  }

  return <AddUserForm />;
}