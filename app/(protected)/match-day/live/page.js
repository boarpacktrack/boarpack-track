'use client'

import {
  Suspense,
  useState,
  useEffect,
  useCallback,
  useRef
} from "react"

import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { Header, FooterNav } from "@/app/components"
import { supabase } from "@/lib/supabase"
import {
  YesNo,
  InjuryLog,
  WelfareReport
} from "./InjuryWelfare"
import MatchReport, { MatchdayStyles } from "./MatchReport"
import MatchClock from "./MatchClock";
// Keep disabled until the initial interface checks pass.
const ENABLE_WRITES = true
const ENABLE_COMPLETION = true

const eventTypes = [
  ["try", "Try"],
  ["conversion", "Conversion"],
  ["penalty", "Penalty"],
  ["drop_goal", "Drop Goal"],
  ["penalty_try", "Penalty Try"]
]

function playerName(player) {
  return player?.name || "Unknown player"
}

function validId(value) {
  return /^\d+$/.test(value || "") &&
    Number.isSafeInteger(Number(value)) &&
    Number(value) > 0
}

function PlayerSelect({ players, value, onChange, placeholder, disabled }) {
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={e => onChange(e.target.value)}
    >
      <option value="">{placeholder}</option>

      {players.map(player => (
        <option key={player.player_id} value={player.player_id}>
          {playerName(player)}
        </option>
      ))}
    </select>
  )
}

function FixturePicker({ clubId, teamId }) {
  const [fixtures, setFixtures] = useState([])
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true

    async function load() {
      try {
        if (!supabase) throw new Error("Database not configured")

        let query = supabase
          .from("Matches")
          .select("id, club_id, team_id, Opponent, Match_date, status")
          .order("Match_date", { ascending: false })
          .limit(100)

        if (clubId) query = query.eq("club_id", clubId)
        if (teamId) query = query.eq("team_id", teamId)

        const result = await query

        if (result.error) throw result.error

        if (active) setFixtures(result.data || [])
      } catch (err) {
        if (active) setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }

    load()

    return () => { active = false }
  }, [clubId, teamId])

  return (
    <main className="app">
      <Header active="Match Day" />

      <section className="panel">
        <h2>Select Match</h2>

        {loading && <p>Loading fixtures...</p>}
        {error && <p>{error}</p>}

        {!loading && !error && fixtures.length === 0 && (
          <p>No accessible fixtures found.</p>
        )}

        {fixtures.map(match => (
          <div className="panel" key={match.id}>
            <h3>{match.Opponent || "Fixture"}</h3>

            <p>
              {match.Match_date?.split("-").reverse().join("/") || "Date not set"} · {match.status}
            </p>

            <Link
              href={`/match-day/live?match_id=${match.id}&club_id=${match.club_id}&team_id=${match.team_id}`}
            >
              Open Match
            </Link>
          </div>
        ))}
      </section>

      <FooterNav />
    </main>
  )
}

function LiveMatch({ matchId, clubId, teamId }) {

  const [snapshot, setSnapshot] = useState(null)
  const [loadError, setLoadError] = useState("")
  const [message, setMessage] = useState("")
  const [busy, setBusy] = useState(false)

  const [minute, setMinute] = useState("")
  const [selectedPlayer, setSelectedPlayer] = useState("")
  const [playerOut, setPlayerOut] = useState("")
  const [playerIn, setPlayerIn] = useState("")

  const [injuryPlayer, setInjuryPlayer] = useState("")
  const [injuryRemoved, setInjuryRemoved] = useState("")
  const [injuryConcussion, setInjuryConcussion] = useState("")

  const [awards, setAwards] = useState(null)
  const [report, setReport] = useState(null)
  const [matchReport, setMatchReport] = useState(null)
const [clubLogoUrl, setClubLogoUrl] = useState(null)
const [oppositionBadgeUrl, setOppositionBadgeUrl] = useState(null)
  const busyRef = useRef(false)
  const sequence = useRef(0)
  const requests = useRef(new Map())
const fixtureBadgePath = snapshot?.match?.opposition_badge_path

useEffect(() => {
  let active = true
  setOppositionBadgeUrl(null)

  if (supabase && fixtureBadgePath) {
    supabase.storage
      .from("fixture-badges")
      .createSignedUrl(fixtureBadgePath, 7200)
      .then(({ data, error }) => {
        if (active) {
          setOppositionBadgeUrl(error ? null : data?.signedUrl || null)
        }
      })
      .catch(() => {
        if (active) setOppositionBadgeUrl(null)
      })
  }

  return () => { active = false }
}, [fixtureBadgePath, supabase])
  const loadMatch = useCallback(async () => {
    const seq = ++sequence.current

    try {
      if (!supabase) {
        throw new Error("Database not configured")
      }

      let query = supabase
        .from("Matches")
        .select(`
          id, club_id, team_id, Opponent, Venue, Match_date, Notes,
opposition_badge_path,
          status, starting_team_size, Matchday_squad,
          Salem_live_score, Opposition_live_score,
          Salem_score, Opponent_score,
          Match_events, undo_floor_revision,
clock_half_minutes, clock_period,
clock_state, clock_elapsed_ms,
clock_period_start_ms, clock_running_since,
clock_version
        `)
        .eq("id", matchId)

      if (clubId) query = query.eq("club_id", clubId)
      if (teamId) query = query.eq("team_id", teamId)

      const matchResult = await query.maybeSingle()

      if (matchResult.error) throw matchResult.error

      const match = matchResult.data

      if (!match) {
        throw new Error("Match not found or access denied")
      }

      const results = await Promise.all([
        supabase
          .from("match_players")
          .select(`
            player_id, selected, started, played,
            on_pitch, position, tries, conversions,
penalties, yellow_cards, red_cards,
captain, vice_captain, forwards_captain,
            player_of_match, coaches_player,
            magic_moment, most_improved
          `)
          .eq("match_id", matchId)
          .eq("selected", true),

        supabase.rpc("can_manage_matchday", {
          p_club_id: match.club_id,
          p_team_id: match.team_id
        }),

        supabase
          .from("clubs")
          .select("Name, logo_url")
          .eq("id", match.club_id)
          .maybeSingle(),

        supabase
          .from("teams")
          .select("team_name")
          .eq("id", match.team_id)
          .maybeSingle()
      ])

      const [rosterResult, permissionResult, clubResult, teamResult] = results

      if (rosterResult.error) throw rosterResult.error
      if (permissionResult.error) throw permissionResult.error

      const roster = rosterResult.data || []
      const ids = roster.map(player => player.player_id)

      let names = []

      if (ids.length) {
        const playerResult = await supabase
          .from("Players")
          .select("id, First_name, Last_name")
          .in("id", ids)

        if (playerResult.error) throw playerResult.error

        names = playerResult.data || []
      }

      const nameMap = new Map(
        names.map(player => [
          player.id,
          `${player.First_name || ""} ${player.Last_name || ""}`.trim()
        ])
      )

      const order = Array.isArray(match.Matchday_squad)
        ? match.Matchday_squad
        : []

      const players = roster.map(player => ({
        ...player,
        name: nameMap.get(player.player_id) || "Unavailable player"
      })).sort((a, b) => {
        return order.indexOf(a.player_id) - order.indexOf(b.player_id)
      })

      let pending = []

      if (match.status === "live" && permissionResult.data === true) {
        const pendingResult = await supabase.rpc(
          "get_pending_match_injuries",
          { p_match_id: matchId }
        )

        if (pendingResult.error) throw pendingResult.error

        pending = pendingResult.data || []
      }

      if (seq !== sequence.current) return false
setClubLogoUrl(clubResult.data?.logo_url || null)
      setSnapshot({
        match,
        players,
        pending,
        canManage: permissionResult.data === true,
        clubName: clubResult.data?.Name || "Our Team",
        teamName: teamResult.data?.team_name || ""
      })

      setLoadError("")
      return true

    } catch (err) {
      if (seq === sequence.current) {
        setLoadError(err.message || "Unable to load match")
      }

      return false
    }
  }, [matchId, clubId, teamId])

  useEffect(() => {
    loadMatch()

    const timer = setInterval(() => {
      if (!busyRef.current) loadMatch()
    }, 10000)

    return () => {
      clearInterval(timer)
      sequence.current++
    }
  }, [loadMatch])

  async function mutate(fn, args = {}, useRequest = false) {
    if (
      !ENABLE_WRITES ||
      !snapshot?.canManage ||
      loadError ||
      busyRef.current
    ) return false

    busyRef.current = true
    sequence.current++
    setBusy(true)
    setMessage("Saving...")

    const payload = {
      p_match_id: matchId,
      ...args
    }

    const key = JSON.stringify([fn, payload])

    try {
      if (useRequest) {
        if (!requests.current.has(key)) {
          requests.current.set(key, crypto.randomUUID())
        }

        payload.p_request_id = requests.current.get(key)
      }

      const { error } = await supabase.rpc(fn, payload)

      if (error) throw error

      requests.current.delete(key)

      setMessage("Saved successfully")

      await loadMatch()

      return true

    } catch (err) {
      setMessage(err.message || "Request failed")
      await loadMatch()
      return false

    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  if (!snapshot) {
    return (
      <main className="app">
        <Header active="Match Day" />

        <section className="panel">
          <h2>Live Match</h2>
          <p>{loadError || "Loading match..."}</p>

          {loadError && (
            <button onClick={loadMatch}>Retry</button>
          )}
        </section>

        <FooterNav />
      </main>
    )
  }

  const { match, players, pending, canManage, clubName, teamName } = snapshot

  const events = Array.isArray(match.Match_events)
    ? match.Match_events
    : []

  const onPitch = players.filter(player => player.on_pitch)

  const bench = players.filter(player =>
    !player.on_pitch &&
    player.red_cards === 0 &&
    !pending.some(injury =>
      injury.player_id === player.player_id &&
      injury.removed_from_play
    )
  )

  const played = players.filter(player => player.played)
  const starters = players.filter(player => player.started)

  const writable =
    ENABLE_WRITES && canManage && !busy && !loadError

  const live = match.status === "live"
  const scheduled = match.status === "scheduled"
  const completed = match.status === "completed"

  const minuteValid =
    minute === "" ||
    (Number.isSafeInteger(Number(minute)) && Number(minute) >= 0)

  const minuteValue = minute === "" ? null : Number(minute)

  const canUseLive = writable && live && minuteValid

  const lastEvent = events.at(-1)

  const canUndo =
    canUseLive &&
    lastEvent?.id &&
    Number(lastEvent.revision) > Number(match.undo_floor_revision)

  function nameFromId(id) {
    return players.find(player => player.player_id === id)?.name
      || "Player"
  }

  async function recordEvent(type, team) {
    const needsPlayer = team === "own" && type !== "penalty_try"

    if (!canUseLive || (needsPlayer && !selectedPlayer)) return

    await mutate("record_match_event", {
      p_type: type,
      p_team: team,
      p_player_id: needsPlayer ? selectedPlayer : null,
      p_minute: minuteValue
    }, true)
  }

  async function substitute() {
    if (!canUseLive || (!playerOut && !playerIn)) return

    const saved = await mutate("record_substitution", {
      p_player_out: playerOut || null,
      p_player_in: playerIn || null,
      p_minute: minuteValue
    }, true)

    if (saved) {
      setPlayerOut("")
      setPlayerIn("")
    }
  }

  async function flagInjury() {
    if (
      !canUseLive ||
      !injuryPlayer ||
      !injuryRemoved ||
      !injuryConcussion
    ) return

    const saved = await mutate("flag_match_injury", {
      p_player_id: injuryPlayer,
      p_minute: minuteValue,
      p_removed_from_play:
        injuryRemoved === "yes" || injuryConcussion === "yes",
      p_suspected_concussion: injuryConcussion === "yes"
    }, true)

    if (saved) {
      setInjuryPlayer("")
      setInjuryRemoved("")
      setInjuryConcussion("")
    }
  }

  function openAwards() {
    setAwards({
      p_player_of_match:
        players.find(p => p.player_of_match)?.player_id || "",
      p_coaches_player:
        players.find(p => p.coaches_player)?.player_id || "",
      p_magic_moment:
        players.find(p => p.magic_moment)?.player_id || "",
      p_most_improved:
        players.find(p => p.most_improved)?.player_id || ""
    })
  }

  async function saveAwards() {
    if (!awards || !canUseLive) return

    const values = Object.fromEntries(
      Object.entries(awards).map(([key, value]) => [
        key, value || null
      ])
    )

    if (await mutate("record_match_awards", values, true)) {
      setAwards(null)
    }
  }

  async function completeMatch() {
    if (
      !ENABLE_COMPLETION ||
      !canUseLive ||
      pending.length ||
      awards
    ) return

    if (!window.confirm(
      "Finalise this match and award career caps and statistics?"
    )) return

    await mutate("complete_match")
  }

  async function generateReport() {
    if (busyRef.current) return

    busyRef.current = true
    setBusy(true)

    try {
      const { data, error } = await supabase.rpc(
        "generate_match_welfare_report",
        { p_match_id: matchId }
      )

      if (error) throw error

      setReport(data)

    } catch (err) {
      setMessage(err.message || "Unable to generate report")

    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  function eventDescription(event) {
  const description = describeEventWithoutClock(event);

  if (event.clock_elapsed_ms == null) return description;

  const seconds = Math.floor(Number(event.clock_elapsed_ms) / 1000);
  const minutes = Math.floor(seconds / 60);
  const time = `${String(minutes).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  const half = event.clock_period === 2 ? "2H" : "1H";

  return `${half} · ${time} · ${description}`;
}

function describeEventWithoutClock(event) {
    if (event.type === "substitution") {
      return [
        event.playerOut ? `Off: ${nameFromId(event.playerOut)}` : "",
        event.playerIn ? `On: ${nameFromId(event.playerIn)}` : ""
      ].filter(Boolean).join(" · ")
    }

    const type = String(event.type || "")
      .replaceAll("_", " ")

    const team =
      event.team === "own"
        ? clubName
        : event.team === "opposition"
          ? match.Opponent || "Opposition"
          : event.team

    return [
      event.player ||
        (event.playerId ? nameFromId(event.playerId) : team),
      type,
      Number(event.points) > 0 ? `+${event.points}` : ""
    ].filter(Boolean).join(" · ")
  }

  return (
    <main className="app">
      <div className="matchday-screen">
        <MatchdayStyles />
        <Header active="Match Day" />

        <section className="grid">
          <div className="panel wide">
            <h2>Live Matchday</h2>
            <p>{teamName} · {match.Match_date?.split("-").reverse().join("/")}</p>
<MatchClock
  match={match}
  writable={writable}
  onAction={(action, minutes) =>
    mutate("set_match_clock", {
      p_action: action,
      p_expected_version: match.clock_version,
      p_half_minutes: minutes ?? null
    })
  }
/>
            {!ENABLE_WRITES && (
              <p style={{ color: "#facc15" }}>
                Read-only development mode
              </p>
            )}
{match.status === "scheduled" && (
  <div style={{ margin: "18px 0" }}>
    <button
      type="button"
      disabled={
        !writable ||
        starters.length !== match.starting_team_size
      }
      onClick={() => mutate("start_match")}
      style={{
        width: "100%",
        padding: "20px",
        fontSize: "22px",
        fontWeight: "bold",
        background: "#facc15",
        color: "#172554",
        borderRadius: "12px",
        opacity:
          !writable ||
          starters.length !== match.starting_team_size
            ? 0.5 : 1,
      }}
    >
      ▶ START MATCH
    </button>
    {starters.length !== match.starting_team_size && (
  <p style={{ color: "#facc15", marginTop: "12px" }}>
    Starting lineup: {starters.length}/{match.starting_team_size}.
    Complete your starting lineup before starting the match.
  </p>
)}
  </div>
)}
            
              <div className="stats" style={{
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "12px"
}}>
  {[
    {
      name: clubName,
      badge: clubLogoUrl,
      score: completed
        ? match.Salem_score ?? match.Salem_live_score ?? 0
        : match.Salem_live_score ?? 0
    },
    {
      name: match.Opponent || "Opposition",
      badge: oppositionBadgeUrl,
      score: completed
        ? match.Opponent_score ?? match.Opposition_live_score ?? 0
        : match.Opposition_live_score ?? 0
    }
  ].map((side, index) => (
    <div key={index} className="stat" style={{
      display: "grid",
      justifyItems: "center",
      gap: "8px",
      padding: "20px 10px",
      minWidth: 0
    }}>
      {side.badge ? (
        <img
          src={side.badge}
          alt=""
          style={{
            width: "80px",
            height: "80px",
            objectFit: "contain"
          }}
        />
      ) : (
        <span style={{ fontSize: "48px" }}>🏉</span>
      )}

      <strong style={{ overflowWrap: "anywhere" }}>
        {side.name}
      </strong>

      <b style={{
        fontSize: "clamp(36px, 6vw, 64px)",
        color: "#facc15"
      }}>
        {side.score}
      </b>
    </div>
  ))}
</div>

            <p>Status: <strong>{match.status}</strong></p>

            <button disabled={busy} onClick={loadMatch}>
              Refresh Match
            </button>
{(live || completed) && (
  <button
    disabled={busy || !!loadError}
    onClick={() => setMatchReport({
      match,
      players,
      events,
      clubName,
      teamName
    })}
    style={{
      background: "#d4a017",
      color: "#111827"
    }}
  >
    {completed
      ? "Produce Match Report"
      : "Preview Match Report (Draft)"}
  </button>
)}
            {message && <p role="status">{message}</p>}
            {loadError && <p role="alert">{loadError}</p>}
          </div>

          <div className="panel wide">
            <h3>Matchday Squad</h3>

            <div className="stats">
              <div className="stat">
                <b>{players.length}</b> Selected
              </div>

              <div className="stat">
                <b>{onPitch.length}</b> On pitch
              </div>

              <div className="stat">
                <b>{played.length}</b> Played
              </div>
            </div>

            <p>Starting lineup: {starters.length}</p>
          </div>

          {scheduled && (
            <div className="panel wide">
              <h3>Match Setup</h3>

              <label>
                Starting team size

                <select
                  value={match.starting_team_size}
                  disabled={!writable}
                  onChange={e => mutate("configure_matchday", {
                    p_starting_team_size: Number(e.target.value)
                  })}
                >
                  {[7, 9, 10, 12, 13, 15].map(size => (
                    <option key={size} value={size}>
                      {size} players
                    </option>
                  ))}
                </select>
              </label>

         
            </div>
          )}

          {live && (
            <>
              <div className="panel half">
                <h3>Match Minute</h3>

                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Minute"
                  value={minute}
                  onChange={e => setMinute(e.target.value)}
                />

                <h3>Player on Pitch</h3>

                <PlayerSelect
                  players={onPitch}
                  value={selectedPlayer}
                  onChange={setSelectedPlayer}
                  placeholder="Select player"
                />

                <h3>{clubName} Scores</h3>

                {eventTypes.map(([type, label]) => (
                  <button
                    key={type}
                    disabled={
                      !canUseLive ||
                      (type !== "penalty_try" &&
                        !onPitch.some(p => p.player_id === selectedPlayer))
                    }
                    onClick={() => recordEvent(type, "own")}
                  >
                    {label}
                  </button>
                ))}

                <h3>Opposition Scores</h3>

                {eventTypes.map(([type, label]) => (
                  <button
                    key={type}
                    disabled={!canUseLive}
                    onClick={() => recordEvent(type, "opposition")}
                  >
                    {label}
                  </button>
                ))}

                <h3>Cards</h3>

                <button
                  disabled={
                    !canUseLive ||
                    !onPitch.some(p => p.player_id === selectedPlayer)
                  }
                  onClick={() => recordEvent("yellow_card", "own")}
                  style={{ background: "#eab308", color: "#111" }}
                >
                  Yellow Card
                </button>

                <button
                  disabled={
                    !canUseLive ||
                    !onPitch.some(p => p.player_id === selectedPlayer)
                  }
                  onClick={() => {
                    if (window.confirm("Record red card for selected player?")) {
                      recordEvent("red_card", "own")
                    }
                  }}
                  style={{ background: "#b91c1c", color: "white" }}
                >
                  Red Card
                </button>

                <button
                  disabled={!canUndo}
                  onClick={() => mutate("undo_match_event", {
                    p_expected_event_id: lastEvent.id
                  }, true)}
                >
                  Undo Last Event
                </button>
              </div>

              <div className="panel half">
                <h3>Rolling Substitutions</h3>

                <PlayerSelect
                  players={onPitch}
                  value={playerOut}
                  onChange={setPlayerOut}
                  placeholder="Player coming off"
                />

                <PlayerSelect
                  players={bench}
                  value={playerIn}
                  onChange={setPlayerIn}
                  placeholder="Player coming on"
                />

                <button
                  disabled={!canUseLive || (!playerOut && !playerIn)}
                  onClick={substitute}
                >
                  Save Substitution
                </button>

                <h3>Quick Injury Flag</h3>

                <PlayerSelect
                  players={played}
                  value={injuryPlayer}
                  onChange={setInjuryPlayer}
                  placeholder="Select injured player"
                />

                <YesNo
                  label="Suspected concussion?"
                  value={injuryConcussion}
                  onChange={v => {
                    setInjuryConcussion(v)
                    if (v === "yes") setInjuryRemoved("yes")
                  }}
                />

                <YesNo
                  label="Removed from play?"
                  value={injuryRemoved}
                  disabled={injuryConcussion === "yes"}
                  onChange={setInjuryRemoved}
                />

                <button
                  disabled={
                    !canUseLive ||
                    !injuryPlayer ||
                    !injuryRemoved ||
                    !injuryConcussion
                  }
                  onClick={flagInjury}
                  style={{ background: "#b91c1c", color: "white" }}
                >
                  Flag Injury
                </button>

                <h3>Match Awards</h3>

                <button onClick={openAwards}>
                  Select Awards
                </button>

                {awards && (
                  <div style={{ display: "grid", gap: 10 }}>
                    {[
                      ["p_player_of_match", "Player of the Match"],
                      ["p_coaches_player", "Coaches Player"],
                      ["p_magic_moment", "Magic Moment"],
                      ["p_most_improved", "Most Improved"]
                    ].map(([key, label]) => (
                      <label key={key}>
                        {label}
                        <PlayerSelect
                          players={played}
                          value={awards[key]}
                          onChange={value => setAwards(current => ({
                            ...current,
                            [key]: value
                          }))}
                          placeholder="No award selected"
                        />
                      </label>
                    ))}

                    <button
                      disabled={!canUseLive}
                      onClick={saveAwards}
                    >
                      Save Match Awards
                    </button>

                    <button onClick={() => setAwards(null)}>
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              <div className="panel wide">
                <h3>Injury &amp; Welfare Log</h3>

                {pending.length === 0 ? (
                  <p>No outstanding injury reports.</p>
                ) : (
                  <p style={{ color: "#f59e0b" }}>
                    {pending.length} injury report(s) outstanding.
                    Complete these before finalising the match.
                  </p>
                )}

                {pending.map(injury => (
                  <InjuryLog
                    key={injury.injury_id}
                    injury={injury}
                    disabled={!canUseLive}
                    onSave={args => mutate(
                      "complete_injury_log", args, true
                    )}
                  />
                ))}

                <button
                  disabled={
                    !ENABLE_COMPLETION ||
                    !canUseLive ||
                    pending.length > 0 ||
                    awards !== null
                  }
                  onClick={completeMatch}
                  style={{ background: "#16803c", color: "white" }}
                >
                  Complete Match
                </button>

                {!ENABLE_COMPLETION && (
                  <p className="small">
                    Finalisation disabled during development testing.
                  </p>
                )}
              </div>
            </>
          )}

          <div className="panel wide">
            <h3>Match Timeline</h3>

            {events.length === 0 && <p>No events recorded.</p>}

            {events.map((event, index) => (
              <div
                key={event.id || index}
                style={{
                  borderBottom: "1px solid #334155",
                  padding: "10px 0"
                }}
              >
                {event.minute != null && (
                  <strong>{event.minute}' </strong>
                )}

                {eventDescription(event)}
              </div>
            ))}
          </div>

          {completed && (
            <div className="panel wide">
              <h3>Match Completed</h3>

              <button
                disabled={!canManage || busy}
                onClick={generateReport}
              >
                Produce Injury &amp; Welfare Report
              </button>
            </div>
          )}
        </section>

        <FooterNav />
      </div>

      {report && (
        <WelfareReport
          report={report}
          onClose={() => setReport(null)}
        />
      )}
      {matchReport && (
  <MatchReport
    data={matchReport}
    onClose={() => setMatchReport(null)}
  />
)}
    </main>
  )
}

function LiveMatchRoute() {
  const params = useSearchParams()

  const rawMatchId =
    params.get("match_id") || params.get("matchId")

  const clubId = params.get("club_id")
  const teamId = params.get("team_id")

  if (
    (rawMatchId && !validId(rawMatchId)) ||
    (clubId && !validId(clubId)) ||
    (teamId && !validId(teamId))
  ) {
    return (
      <main className="app">
        <Header active="Match Day" />
        <section className="panel">
          <h2>Invalid match link</h2>
          <Link href="/match-day/live">Select a fixture</Link>
        </section>
        <FooterNav />
      </main>
    )
  }

  if (!rawMatchId) {
    return <FixturePicker clubId={clubId} teamId={teamId} />
  }

  return (
    <LiveMatch
      key={`${rawMatchId}-${clubId}-${teamId}`}
      matchId={Number(rawMatchId)}
      clubId={clubId}
      teamId={teamId}
    />
  )
}

export default function LiveMatchPage() {
  return (
    <Suspense fallback={<p>Loading Live Matchday...</p>}>
      <LiveMatchRoute />
    </Suspense>
  )
}