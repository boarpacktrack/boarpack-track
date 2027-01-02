
import { Header, FooterNav } from "@/app/components";
import { createSupabaseServer } from "@/lib/supabaseServer";
import { redirect } from "next/navigation";

export default async function PlayersPage({ searchParams }) {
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

  let players = [];
  let squad = null;
  let club = null;
  let errorMessage = "";

  if (clubId && teamId) {
    const { data: clubData, error: clubError } = await supabase
      .from("clubs")
      .select("*")
      .eq("id", clubId)
      .maybeSingle();

    club = clubData;

    const { data: squadData, error: squadError } = await supabase
      .from("teams")
      .select("*")
      .eq("id", teamId)
      .eq("club_id", clubId)
      .maybeSingle();

    squad = squadData;

    if (clubError || squadError) {
      console.error("Squad loading error:", clubError || squadError);
      errorMessage = "Unable to load squad.";
    } else if (club && squad) {
      const { data, error } = await supabase
        .from("Players")
        .select("*")
        .eq("team_id", teamId)
.eq("Active", true)
        .order("Pt_number");

      players = data || [];

      if (error) {
        console.error("Player loading error:", error);
        errorMessage = "Unable to load players.";
      }
    } else {
      errorMessage = "Squad could not be loaded.";
    }
  }

  return (
    <main className="app">
      <Header active="Players" clubId={clubId} teamId={teamId} />

      <section className="grid">
        <div className="panel wide">

          {squad && (
            <a href={`/admin/teams/${teamId}`}>
              ← Back to Squad
            </a>
          )}

          <h2>
            {club?.Name} {squad?.team_name} Players
          </h2>

          {!clubId || !teamId ? (
            <p>Please select a squad from your dashboard.</p>
          ) : errorMessage ? (
            <p>{errorMessage}</p>
          ) : squad && (
            <>
              <p className="small">
                {players.length} / 30 Players
              </p>

              <a
                href={`/admin/players/create?club_id=${clubId}&team_id=${teamId}`}
                className="btn"
              >
                + Add Player
              </a>

              <div className="cards">
                {players.map((p) => (
                  <a
                    className="card"
                    key={p.id || p.Pt_number}
                    href={`/players/${p.Pt_number}`}
                  >
                    <div className="pt">
                      {p.Pt_number}
                    </div>

                    <div className="name">
                      {p.Name || `${p.First_name || ""} ${p.Last_name || ""}`}
                    </div>

                    <div>
                      {p.Primary_Position || p.Primary_position}
                    </div>

                    <span className="badge">
                      {p.Caps || 0} Caps
                    </span>

                    {(p.Secondary_Position || p.Secondary_position) && (
                      <span className="badge">
                        {p.Secondary_Position || p.Secondary_position}
                      </span>
                    )}
                  </a>
                ))}

                {!players.length && (
                  <div className="card">
                    <div className="name">
                      No players in this squad yet
                    </div>
                    <p className="small">
                      Use Add Player to get started.
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      <FooterNav clubId={clubId} teamId={teamId} />
    </main>
  );
}
