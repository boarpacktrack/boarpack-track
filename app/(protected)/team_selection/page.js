import { Header, FooterNav } from "@/app/components";
import { createSupabaseServer } from "@/lib/supabaseServer";
import { redirect } from "next/navigation";
import TeamSelector from "./TeamSelector";

export const dynamic = "force-dynamic";

export default async function TeamSelectionPage({ searchParams }) {
  const supabase = await createSupabaseServer();

  const {
    data: { user },
    error: authError
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect("/login");
  }

  const params = await searchParams;

  const clubId = params?.club_id;
  const teamId = params?.team_id;
  const matchId = params?.match_id;

  let players = [];
  let team = null;
  let match = null;
  let canEdit = false;
  let errorMessage = "";

  if (clubId && teamId) {
    const { data: teamData, error: teamError } = await supabase
      .from("teams")
      .select("id, team_name, club_id")
      .eq("id", teamId)
      .eq("club_id", clubId)
      .maybeSingle();

    if (teamError || !teamData) {
      errorMessage = "Unable to access the selected squad.";
    } else {
      team = teamData;

      let matchQuery = supabase
        .from("Matches")
        .select("*")
        .eq("club_id", clubId)
        .eq("team_id", teamId)
        .eq("status", "scheduled");

      if (matchId) {
        matchQuery = matchQuery.eq("id", matchId);
      } else {
        matchQuery = matchQuery
          .order("Match_date", { ascending: true })
          .order("id", { ascending: true })
          .limit(1);
      }

      const {
        data: matchData,
        error: matchError
      } = await matchQuery.maybeSingle();

      if (matchError || !matchData) {
        errorMessage = "No accessible scheduled fixture found.";
      } else {
        match = matchData;

        const { data, error } = await supabase
          .from("Players")
          .select("id, First_name, Last_name, Primary_position")
          .eq("team_id", teamId)
.eq("Active", true)
          .order("Last_name", { ascending: true });

        if (error) {
          errorMessage = "Unable to load squad players.";
        } else {
          players = data || [];
        }

        const { data: permission, error: permissionError } =
          await supabase.rpc("can_manage_matchday", {
            p_club_id: clubId,
            p_team_id: teamId
          });

        canEdit = !permissionError && permission === true;

        if (permissionError) {
          console.error(
            "Matchday permission error:",
            permissionError
          );
        }
      }
    }
  } else {
    errorMessage = "Please select a squad from your dashboard.";
  }

  const squadQuery = new URLSearchParams({
    ...(clubId ? { club_id: clubId } : {}),
    ...(teamId ? { team_id: teamId } : {}),
    ...(match ? { match_id: String(match.id) } : {})
  }).toString();

  return (
    <main className="app">
      <Header
        active="Team Selection"
        clubId={clubId}
        teamId={teamId}
      />

      <section className="panel wide">
        <h2>Team Selection</h2>

        {team && <h3>{team.team_name}</h3>}

        {match && (
          <>
            <h3>🏉 {match.Opponent}</h3>

            <p>
              {match.Venue} • {match.Match_date?.split("-").reverse().join("/") || "Date not set"}
            </p>

            <p className="small">
              Fixture ID: {match.id}
            </p>
          </>
        )}

        <a href={`/match-day?${squadQuery}`}>
          ← Back to Match Day Centre
        </a>

        {errorMessage ? (
          <p>{errorMessage}</p>
        ) : players.length === 0 ? (
          <p>No players found in this squad.</p>
        ) : (
          <TeamSelector
            key={match.id}
            players={players}
            matchId={match.id}
            clubId={clubId}
            teamId={teamId}
            canEdit={canEdit}
            savedTeamSize={match.starting_team_size ?? 15}
            savedSquad={
              Array.isArray(match.Matchday_squad)
                ? match.Matchday_squad
                : []
            }
            savedCaptain={match.Captain || ""}
            savedViceCaptain={match.Vice_captain || ""}
            savedForwardsCaptain={
              match.Forwards_captain || ""
            }
          />
        )}
      </section>

      <FooterNav
        clubId={clubId}
        teamId={teamId}
      />
    </main>
  );
}