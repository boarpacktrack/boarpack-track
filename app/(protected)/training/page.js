
import { Header, FooterNav } from "@/app/components";
import { createSupabaseServer } from "@/lib/supabaseServer";
import { redirect } from "next/navigation";

export default async function TrainingPage({ searchParams }) {
  const supabase = await createSupabaseServer();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const params = await searchParams;
  const clubId = params?.club_id;
  const teamId = params?.team_id;

  let club = null;
  let team = null;
  let players = [];
  let errorMessage = "";

  if (clubId && teamId) {
    const { data: clubData, error: clubError } = await supabase
      .from("clubs")
      .select("*")
      .eq("id", clubId)
      .single();

    const { data: teamData, error: teamError } = await supabase
      .from("teams")
      .select("*")
      .eq("id", teamId)
      .eq("club_id", clubId)
      .single();

    if (clubError || teamError || !clubData || !teamData) {
      console.error(
        "Training squad loading error:",
        clubError || teamError
      );

      errorMessage = "Unable to load the selected squad.";
    } else {
      club = clubData;
      team = teamData;

      const { data: playerData, error: playerError } = await supabase
        .from("Players")
        .select("id, First_name, Last_name, Pt_number, Primary_position")
        .eq("team_id", teamId)
        .order("First_name");

      if (playerError) {
        console.error("Training player loading error:", playerError);
        errorMessage = "Unable to load squad players.";
      } else {
        players = playerData || [];
      }
    }
  }

  return (
    <main className="app">
      <Header
        active="Training"
        clubId={clubId}
        teamId={teamId}
      />

      {!club || !team ? (
        <section className="panel">
          <h2>Training Centre</h2>
          <p>
            {errorMessage ||
              "Please select a squad from your dashboard."}
          </p>
        </section>
      ) : (
        <>
          <a
            href={`/admin/teams/${teamId}`}
            style={{
              display: "inline-block",
              margin: "16px 0",
              color: "#f5b51b",
              fontWeight: "bold",
            }}
          >
            ← Back to Squad
          </a>

          <section className="grid">
            <div className="panel wide">
              <p style={{ color: "#f5b51b" }}>
                BOAR PACK TRACK
              </p>

              <h2>Training Centre</h2>

              <h3>
                {club.Name} {team.team_name}
              </h3>

              <div className="stats">
                <div className="stat">
                  <b>{errorMessage ? "—" : players.length}</b>
                  Registered Players
                </div>

                <div className="stat">
                  <b>—</b>
                  Present
                </div>

                <div className="stat">
                  <b>—</b>
                  Absent
                </div>

                <div className="stat">
                  <b>—</b>
                  Attendance
                </div>
              </div>
            </div>

            <div className="panel wide">
              <h3>📋 Training Register</h3>

              {errorMessage ? (
                <p>{errorMessage}</p>
              ) : players.length === 0 ? (
                <p>No players registered in this squad.</p>
              ) : (
                players.map((player) => (
                  <div
                    key={player.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "14px 0",
                      borderBottom:
                        "1px solid rgba(255,255,255,0.15)",
                    }}
                  >
                    <div>
                      <strong>
                        {player.First_name} {player.Last_name}
                      </strong>

                      <p className="small">
                        {player.Pt_number} · {player.Primary_position}
                      </p>
                    </div>

                    <span style={{ color: "#f5b51b" }}>
                      Not Recorded
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </>
      )}

      <FooterNav clubId={clubId} teamId={teamId} />
    </main>
  );
}
