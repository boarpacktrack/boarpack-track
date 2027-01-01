"use client";

import { useActionState, useState } from "react";
import { createFixture } from "./actions";

const fieldStyle = {
  width: "100%",
  padding: "12px",
  borderRadius: "8px",
  border: "1px solid rgba(255,255,255,0.25)",
  background: "#102b4d",
  color: "#fff",
  boxSizing: "border-box",
  fontSize: "16px",
  colorScheme: "dark"
};

const labelStyle = {
  display: "grid",
  gap: "8px",
  color: "#facc15",
  fontWeight: "bold"
};

export default function CreateFixtureForm({
  clubId,
  teamId,
  defaultOpen = false
}) {
  const [state, formAction, pending] = useActionState(
    createFixture,
    { error: "" }
  );

  const [open, setOpen] = useState(defaultOpen);

  const [values, setValues] = useState({
    opponent: "",
    match_date: "",
    kickoff_time: "",
    home_away: "home",
    venue: "",
    competition: ""
  });

  function updateField(event) {
    setValues(previous => ({
      ...previous,
      [event.target.name]: event.target.value
    }));
  }

  return (
    <div className="panel wide">
      <button
        type="button"
        className="button gold"
        onClick={() => setOpen(previous => !previous)}
        aria-expanded={open}
        disabled={pending}
      >
        {open ? "− Close Fixture Form" : "+ Create Fixture"}
      </button>

      {open && (
        <form
          action={formAction}
          style={{ marginTop: "20px" }}
        >
          <h3>🏉 Create New Fixture</h3>

          <input type="hidden" name="club_id" value={clubId} />
          <input type="hidden" name="team_id" value={teamId} />

          <fieldset
            disabled={pending}
            style={{ border: 0, padding: 0, margin: 0 }}
          >
            <div style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit, minmax(min(220px, 100%), 1fr))",
              gap: "16px"
            }}>

              <label style={labelStyle}>
                Opposition *
                <input
                  style={fieldStyle}
                  name="opponent"
                  placeholder="Opposition club"
                  value={values.opponent}
                  onChange={updateField}
                  maxLength={120}
                  required
                />
              </label>

              <label style={labelStyle}>
                Match Date *
                <input
                  style={fieldStyle}
                  type="date"
                  name="match_date"
                  value={values.match_date}
                  onChange={updateField}
                  required
                />
              </label>

              <label style={labelStyle}>
                Kick-off Time
                <input
                  style={fieldStyle}
                  type="time"
                  name="kickoff_time"
                  value={values.kickoff_time}
                  onChange={updateField}
                />
              </label>

              <label style={labelStyle}>
                Home / Away *
                <select
                  style={fieldStyle}
                  name="home_away"
                  value={values.home_away}
                  onChange={updateField}
                  required
                >
                  <option value="home">Home</option>
                  <option value="away">Away</option>
                  <option value="neutral">Neutral Venue</option>
                </select>
              </label>

              <label style={labelStyle}>
                Venue *
                <input
                  style={fieldStyle}
                  name="venue"
                  placeholder="Match venue"
                  value={values.venue}
                  onChange={updateField}
                  maxLength={200}
                  required
                />
              </label>

              <label style={labelStyle}>
                Competition
                <input
                  style={fieldStyle}
                  name="competition"
                  placeholder="Friendly, Cup, League..."
                  value={values.competition}
                  onChange={updateField}
                  maxLength={100}
                />
              </label>

              <label style={labelStyle}>
                Opposition Club Badge
                <input
                  style={fieldStyle}
                  type="file"
                  name="opposition_badge"
                  accept="image/png,image/jpeg,image/webp"
                />
                <span className="small" style={{ color: "#fff" }}>
                  Optional · PNG, JPEG or WebP · Maximum 750 KB
                </span>
              </label>
            </div>

            <div style={{ marginTop: "20px" }}>
              <button
                type="submit"
                className="button gold"
                disabled={pending}
              >
                {pending ? "Creating Fixture..." : "Create Fixture"}
              </button>
            </div>

          </fieldset>

          {state?.error && (
            <p role="alert" style={{ color: "#fca5a5" }}>
              {state.error}
            </p>
          )}

        </form>
      )}
    </div>
  );
}