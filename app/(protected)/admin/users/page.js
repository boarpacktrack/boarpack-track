import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseServer } from "@/lib/supabaseServer";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export const dynamic = "force-dynamic";

export default async function ManageUsersPage() {
  const supabase = await createSupabaseServer();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("user_profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (
    profileError ||
    profile?.role !== "super_admin" ||
    profile?.is_active !== true
  ) {
    redirect("/dashboard");
  }

  const { data: users, error } = await supabaseAdmin
    .from("user_profiles")
    .select(`
      id,
      full_name,
      email,
      role,
      club_id,
      is_active,
      last_login
    `)
    .order("full_name", { ascending: true });

  return (
    <main
      style={{
        padding: "30px",
        minHeight: "100vh",
        background: "#102a43",
        color: "white",
      }}
    >
      <Link
        href="/dashboard"
        style={{ color: "#facc15" }}
      >
        ← Back to Command Centre
      </Link>

      <h1>Manage Users</h1>

      <p>
        Manage Boar Pack Track user accounts and access.
      </p>

      <Link
        href="/admin/users/new"
        style={{
          display: "inline-block",
          background: "#facc15",
          color: "#102a43",
          padding: "12px 20px",
          borderRadius: "8px",
          fontWeight: "bold",
          marginBottom: "24px",
        }}
      >
        + Add User
      </Link>

      <h2>Registered Users ({users?.length || 0})</h2>

      {error ? (
        <p>Unable to load users.</p>
      ) : (
        (users || []).map((account) => (
          <div
            key={account.id}
            style={{
              background: "#1e4976",
              padding: "20px",
              borderRadius: "12px",
              marginBottom: "14px",
              border: "1px solid #365d85",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <h3 style={{ color: "#facc15" }}>
                {account.full_name || "Unnamed User"}
              </h3>

              <span
                style={{
                  background: account.is_active
                    ? "#166534"
                    : "#991b1b",
                  padding: "6px 12px",
                  borderRadius: "20px",
                  fontSize: "12px",
                  fontWeight: "bold",
                }}
              >
                {account.is_active
                  ? "ACTIVE"
                  : "INACTIVE"}
              </span>
            </div>

            <p>
              Email: {account.email || "Not provided"}
            </p>

            <p>
              Role:{" "}
              {(account.role || "Unknown")
                .replaceAll("_", " ")
                .toUpperCase()}
            </p>

            <p>
              Club ID:{" "}
              {account.club_id ?? "Not assigned"}
            </p>

            <p>
              Last login:{" "}
              {account.last_login
                ? new Date(
                    account.last_login
                  ).toLocaleString("en-GB", {
                    timeZone: "Europe/London",
                  })
                : "Not recorded"}
            </p>
          </div>
        ))
      )}
    </main>
  );
}