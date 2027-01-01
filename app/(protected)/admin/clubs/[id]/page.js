"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function ClubDashboard() {
  const { id } = useParams();
  const router = useRouter();

  const [club, setClub] = useState(null);
  const [teams, setTeams] = useState([]);
  const [players, setPlayers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadClub() {
      setLoading(true);
      setError("");

      try {
        const clubResult = await supabase
          .from("clubs")
          .select("*")
          .eq("id", id)
          .single();

        if (clubResult.error) throw clubResult.error;

        const teamsResult = await supabase
          .from("teams")
          .select("*")
          .eq("club_id", id)
          .order("team_name");

        if (teamsResult.error) throw teamsResult.error;

        const clubTeams = teamsResult.data || [];
        const teamIds = clubTeams.map((team) => team.id);

        let clubPlayers = [];

        if (teamIds.length > 0) {
          const playersResult = await supabase
            .from("Players")
            .select("team_id")
            .in("team_id", teamIds);

          if (playersResult.error) throw playersResult.error;

          clubPlayers = playersResult.data || [];
        }

        setClub(clubResult.data);
        setTeams(clubTeams);
        setPlayers(clubPlayers);
      } catch (err) {
        setError(err.message || "Could not load club.");
      } finally {
        setLoading(false);
      }
    }

    if (id) loadClub();
  }, [id]);

  const activeTeams = teams.filter(
    (team) => team.is_active
  );

  const archivedTeams = teams.filter(
    (team) => !team.is_active
  );

  return (
    <main style={styles.page}>
      <div style={styles.container}>

        <button
          style={styles.back}
          onClick={() => router.push("/admin/clubs")}
        >
          ← Back to Manage Clubs
        </button>

        {loading ? (
          <p>Loading club...</p>
        ) : error ? (
          <p style={{ color: "#ff9999" }}>{error}</p>
        ) : club ? (
          <>
            <section style={styles.hero}>
              <div style={styles.gold}>
                BOAR PACK TRACK
              </div>

              <h1 style={{ fontSize: 32, margin: "10px 0" }}>
                {club.Name}
              </h1>

              <p>Club Management Dashboard</p>
            </section>

            <section style={styles.grid}>
              {[
                ["Total Squads", teams.length],
                ["Active Squads", activeTeams.length],
                ["Archived Squads", archivedTeams.length],
                ["Total Players", players.length],
              ].map(([label, value]) => (
                <div key={label} style={styles.card}>
                  <div style={styles.number}>{value}</div>
                  <div>{label}</div>
                </div>
              ))}
            </section>

            <h2>Club Squads</h2>

            <section style={styles.grid}>
              {teams.map((team) => {
                const playerCount = players.filter(
                  (player) => player.team_id === team.id
                ).length;

                return (
                  <div key={team.id} style={styles.card}>
                    <h3 style={styles.gold}>
                      {team.team_name}
                    </h3>

                    <p>Age Group: {team.age_group || "Not set"}</p>
                    <p>Season: {team.season || "Not set"}</p>
                    <p>Players: {playerCount} / 30</p>

                    <p>
                      Status: {team.is_active ? "Active" : "Archived"}
                    </p>

                    <button
                      style={styles.button}
                      onClick={() =>
                        router.push(`/admin/teams/${team.id}`)
                      }
                    >
                      Open Squad →
                    </button>
                  </div>
                );
              })}
            </section>

            {teams.length === 0 && (
              <p>No squads found for this club.</p>
            )}
          </>
        ) : (
          <p>Club not found.</p>
        )}
      </div>
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "linear-gradient(135deg, #071a35, #124b85)",
    color: "#ffffff",
    padding: "24px 16px",
  },

  container: {
    maxWidth: 1200,
    margin: "0 auto",
  },

  hero: {
    background: "#12365d",
    border: "1px solid #315d88",
    borderRadius: 18,
    padding: 25,
    margin: "20px 0",
  },

  gold: {
    color: "#ffd438",
    fontWeight: 800,
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: 16,
    marginBottom: 30,
  },

  card: {
    background: "#153e69",
    border: "1px solid #315d88",
    borderRadius: 15,
    padding: 20,
  },

  number: {
    fontSize: 36,
    fontWeight: 800,
    color: "#ffd438",
  },

  button: {
    background: "#ffd438",
    color: "#071a35",
    border: "none",
    borderRadius: 8,
    padding: 12,
    width: "100%",
    fontWeight: 800,
    cursor: "pointer",
  },

  back: {
    background: "#153e69",
    color: "#ffffff",
    border: "1px solid #315d88",
    borderRadius: 8,
    padding: 12,
    cursor: "pointer",
  },
};