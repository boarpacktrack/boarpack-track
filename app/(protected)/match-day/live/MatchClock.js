"use client";

import { useEffect, useState } from "react";

function formatTime(ms) {
  const seconds = Math.floor(Math.max(0, ms) / 1000);
  const minutes = Math.floor(seconds / 60);

  return `${String(minutes).padStart(2, "0")}:${String(
    seconds % 60
  ).padStart(2, "0")}`;
}

export default function MatchClock({ match, writable, onAction }) {
  const [now, setNow] = useState(() => Date.now());

  const state = match.clock_state;
  const running = state === "running";

  useEffect(() => {
    if (!running) return;

    const tick = () => setNow(Date.now());

    tick();
    const timer = setInterval(tick, 250);

    document.addEventListener("visibilitychange", tick);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [running, match.clock_running_since]);

  const runningSince = Date.parse(match.clock_running_since);

  const elapsed =
    Number(match.clock_elapsed_ms || 0) +
    (running && Number.isFinite(runningSince)
      ? Math.max(0, now - runningSince)
      : 0);

  const halfElapsed = Math.max(
    0,
    elapsed - Number(match.clock_period_start_ms || 0)
  );

  const labels = {
    ready: "READY FOR KICKOFF",
    running: match.clock_period === 1 ? "FIRST HALF" : "SECOND HALF",
    paused: "CLOCK PAUSED",
    half_time: "HALF TIME",
    finished: "FULL TIME",
  };

  const buttonStyle = {
    flex: 1,
    padding: "14px",
    borderRadius: "10px",
    fontWeight: "bold",
    background: "#facc15",
    color: "#172554",
    opacity: writable ? 1 : 0.5,
  };

  return (
    <div style={{
      textAlign: "center",
      padding: "18px",
      margin: "16px 0",
      border: "1px solid #facc15",
      borderRadius: "14px",
      background: "#172554",
    }}>
      <div style={{ color: "#facc15", fontWeight: "bold" }}>
        {labels[state]}
      </div>

      <div style={{
        fontSize: "clamp(48px, 8vw, 80px)",
        fontWeight: "bold",
        fontVariantNumeric: "tabular-nums",
        color: "#facc15",
        lineHeight: 1.2,
      }}>
        {formatTime(halfElapsed)}
      </div>

      <p>Total playing time: {formatTime(elapsed)}</p>

      {state === "ready" && (
        <label>
          Half length
          <select
            value={match.clock_half_minutes}
            disabled={!writable}
            onChange={e =>
              onAction("set_duration", Number(e.target.value))
            }
          >
            {Array.from({ length: 60 }, (_, i) => i + 1).map(
              minutes => (
                <option key={minutes} value={minutes}>
                  {minutes} minutes
                </option>
              )
            )}
          </select>
        </label>
      )}

      {(running || state === "paused") && (
        <>
          <p>Half length: {match.clock_half_minutes} minutes</p>

          <div style={{ display: "flex", gap: "10px" }}>
            <button
              type="button"
              style={buttonStyle}
              disabled={!writable}
              onClick={() => onAction(running ? "pause" : "resume")}
            >
              {running ? "⏸ PAUSE" : "▶ RESUME"}
            </button>

            {match.clock_period === 1 && (
              <button
                type="button"
                style={buttonStyle}
                disabled={!writable}
                onClick={() => {
                  if (window.confirm("End the first half?")) {
                    onAction("half_time");
                  }
                }}
              >
                HALF TIME
              </button>
            )}
          </div>
        </>
      )}

      {state === "half_time" && (
        <button
          type="button"
          style={{ ...buttonStyle, width: "100%" }}
          disabled={!writable}
          onClick={() => onAction("second_half")}
        >
          ▶ START SECOND HALF
        </button>
      )}
    </div>
  );
}