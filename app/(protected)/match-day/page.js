import { Header, FooterNav } from "@/app/components";
import { createSupabaseServer } from "@/lib/supabaseServer";
import { redirect } from "next/navigation";
import CreateFixtureForm from "./CreateFixtureForm";

export const dynamic = "force-dynamic";

export default async function MatchDayPage({ searchParams }) {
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
  const requestedMatchId = params?.match_id;

  let team = null;
let canCreateFixture = false;
  let fixtures = [];
  let match = null;
  let errorMessage = "";

  if (clubId && teamId) {
    const { data: teamData, error: teamError } = await supabase
      .from("teams")
      .select("id, club_id, team_name")
      .eq("id", teamId)
      .eq("club_id", clubId)
      .maybeSingle();

    if (teamError || !teamData) {
      errorMessage = "Unable to access the selected squad.";
    } else {
      team = teamData;

const { data: permission, error: permissionError } =
  await supabase.rpc("can_manage_matchday", {
    p_club_id: clubId,
    p_team_id: teamId
  });

canCreateFixture =
  !permissionError && permission === true;

      const { data, error } = await supabase
        .from("Matches")
        .select(`
          id,
          Opponent,
          Venue,
          Match_date,
          status,
          Matchday_squad,
          Captain,
          Vice_captain,
          Forwards_captain,
          starting_team_size,
          Salem_score,
          Opponent_score,
          Salem_live_score,
          Opposition_live_score,
kickoff_time,
home_away,
Competition,
opposition_badge_path
        `)
        .eq("club_id", clubId)
        .eq("team_id", teamId)
        .in("status", ["scheduled", "live", "completed"])
        .order("Match_date", {
          ascending: true,
          nullsFirst: false
        })
        .order("id", { ascending: true });

      if (error) {
        console.error("Fixture loading error:", error);
        errorMessage = "Unable to load squad fixtures.";
      } else {
        fixtures = data || [];

        if (requestedMatchId) {
          match = fixtures.find(
            fixture =>
              String(fixture.id) === String(requestedMatchId)
          );

          if (!match) {
            errorMessage = "The selected fixture is unavailable.";
          }
        } else {
          match =
            fixtures.find(fixture => fixture.status === "live") ||
            fixtures.find(fixture => fixture.status === "scheduled") ||
            [...fixtures].reverse().find(
              fixture => fixture.status === "completed"
            ) ||
            null;
        }
      }
    }
  } else {
    errorMessage = "Please select a squad from your dashboard.";
  }

  function fixtureQuery(matchId) {
    return `?${new URLSearchParams({
      club_id: String(clubId),
      team_id: String(teamId),
      match_id: String(matchId)
    }).toString()}`;
  }

 const squadQuery = match ? fixtureQuery(match.id) : "";

let club = null;
let oppositionBadgeUrl = null;

if (team) {
  const { data } = await supabase
    .from("clubs")
    .select("Name, logo_url")
    .eq("id", team.club_id)
    .maybeSingle();

  club = data;
}

if (match?.opposition_badge_path) {
  const { data } = await supabase.storage
    .from("fixture-badges")
    .createSignedUrl(match.opposition_badge_path, 3600);

  oppositionBadgeUrl = data?.signedUrl || null;
}

  const selectedCount = Array.isArray(match?.Matchday_squad)
    ? match.Matchday_squad.length
    : 0;

  const startingSize = match?.starting_team_size ?? 15;

  const captainSaved = match?.Captain ? "Saved" : "None";
  const viceSaved = match?.Vice_captain ? "Saved" : "None";
  const forwardsSaved = match?.Forwards_captain ? "Saved" : "None";

  return (
    <main className="app">

      <Header
        active="Match Day"
        clubId={clubId}
        teamId={teamId}
      />

      <section className="grid">

        <div className="panel wide">
          <h2>🏉 Match Day Centre</h2>

          {team && <h3>{team.team_name}</h3>}

          {errorMessage ? (
            <p>{errorMessage}</p>
          ) : !match ? (
            <p>No fixtures found.</p>
          ) : (
            <>
              <div style={{
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)",
  alignItems: "center",
  gap: "16px",
  textAlign: "center",
  padding: "20px 0"
}}>
  <div>
    {club?.logo_url ? (
      <img
        src={club.logo_url}
        alt=""
        style={{
          width: "80px",
          height: "80px",
          maxWidth: "100%",
          objectFit: "contain"
        }}
      />
    ) : (
      <span style={{ fontSize: "48px" }}>🏉</span>
    )}

    <h3>{club?.Name || "Our Club"}</h3>
  </div>

  <strong style={{
    color: "#facc15",
    fontSize: "24px"
  }}>
    VS
  </strong>

  <div>
    {oppositionBadgeUrl ? (
      <img
        src={oppositionBadgeUrl}
        alt=""
        style={{
          width: "80px",
          height: "80px",
          maxWidth: "100%",
          objectFit: "contain"
        }}
      />
    ) : (
      <span style={{ fontSize: "48px" }}>🛡️</span>
    )}

    <h3>{match.Opponent}</h3>
  </div>
</div>

              <p className="small">
                {[
  match.home_away
    ? match.home_away.toUpperCase()
    : null,
  match.Venue,
  match.Match_date?.split("-").reverse().join("/"),
  match.kickoff_time?.slice(0, 5),
  match.Competition
].filter(Boolean).join(" • ")}
              </p>

              <p style={{
                color: match.status === "live"
                  ? "#4ade80"
                  : "#facc15",
                fontWeight: "bold"
              }}>
                {match.status.toUpperCase()}
              </p>

              <div className="stats">

                <div className="stat">
                  <b>{selectedCount}/30</b>
                  Selected
                </div>

                <div className="stat">
                  <b>{startingSize}</b>
                  Starting Team Size
                </div>

                <div className="stat">
                  <b>{Math.max(selectedCount - startingSize, 0)}</b>
                  Replacements
                </div>

              </div>

              <div className="stats">

                <div className="stat">
                  <b>{captainSaved}</b>
                  Captain
                </div>

                <div className="stat">
                  <b>{viceSaved}</b>
                  Vice
                </div>

                <div className="stat">
                  <b>{forwardsSaved}</b>
                  Forwards
                </div>

              </div>
            </>
          )}
        </div>

       {team && canCreateFixture && (
  <CreateFixtureForm
    clubId={clubId}
    teamId={teamId}
    defaultOpen={!match}
  />
)}

{match && !errorMessage && (
          <>
            {match.status === "scheduled" && (
              <a
                className="panel wide"
                href={`/team_selection${squadQuery}`}
              >
                <h3>📋 Team Selection</h3>

                <p>
                  Select your starting team, replacements
                  and leadership team.
                </p>
              </a>
            )}

            <a
              className="panel wide"
              href={`/match-day/live${squadQuery}`}
            >
              <h3>
                {match.status === "completed"
                  ? "📊 View Completed Match"
                  : "🏉 Live Matchday"}
              </h3>

              <p>
                {match.status === "completed"
                  ? "View the saved match information and timeline."
                  : "Open the matchday scoreboard, events and match controls."}
              </p>

              {match.status === "live" && (
                <h3>
                  {match.Salem_live_score ?? 0}
                  {" – "}
                  {match.Opposition_live_score ?? 0}
                </h3>
              )}
            </a>

            <div className="panel wide">
              <h3>📊 Match Report</h3>

              {match.status === "completed" ? (
                <>
                  <h3>
                    {match.Salem_score ?? "—"}
                    {" – "}
                    {match.Opponent_score ?? "—"}
                  </h3>

                  <a href={`/match-day/live${squadQuery}`}>
                    View completed match
                  </a>
                </>
              ) : (
                <p>
                  Match results will be available after
                  the match has been completed.
                </p>
              )}
            </div>
          </>
        )}

        {fixtures.length > 0 && (
          <div className="panel wide">
            <h3>📅 Squad Fixtures</h3>

            {fixtures.map(fixture => {
              const isCurrent = fixture.id === match?.id;

              return (
                <a
                  key={fixture.id}
                  href={`/match-day${fixtureQuery(fixture.id)}`}
                  aria-current={isCurrent ? "page" : undefined}
                  className="panel"
                  style={{
                    display: "block",
                    marginBottom: "12px",
                    textDecoration: "none",
                    color: "inherit",
                    border: isCurrent
                      ? "2px solid #facc15"
                      : undefined
                  }}
                >
                  <strong>{fixture.Opponent}</strong>

                  <p>
                  {fixture.Match_date?.split("-").reverse().join("/") || "Date not set"} • {fixture.Venue}
                  </p>

                  <p style={{
                    color: fixture.status === "live"
                      ? "#4ade80"
                      : "#facc15"
                  }}>
                    {fixture.status.toUpperCase()}
                    {isCurrent ? " • Selected fixture" : ""}
                  </p>
                </a>
              );
            })}
          </div>
        )}
{clubId && (
  <a
    className="panel wide"
    href={`/match-day/welfare?${new URLSearchParams({
      club_id: String(clubId),
      ...(teamId ? { team_id: String(teamId) } : {})
    }).toString()}`}
  >
    <h3>🛡️ Club Welfare Archive</h3>
    <p>
      Access historical injury reports and
      confidential club welfare records.
    </p>
  </a>
)}
      </section>

      <FooterNav
        clubId={clubId}
        teamId={teamId}
      />

    </main>
  );
}