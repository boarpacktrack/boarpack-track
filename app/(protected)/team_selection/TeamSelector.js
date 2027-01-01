"use client";

import RugbyPitch from "@/app/components/RugbyPitch";
import { useState, useRef } from "react";
import { supabase } from "@/lib/supabase";

const MAX_SQUAD_SIZE = 30;
const TEAM_SIZES = [7, 9, 10, 12, 13, 15];

const POSITIONS = [
  "Loosehead Prop",
  "Hooker",
  "Tighthead Prop",
  "Lock",
  "Lock",
  "Blindside Flanker",
  "Openside Flanker",
  "Number 8",
  "Scrum Half",
  "Fly Half",
  "Left Wing",
  "Inside Centre",
  "Outside Centre",
  "Right Wing",
  "Full Back"
];

const statStyle = {
  background: "#163d75",
  padding: "12px 8px",
  borderRadius: "12px",
  textAlign: "center"
};

const goldButton = {
  display: "inline-block",
  margin: "10px 0",
  padding: "12px 24px",
  background: "linear-gradient(135deg, #d4a017, #f0c23a)",
  color: "#111827",
  border: "none",
  borderRadius: "10px",
  fontWeight: "bold",
  fontSize: "16px",
  cursor: "pointer",
  textDecoration: "none"
};

export default function TeamSelector({
  players,
  matchId,
  clubId,
  teamId,
  canEdit = false,
  savedTeamSize = 15,
  savedSquad = [],
  savedCaptain = "",
  savedViceCaptain = "",
  savedForwardsCaptain = ""
}) {
  const initialSize = TEAM_SIZES.includes(Number(savedTeamSize))
    ? Number(savedTeamSize)
    : 15;

  const validSavedSquad = [...new Set(savedSquad)]
    .filter(id => players.some(player => player.id === id));

  const [teamSize, setTeamSize] = useState(initialSize);
  const [selected, setSelected] = useState(validSavedSquad);

  const [captain, setCaptain] = useState(
    validSavedSquad.includes(savedCaptain) ? savedCaptain : ""
  );

  const [viceCaptain, setViceCaptain] = useState(
    validSavedSquad.includes(savedViceCaptain) ? savedViceCaptain : ""
  );

  const [forwardsCaptain, setForwardsCaptain] = useState(
    validSavedSquad.includes(savedForwardsCaptain)
      ? savedForwardsCaptain
      : ""
  );

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const savingRef = useRef(false);

  const [lastSaved, setLastSaved] = useState(
    JSON.stringify({
      teamSize: initialSize,
      selected: savedSquad,
      captain: savedCaptain,
      viceCaptain: savedViceCaptain,
      forwardsCaptain: savedForwardsCaptain
    })
  );

  const currentSelection = JSON.stringify({
    teamSize,
    selected,
    captain,
    viceCaptain,
    forwardsCaptain
  });

  const hasUnsavedChanges = currentSelection !== lastSaved;

  const selectedPlayers = selected
    .map(id => players.find(player => player.id === id))
    .filter(Boolean);

  const startingPlayers = selected.slice(0, teamSize);
  const bench = selected.slice(teamSize);

  const lineupReady = startingPlayers.length === teamSize;
  const disabled = !canEdit || saving;

  const liveUrl = `/match-day/live?${new URLSearchParams({
    match_id: String(matchId),
    club_id: String(clubId),
    team_id: String(teamId)
  }).toString()}`;

  function togglePlayer(id) {
    if (disabled) return;

    setMessage("");

    if (selected.includes(id)) {
      setSelected(current =>
        current.filter(playerId => playerId !== id)
      );

      if (captain === id) setCaptain("");
      if (viceCaptain === id) setViceCaptain("");
      if (forwardsCaptain === id) setForwardsCaptain("");

      return;
    }

    if (selected.length >= MAX_SQUAD_SIZE) {
      alert("Maximum squad size is 30 players.");
      return;
    }

    setSelected(current => [...current, id]);
  }

  function changeStartingPlayer(index, playerId) {
    if (disabled || !playerId) return;

    setSelected(current => {
      const next = [...current];
      const existingIndex = next.indexOf(playerId);

      if (
        existingIndex === -1 ||
        index >= next.length ||
        existingIndex === index
      ) {
        return current;
      }

      const oldPlayer = next[index];

      next[index] = playerId;
      next[existingIndex] = oldPlayer;

      return next;
    });

    setMessage("");
  }

  async function saveSquad() {
    if (!canEdit || savingRef.current || !matchId) return;

    if (selected.length > MAX_SQUAD_SIZE) {
      alert("Maximum squad size is 30 players.");
      return;
    }

    savingRef.current = true;
    setSaving(true);
    setMessage("");
    setIsError(false);

    try {
      const { error } = await supabase.rpc(
        "save_matchday_setup_and_squad",
        {
          p_match_id: Number(matchId),
          p_starting_team_size: teamSize,
          p_selected: selected,
          p_captain: captain || null,
          p_vice_captain: viceCaptain || null,
          p_forwards_captain: forwardsCaptain || null
        }
      );

      if (error) {
        throw error;
      }

      setLastSaved(currentSelection);
      setMessage("✅ Matchday squad saved successfully.");

    } catch (error) {
      setIsError(true);
      setMessage(
        `Unable to save squad: ${error.message || "Unknown error"}`
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  function playerName(player) {
    return `${player.First_name || ""} ${player.Last_name || ""}`.trim();
  }

  return (
    <div style={{ marginTop: "20px" }}>

      {!canEdit && (
        <p style={{ color: "#facc15" }}>
          Read-only access. You cannot change this squad.
        </p>
      )}

      <div className="panel">
        <h3>🏉 Match Setup</h3>

        <label htmlFor="starting-size">
          <strong>Starting team size</strong>
        </label>

        <select
          id="starting-size"
          value={teamSize}
          disabled={disabled}
          onChange={e => {
            setTeamSize(Number(e.target.value));
            setMessage("");
          }}
        >
          {TEAM_SIZES.map(size => (
            <option key={size} value={size}>
              {size} players
            </option>
          ))}
        </select>

        <p className="small">
          Maximum matchday squad: 30 players.
        </p>
      </div>

      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        gap: "12px",
        margin: "20px 0"
      }}>

        <div style={statStyle}>
          <div style={{ fontSize: "24px", fontWeight: "bold" }}>
            {selected.length}/30
          </div>
          <div>Selected</div>
        </div>

        <div style={statStyle}>
          <div style={{ fontSize: "24px", fontWeight: "bold" }}>
            {startingPlayers.length}/{teamSize}
          </div>
          <div>Starting Team</div>
        </div>

        <div style={statStyle}>
          <div style={{ fontSize: "24px", fontWeight: "bold" }}>
            {bench.length}
          </div>
          <div>Replacements</div>
        </div>

      </div>

      <p style={{
        color: lineupReady ? "#4ade80" : "#facc15"
      }}>
        {lineupReady
          ? "✅ Starting lineup complete"
          : `Select ${teamSize - startingPlayers.length} more players to complete the starting lineup.`}
      </p>

      {teamSize === 15 && (
        <RugbyPitch
          players={players}
          selected={startingPlayers}
        />
      )}

      <div className="panel">
        <h3>🏉 Leadership Team</h3>

        {[
          {
            id: "captain",
            label: "👑 Captain",
            value: captain,
            setter: setCaptain
          },
          {
            id: "vice-captain",
            label: "⭐ Vice Captain",
            value: viceCaptain,
            setter: setViceCaptain
          },
          {
            id: "forwards-captain",
            label: "🛡️ Forwards Captain",
            value: forwardsCaptain,
            setter: setForwardsCaptain
          }
        ].map(role => (
          <div key={role.id} style={{ marginBottom: "14px" }}>

            <label htmlFor={role.id}>
              <strong>{role.label}</strong>
            </label>

            <select
              id={role.id}
              disabled={disabled}
              value={role.value}
              onChange={e => {
                role.setter(e.target.value);
                setMessage("");
              }}
            >
              <option value="">Not Selected</option>

              {selectedPlayers.map(player => (
                <option key={player.id} value={player.id}>
                  {playerName(player)}
                </option>
              ))}
            </select>

          </div>
        ))}
      </div>

      <div className="panel">
        <h3>
          {teamSize === 15 ? "Starting XV" : `Starting ${teamSize}`}
        </h3>

        <p className="small">
          Select players below, then use these dropdowns
          to swap their starting positions.
        </p>

        {Array.from({ length: teamSize }, (_, index) => (
          <div
            key={index}
            style={{ marginBottom: "12px" }}
          >

            <label htmlFor={`position-${index}`}>
              <strong>
                {index + 1}.{" "}
                {teamSize === 15
                  ? POSITIONS[index]
                  : "Starting Player"}
              </strong>
            </label>

            <select
              id={`position-${index}`}
              value={startingPlayers[index] || ""}
              disabled={disabled || !startingPlayers[index]}
              onChange={e =>
                changeStartingPlayer(index, e.target.value)
              }
            >
              <option value="" disabled>
                Not Selected
              </option>

              {selectedPlayers.map(player => (
                <option key={player.id} value={player.id}>
                  {playerName(player)}
                </option>
              ))}

            </select>

          </div>
        ))}
      </div>

      <div className="panel">
        <h3>Replacements ({bench.length})</h3>

        {bench.length === 0 && (
          <p>No replacements selected.</p>
        )}

        {bench.map((id, index) => {
          const player = players.find(p => p.id === id);

          return (
            <p key={id}>
              {teamSize + index + 1}.{" "}
              {player ? playerName(player) : "Unknown player"}
            </p>
          );
        })}
      </div>

      <div className="panel">
        <h3>Available Squad Players</h3>

        <p className="small">
          Tap a player to select or deselect them.
          Removing a starter promotes the next available replacement.
        </p>

        {players.map(player => {
          const isSelected = selected.includes(player.id);

          return (
            <button
              key={player.id}
              type="button"
              className="panel"
              disabled={disabled}
              aria-pressed={isSelected}
              onClick={() => togglePlayer(player.id)}
              style={{
                display: "block",
                width: "100%",
                textAlign: "left",
                color: "inherit",
                marginBottom: "10px",
                cursor: disabled ? "default" : "pointer",
                border: isSelected
                  ? "2px solid #facc15"
                  : "1px solid #375780"
              }}
            >
              <strong>{playerName(player)}</strong>

              <p>{player.Primary_position || "Position not set"}</p>

              {isSelected && (
                <span style={{ color: "#4ade80" }}>
                  ✅ Selected
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="panel">
        <h3>Save Matchday Squad</h3>

        {hasUnsavedChanges && (
          <p style={{ color: "#facc15" }}>
            You have unsaved squad changes.
          </p>
        )}

        <button
          type="button"
          onClick={saveSquad}
          disabled={disabled}
          style={{
            ...goldButton,
            opacity: disabled ? 0.5 : 1
          }}
        >
          {saving ? "Saving..." : "💾 Save Matchday Squad"}
        </button>

        {message && (
          <p
            role="status"
            style={{
              color: isError ? "#f87171" : "#4ade80"
            }}
          >
            {message}
          </p>
        )}

        {!hasUnsavedChanges && !saving && (
          <div>
            <a href={liveUrl} style={goldButton}>
              🏉 Open Live Matchday
            </a>
          </div>
        )}
      </div>

    </div>
  );
}