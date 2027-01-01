'use client'

import { Suspense, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Header, FooterNav } from "@/app/components"
import { supabase } from "@/lib/supabase"
import { WelfareReport } from "../live/InjuryWelfare"

function formatDate(value) {
  if (!value) return "Not recorded"

  return new Date(value).toLocaleDateString("en-GB", {
    timeZone: "UTC"
  })
}

function WelfareArchive({ clubId, teamId }) {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [reportError, setReportError] = useState("")
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState(null)

  useEffect(() => {
    let active = true

    async function loadArchive() {
      const id = Number(clubId)

      if (!Number.isSafeInteger(id) || id <= 0) {
        setError("Please select a club.")
        setLoading(false)
        return
      }

      try {
        const { data, error } = await supabase.rpc(
          "get_club_welfare_archive",
          {
            p_club_id: id
          }
        )

        if (!active) return

        if (error) {
          setError("Unable to load the welfare archive.")
          return
        }

        setRecords(data || [])
      } catch {
        if (active) {
          setError("Unable to connect to the welfare archive.")
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadArchive()

    return () => {
      active = false
    }
  }, [clubId])

  async function openReport(matchId) {
    if (busy) return

    setBusy(true)
    setReportError("")

    try {
      const { data, error } = await supabase.rpc(
        "generate_match_welfare_report",
        {
          p_match_id: matchId
        }
      )

      if (error || !data) {
        setReportError("Unable to produce this welfare report.")
        return
      }

      setReport(data)
    } catch {
      setReportError("Unable to connect to the report service.")
    } finally {
      setBusy(false)
    }
  }

  const query = new URLSearchParams()

  if (clubId) query.set("club_id", clubId)
  if (teamId) query.set("team_id", teamId)

  return (
    <main className="app">

      <Header
        active="Match Day"
        clubId={clubId}
        teamId={teamId}
      />

      <section className="grid">

        <div className="panel wide">

          <h2>🛡️ Club Welfare Archive</h2>

          <p>
            Historical injury and welfare records
            for authorised club staff.
          </p>

          <p style={{ color: "#facc15", fontWeight: "bold" }}>
            CONFIDENTIAL CLUB RECORDS
          </p>

          <a href={`/match-day?${query.toString()}`}>
            ← Back to Match Day
          </a>

        </div>

        <div className="panel wide">

          <h3>Completed Welfare Records</h3>

          {loading && <p>Loading welfare archive...</p>}

          {error && <p>{error}</p>}

          {!loading && !error && (
            <p>
              {records.length} match record(s) available
            </p>
          )}

          {!loading && !error && records.length === 0 && (
            <p>
              No completed welfare reports available
              to your account.
            </p>
          )}

          {reportError && (
            <p style={{ color: "#f87171" }}>
              {reportError}
            </p>
          )}

          {records.map(record => (
            <div
              className="panel"
              key={record.match_id}
              style={{
                marginTop: 15,
                border: "1px solid #d4a017"
              }}
            >

              <h3>{record.team_name}</h3>

              <p>
                <strong>Opposition:</strong> {record.opponent}
              </p>

              <p>
                <strong>Match date:</strong>{" "}
                {formatDate(record.match_date)}
              </p>

              <p>
                <strong>Injury reports:</strong>{" "}
                {record.injury_count}
              </p>

              <button
                disabled={busy}
                onClick={() => openReport(record.match_id)}
                style={{
                  background: "#d4a017",
                  color: "#102038",
                  padding: "12px 18px",
                  border: "none",
                  borderRadius: 8,
                  fontWeight: "bold",
                  cursor: busy ? "wait" : "pointer"
                }}
              >
                {busy
                  ? "Loading..."
                  : "📄 Produce Injury & Welfare Report"}
              </button>

            </div>
          ))}

        </div>

      </section>

      <FooterNav
        clubId={clubId}
        teamId={teamId}
      />

      {report && (
        <WelfareReport
          report={report}
          onClose={() => setReport(null)}
        />
      )}

    </main>
  )
}

function WelfareArchiveRoute() {
  const params = useSearchParams()

  const clubId = params.get("club_id")
  const teamId = params.get("team_id")

  return (
    <WelfareArchive
      key={`${clubId}-${teamId}`}
      clubId={clubId}
      teamId={teamId}
    />
  )
}

export default function WelfareArchivePage() {
  return (
    <Suspense fallback={<p>Loading Welfare Archive...</p>}>
      <WelfareArchiveRoute />
    </Suspense>
  )
}