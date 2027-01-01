"use client"

import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"

export function MatchdayStyles() {
  return (
    <style>{`
      .matchday-screen > .grid {
        gap: 16px;
      }

      .matchday-screen > .grid .panel {
        min-width: 0;
      }

      .matchday-screen > .grid button {
        background: #163d75;
        color: white;
        border: 1px solid #47658c;
        border-radius: 10px;
        min-height: 48px;
        padding: 12px 16px;
        margin: 5px 5px 5px 0;
        font-size: 15px;
        font-weight: 700;
        cursor: pointer;
        touch-action: manipulation;
        white-space: normal;
        max-width: 100%;
      }

      .matchday-screen > .grid button:disabled {
        opacity: 0.4;
        cursor: not-allowed;
      }

      .matchday-screen > .grid select,
      .matchday-screen > .grid input,
      .matchday-screen > .grid textarea {
        min-height: 46px;
        max-width: 100%;
        font-size: 16px;
        box-sizing: border-box;
        margin-bottom: 8px;
      }

      .matchday-screen > .grid h3 {
        margin-top: 18px;
        margin-bottom: 12px;
      }

      @media (max-width: 700px) {
        .matchday-screen > .grid {
          grid-template-columns: minmax(0, 1fr) !important;
        }

        .matchday-screen > .grid .half,
        .matchday-screen > .grid .wide {
          grid-column: 1 / -1 !important;
        }

        .matchday-screen > .grid .half > button {
          width: calc(50% - 8px);
        }
      }
    `}</style>
  )
}

export function PrintReportFrame({ title, children, onClose }) {
  const closeButton = useRef(null)

  useEffect(() => {
    const previousElement = document.activeElement

    closeButton.current?.focus()

    function handleKey(event) {
      if (event.key === "Escape") onClose()
    }

    document.addEventListener("keydown", handleKey)

    return () => {
      document.removeEventListener("keydown", handleKey)
      previousElement?.focus()
    }
  }, [onClose])

  if (typeof document === "undefined") return null

  return createPortal(
    <div
      id="bpt-report-root"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <style>{`
        #bpt-report-root {
          position: fixed;
          inset: 0;
          z-index: 9999;
          overflow-y: auto;
          background: #e5e7eb;
          color: #172235;
          padding: 20px;
          font-family: Arial, sans-serif;
          box-sizing: border-box;
        }

        #bpt-report-root .bpt-report-paper {
          max-width: 900px;
          margin: 0 auto;
          padding: 30px;
          background: white;
          color: #172235;
          border-radius: 10px;
          box-sizing: border-box;
        }

        #bpt-report-root h1,
        #bpt-report-root h2,
        #bpt-report-root h3 {
          color: #163d75;
        }

        #bpt-report-root p,
        #bpt-report-root td {
          overflow-wrap: anywhere;
          white-space: pre-wrap;
        }

        #bpt-report-root .bpt-report-actions {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          margin-bottom: 24px;
        }

        #bpt-report-root button {
          min-height: 44px;
          padding: 10px 18px;
          border: 0;
          border-radius: 8px;
          background: #163d75;
          color: white;
          font-weight: bold;
          cursor: pointer;
        }

        #bpt-report-root table {
          width: 100%;
          border-collapse: collapse;
          font-size: 13px;
          color: #172235;
        }

        #bpt-report-root th,
        #bpt-report-root td {
          border-bottom: 1px solid #d1d5db;
          padding: 8px 5px;
          text-align: left;
        }

        #bpt-report-root th {
          background: #eef2f7;
          color: #163d75;
        }

        #bpt-report-root .bpt-section {
          margin-top: 24px;
        }

        #bpt-report-root .bpt-record {
          border-top: 1px solid #b9c3d0;
          margin-top: 18px;
          padding-top: 12px;
        }

        @media (max-width: 600px) {
          #bpt-report-root {
            padding: 8px;
          }

          #bpt-report-root .bpt-report-paper {
            padding: 14px;
          }

          #bpt-report-root table {
            font-size: 11px;
          }

          #bpt-report-root th,
          #bpt-report-root td {
            padding: 5px 3px;
          }
        }

        @media print {
          @page {
            size: A4;
            margin: 14mm;
          }

          body > :not(#bpt-report-root) {
            display: none !important;
          }

          html, body {
            overflow: visible !important;
            height: auto !important;
            margin: 0 !important;
            background: white !important;
          }

          #bpt-report-root {
            position: static !important;
            overflow: visible !important;
            padding: 0 !important;
            color: black !important;
            background: white !important;
          }

          #bpt-report-root .bpt-report-paper {
            max-width: none !important;
            padding: 0 !important;
            margin: 0 !important;
            border-radius: 0 !important;
          }

          #bpt-report-root .bpt-report-actions {
            display: none !important;
          }

          #bpt-report-root tr {
            break-inside: avoid;
          }

          #bpt-report-root h2,
          #bpt-report-root h3 {
            break-after: avoid;
          }

          #bpt-report-root thead {
            display: table-header-group;
          }
        }
      `}</style>

      <div className="bpt-report-paper">
        <div className="bpt-report-actions">
          <button onClick={() => window.print()}>
            Print / Save as PDF
          </button>

          <button ref={closeButton} onClick={onClose}>
            Close Report
          </button>
        </div>

        {children}
      </div>
    </div>,
    document.body
  )
}

function displayDate(value) {
  if (!value) return "Not recorded"

  const parts = String(value).split("-")

  if (parts.length === 3 && parts[2].length === 2) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`
  }

  return value
}

const reportEventTypes = [
  "try",
  "conversion",
  "penalty",
  "drop_goal",
  "penalty_try",
  "yellow_card",
  "red_card",
  "substitution"
]

export default function MatchReport({ data, onClose }) {
  const {
    match,
    players,
    events,
    clubName,
    teamName
  } = data

  const completed = match.status === "completed"

  const ownScore = completed
    ? match.Salem_score ?? "—"
    : match.Salem_live_score ?? 0

  const oppositionScore = completed
    ? match.Opponent_score ?? "—"
    : match.Opposition_live_score ?? 0

  const starters = players.filter(p => p.started)
  const replacements = players.filter(p => !p.started)

  const played = players.filter(p => p.played)

  const reportEvents = events.filter(event =>
    reportEventTypes.includes(
      String(event.type || "")
        .toLowerCase()
        .replaceAll(" ", "_")
    )
  )

  function nameFromId(id) {
    return players.find(p => p.player_id === id)?.name
      || "Player"
  }

  function eventText(event) {
    const type = String(event.type || "")
      .toLowerCase()
      .replaceAll(" ", "_")

    if (type === "substitution") {
      return [
        event.playerOut
          ? `Off: ${nameFromId(event.playerOut)}`
          : "",
        event.playerIn
          ? `On: ${nameFromId(event.playerIn)}`
          : ""
      ].filter(Boolean).join(" · ") || "Substitution"
    }

    const team =
      event.team === "own" || event.team === "Salem"
        ? clubName
        : event.team === "opposition" ||
          event.team === "Opposition"
          ? match.Opponent || "Opposition"
          : ""

    return [
      team,
      event.player ||
        (event.playerId ? nameFromId(event.playerId) : ""),
      type.replaceAll("_", " "),
      Number(event.points) > 0 ? `+${event.points}` : ""
    ].filter(Boolean).join(" · ")
  }

  function playerRow(player, index, starter) {
    const roles = [
      player.captain ? "C" : "",
      player.vice_captain ? "VC" : "",
      player.forwards_captain ? "FC" : ""
    ].filter(Boolean).join(", ")

    return (
      <tr key={player.player_id}>
        <td>{index}</td>
        <td>
          <strong>{player.name}</strong>
          {roles && <small> ({roles})</small>}

          {starter && match.starting_team_size === 15 && (
            <div>{player.position}</div>
          )}
        </td>
        <td>{player.played ? "Yes" : "No"}</td>
        <td>{player.tries ?? 0}</td>
        <td>{player.conversions ?? 0}</td>
        <td>{player.penalties ?? 0}</td>
        <td>{player.yellow_cards ?? 0}</td>
        <td>{player.red_cards ?? 0}</td>
      </tr>
    )
  }

  function awardWinner(field) {
    return players.find(player => player[field])?.name
      || "Not awarded"
  }

  return (
    <PrintReportFrame
      title="Match Report"
      onClose={onClose}
    >
      <h1>BOARPACK TRACK</h1>
      <h2>Match Report</h2>

      {!completed && (
        <p style={{
          fontWeight: "bold",
          color: "#b45309",
          border: "2px solid #b45309",
          padding: 10
        }}>
          DRAFT — MATCH NOT FINALISED
        </p>
      )}

      <hr />

      <p><strong>Club:</strong> {clubName}</p>
      <p><strong>Squad:</strong> {teamName}</p>
      <p><strong>Opposition:</strong> {match.Opponent}</p>
      <p><strong>Venue:</strong> {match.Venue}</p>
      <p><strong>Date:</strong> {displayDate(match.Match_date)}</p>
      <p><strong>Match format:</strong> {match.starting_team_size}-a-side</p>

      <div style={{
        border: "2px solid #163d75",
        borderRadius: 10,
        padding: 18,
        textAlign: "center",
        margin: "22px 0"
      }}>
        <strong>
          {completed ? "Final Score" : "Current Score"}
        </strong>

        <h1 style={{ fontSize: 36, margin: "12px 0" }}>
          {ownScore} – {oppositionScore}
        </h1>

        <p>{clubName} v {match.Opponent}</p>
      </div>

      <p>
        <strong>Selected:</strong> {players.length}
        {" · "}
        <strong>Played:</strong> {played.length}
        {" · "}
        <strong>Replacements:</strong> {replacements.length}
      </p>

      <div className="bpt-section">
        <h3>Starting Team</h3>

        <table>
          <thead>
            <tr>
              <th>No.</th>
              <th>Player</th>
              <th>Played</th>
              <th>Tries</th>
              <th>Conv.</th>
              <th>Pens.</th>
              <th>YC</th>
              <th>RC</th>
            </tr>
          </thead>

          <tbody>
            {starters.map((player, index) =>
              playerRow(player, index + 1, true)
            )}
          </tbody>
        </table>
      </div>

      <div className="bpt-section">
        <h3>Replacements</h3>

        {replacements.length === 0 ? (
          <p>No replacements selected.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>No.</th>
                <th>Player</th>
                <th>Played</th>
                <th>Tries</th>
                <th>Conv.</th>
                <th>Pens.</th>
                <th>YC</th>
                <th>RC</th>
              </tr>
            </thead>

            <tbody>
              {replacements.map((player, index) =>
                playerRow(
                  player,
                  Number(match.starting_team_size) + index + 1,
                  false
                )
              )}
            </tbody>
          </table>
        )}
      </div>

      <small>
        C = Captain · VC = Vice Captain · FC = Forwards Captain
      </small>

      <div className="bpt-section">
        <h3>Match Awards</h3>

        <p><b>Player of the Match:</b> {awardWinner("player_of_match")}</p>
        <p><b>Coaches Player:</b> {awardWinner("coaches_player")}</p>
        <p><b>Magic Moment:</b> {awardWinner("magic_moment")}</p>
        <p><b>Most Improved:</b> {awardWinner("most_improved")}</p>
      </div>

      <div className="bpt-section">
        <h3>Match Timeline</h3>

        {reportEvents.length === 0 && (
          <p>No scoring, card or substitution events recorded.</p>
        )}

        {reportEvents.map((event, index) => (
          <p key={event.id || index}>
            {event.minute != null && (
              <strong>{event.minute}' </strong>
            )}
            {eventText(event)}
          </p>
        ))}
      </div>

      <div className="bpt-section">
        <h3>Coach Notes</h3>
        <p>{match.Notes || "No coach notes recorded."}</p>
      </div>

      <hr />
      <small>BOARPACK TRACK — Built by coaches, for coaches.</small>
    </PrintReportFrame>
  )
}