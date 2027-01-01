"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Header, FooterNav } from "@/app/components";
import { supabase } from "@/lib/supabase";

const positions = [
  "Loosehead Prop",
  "Hooker",
  "Tighthead Prop",
  "Second Row",
  "Blindside Flanker",
  "Openside Flanker",
  "Number 8",
  "Scrum Half",
  "Fly Half",
  "Left Wing",
  "Inside Centre",
  "Outside Centre",
  "Right Wing",
  "Full Back",
  "Utility Forward",
  "Utility Back",
];

const ratings = [
  "Speed",
  "Handling",
  "Passing",
  "Tackling",
  "Game_IQ",
  "Fitness",
  "Leadership",
  "Defence",
  "Kicking",
  "Potential",
];

const inputStyle = {
  width: "100%",
  boxSizing: "border-box",
  padding: "13px 14px",
  borderRadius: "10px",
  border: "1px solid rgba(255,255,255,0.16)",
  background: "#0f172a",
  color: "#ffffff",
  fontSize: "15px",
};

const labelStyle = {
  display: "block",
  marginBottom: "7px",
  color: "#f5b51b",
  fontWeight: "900",
};

const panelStyle = {
  marginTop: "20px",
  padding: "22px",
  borderRadius: "18px",
  background: "linear-gradient(135deg,#1f2937,#111827)",
  border: "1px solid rgba(255,255,255,0.1)",
};

const gridStyle = {
  display: "grid",
  gridTemplateColumns:
    "repeat(auto-fit,minmax(230px,1fr))",
  gap: "16px",
};

export default function EditPlayerPage() {
  const { pt } = useParams();
  const router = useRouter();

  const [form, setForm] = useState(null);
  const [original, setOriginal] = useState(null);
  const [clubs, setClubs] = useState([]);
  const [teams, setTeams] = useState([]);
  const [clubId, setClubId] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    async function loadPlayer() {
      setLoading(true);
      setErrorMessage("");

      try {
        const {
  data: { user },
  error: authError,
} = await supabase.auth.getUser();

if (authError || !user) {
  throw new Error("Authentication required.");
}

const { data: profile, error: profileError } =
  await supabase
    .from("user_profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

if (profileError || !profile?.is_active) {
  throw new Error("Access denied.");
}

setIsSuperAdmin(profile.role === "super_admin");
        const { data, error } = await supabase
          .from("Players")
          .select("*")
          .eq("Pt_number", pt)
          .single();

        if (error) throw error;

        const { data: clubData, error: clubError } =
          await supabase
            .from("clubs")
            .select("*")
            .order("Name");

        if (clubError) throw clubError;

        const { data: teamData, error: teamError } =
          await supabase
            .from("teams")
            .select("*")
            .order("team_name");

        if (teamError) throw teamError;

        const currentTeam = teamData.find(
          (team) =>
            String(team.id) === String(data.team_id)
        );

        setClubs(clubData || []);
        setTeams(teamData || []);
        setClubId(String(currentTeam?.club_id ?? ""));
        setOriginal(data);
        setForm({ ...data });
      } catch (error) {
        setErrorMessage(
          error.message || "Player could not be loaded."
        );
      } finally {
        setLoading(false);
      }
    }

    if (pt) loadPlayer();
  }, [pt]);

  function updateField(event) {
    const { name, value, type, checked } = event.target;

    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  function changeClub(event) {
    setClubId(event.target.value);

    setForm((current) => ({
      ...current,
      team_id: "",
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setErrorMessage("");

    if (!form.First_name?.trim()) {
      setErrorMessage("Please enter a first name.");
      return;
    }

    if (!form.Primary_position) {
      setErrorMessage("Please select a primary position.");
      return;
    }

    const selectedTeam = teams.find(
      (team) =>
        String(team.id) === String(form.team_id) &&
        String(team.club_id) === String(clubId)
    );

    if (!selectedTeam) {
      setErrorMessage("Please select a valid club and team.");
      return;
    }

    setSaving(true);

    try {
      const updates = {
        First_name: form.First_name.trim(),
        Last_name: form.Last_name?.trim() || "",
        Primary_position: form.Primary_position,
        Secondary_position:
          form.Secondary_position || null,
        Joined_date: form.Joined_date || null,
        Caps: Number(form.Caps) || 0,
        Strengths: form.Strengths || null,
        Development: form.Development || null,
        Coach_notes: form.Coach_notes || null,
        Captain: Boolean(form.Captain),
        team_id: selectedTeam.id,
      };
if (!isSuperAdmin) {
  delete updates.Caps;
  delete updates.team_id;
}
      for (const field of ratings) {
        const value = Number(form[field] ?? 0);

        if (
          !Number.isInteger(value) ||
          value < 0 ||
          value > 100
        ) {
          throw new Error(
            `${field} must be between 0 and 100.`
          );
        }

        if (form[field] !== original[field]) {
          updates[field] = value;
        }
      }

      // Only save fields that have changed.
      for (const key of Object.keys(updates)) {
        if (updates[key] === original[key]) {
          delete updates[key];
        }
      }

  if (Object.keys(updates).length > 0) {
  const response = await fetch(
    `/api/players/${encodeURIComponent(pt)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(updates),
    }
  );

  const result = await response.json();

  if (!response.ok) {
    throw new Error(
      result.error || "Player could not be updated."
    );
  }
}

      router.push(`/players/${encodeURIComponent(pt)}`);
      router.refresh();
    } catch (error) {
      console.error("Player update error:", error);
      setErrorMessage(
        error.message || "Player could not be updated."
      );
    } finally {
      setSaving(false);
    }
  }

  function positionOptions(current) {
    return [...new Set([
      ...positions,
      ...(current ? [current] : []),
    ])];
  }

  if (loading || !form) {
    return (
      <main className="app">
        <Header active="Players" />

        <section style={panelStyle}>
          <h2 style={{ color: "#f5b51b" }}>
            {loading ? "Loading player..." : "Player unavailable"}
          </h2>

          {errorMessage && <p>{errorMessage}</p>}

          <a
            href={`/players/${encodeURIComponent(pt)}`}
            style={{ color: "#f5b51b" }}
          >
            Back to Player
          </a>
        </section>

        <FooterNav />
      </main>
    );
  }

  return (
    <main className="app">
      <Header active="Players" />

      <a
        href={`/players/${encodeURIComponent(pt)}`}
        style={{
          display: "inline-block",
          marginTop: "18px",
          color: "#f5b51b",
          fontWeight: "900",
          textDecoration: "none",
        }}
      >
        ← Back to Player
      </a>

      <section
        style={{
          ...panelStyle,
          background:
            "linear-gradient(135deg,#111827,#173562)",
          borderBottom: "4px solid #f5b51b",
        }}
      >
        <p style={{ color: "#f5b51b", fontWeight: "900" }}>
          BOAR PACK TRACK
        </p>

        <h1 style={{ color: "#ffffff" }}>
          Edit Player
        </h1>

        <h2 style={{ color: "#f5b51b" }}>
          {form.Pt_number}
        </h2>

        <p style={{ color: "#ffffff" }}>
          {form.First_name} {form.Last_name}
        </p>
      </section>

      <form onSubmit={handleSubmit}>
        <fieldset
          disabled={saving}
          style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}
        >
          <section style={panelStyle}>
            <h2 style={{ color: "#f5b51b" }}>
              Player Information
            </h2>

            <div style={gridStyle}>
              <label style={labelStyle}>
                Club
                <select
                  value={clubId}
                  onChange={changeClub}
                  disabled={!isSuperAdmin}
                  style={inputStyle}
                  required
                >
                  <option value="">Select club</option>

                  {clubs.map((club) => (
                    <option key={club.id} value={club.id}>
                      {club.Name}
                    </option>
                  ))}
                </select>
              </label>

              <label style={labelStyle}>
                Squad
                <select
                  name="team_id"
                  disabled={!isSuperAdmin}
                  value={form.team_id ?? ""}
                  onChange={updateField}
                  style={inputStyle}
                  required
                >
                  <option value="">Select squad</option>

                  {teams
                    .filter(
                      (team) =>
                        String(team.club_id) === String(clubId)
                    )
                    .map((team) => (
                      <option key={team.id} value={team.id}>
                        {team.team_name}
                      </option>
                    ))}
                </select>
              </label>

              {[
                ["First_name", "First Name", "text"],
                ["Last_name", "Last Name", "text"],
                ["Joined_date", "Join Date", "date"],
                ["Caps", "Career Caps", "number"],
              ].map(([field, label, type]) => (
                <label key={field} style={labelStyle}>
                  {label}

                  <input
                    name={field}
                    disabled={field === "Caps" && !isSuperAdmin}
                    type={type}
                    value={form[field] ?? ""}
                    onChange={updateField}
                    style={inputStyle}
                    min={type === "number" ? 0 : undefined}
                    required={field === "First_name"}
                  />
                </label>
              ))}

              {[
                ["Primary_position", "Primary Position"],
                ["Secondary_position", "Secondary Position"],
              ].map(([field, label]) => (
                <label key={field} style={labelStyle}>
                  {label}

                  <select
                    name={field}
                    value={form[field] ?? ""}
                    onChange={updateField}
                    style={inputStyle}
                    required={field === "Primary_position"}
                  >
                    <option value="">Select position</option>

                    {positionOptions(form[field]).map(
                      (position) => (
                        <option key={position} value={position}>
                          {position}
                        </option>
                      )
                    )}
                  </select>
                </label>
              ))}
            </div>

            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                marginTop: "20px",
                color: "#ffffff",
                fontWeight: "800",
              }}
            >
              <input
                type="checkbox"
                name="Captain"
                checked={Boolean(form.Captain)}
                onChange={updateField}
                style={{ width: "20px", height: "20px" }}
              />

              👑 This player is a captain
            </label>
          </section>

          <section style={panelStyle}>
            <h2 style={{ color: "#f5b51b" }}>
              Development Information
            </h2>

            {[
              ["Strengths", "Strengths"],
              ["Development", "Development Areas"],
              ["Coach_notes", "Coach Notes"],
            ].map(([field, label]) => (
              <label
                key={field}
                style={{
                  ...labelStyle,
                  marginBottom: "18px",
                }}
              >
                {label}

                <textarea
                  name={field}
                  value={form[field] ?? ""}
                  onChange={updateField}
                  rows={4}
                  style={{
                    ...inputStyle,
                    resize: "vertical",
                  }}
                />
              </label>
            ))}
          </section>

          <section style={panelStyle}>
            <h2 style={{ color: "#f5b51b" }}>
              Player Ratings
            </h2>

            <p style={{ color: "#cbd5e1" }}>
              Update player ratings from 0 to 100.
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns:
                  "repeat(auto-fit,minmax(150px,1fr))",
                gap: "14px",
              }}
            >
              {ratings.map((field) => (
                <label key={field} style={labelStyle}>
                  {field.replaceAll("_", " ")}

                  <input
                    name={field}
                    type="number"
                    min="0"
                    max="100"
                    step="1"
                    value={form[field] ?? ""}
                    onChange={updateField}
                    style={inputStyle}
                  />
                </label>
              ))}
            </div>
          </section>
        </fieldset>

        {errorMessage && (
          <section
            style={{
              ...panelStyle,
              color: "#fecaca",
              border: "1px solid #ef4444",
            }}
          >
            {errorMessage}
          </section>
        )}

        <section
          style={{
            ...panelStyle,
            display: "flex",
            justifyContent: "flex-end",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "100px",
          }}
        >
          <a
            href={`/players/${encodeURIComponent(pt)}`}
            style={{
              padding: "13px 20px",
              color: "#ffffff",
              border: "1px solid #64748b",
              borderRadius: "10px",
              textDecoration: "none",
            }}
          >
            Cancel
          </a>

          <button
            type="submit"
            disabled={saving}
            style={{
              padding: "13px 22px",
              border: 0,
              borderRadius: "10px",
              background: saving ? "#64748b" : "#f5b51b",
              color: "#163d75",
              fontWeight: "900",
              fontSize: "15px",
              cursor: saving ? "not-allowed" : "pointer",
            }}
          >
            {saving ? "Saving Changes..." : "Save Changes"}
          </button>
        </section>
      </form>

      <FooterNav />
    </main>
  );
}