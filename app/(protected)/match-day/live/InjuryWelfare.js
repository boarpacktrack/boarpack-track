'use client'

import { useState } from "react"
import { PrintReportFrame } from "./MatchReport"

export function YesNo({ label, value, onChange, disabled }) {
  return (
    <label style={{ display: "grid", gap: 5 }}>
      {label}
      <select
        value={value}
        disabled={disabled}
        onChange={e => onChange(e.target.value)}
      >
        <option value="">Select answer</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </select>
    </label>
  )
}

export function InjuryLog({ injury, disabled, onSave }) {
  const [form, setForm] = useState({
    type: "",
    description: "",
    treatment: "",
    stopped: "",
    removed: injury.removed_from_play ? "yes" : "no",
    concussion: injury.suspected_concussion ? "yes" : "no",
    parent: "",
    firstAider: "",
    firstAiderName: "",
    ambulance: "",
    returnStatus: "",
    expectedDate: ""
  })

  function change(field, value) {
    setForm(current => ({ ...current, [field]: value }))
  }

  const suspected = form.concussion === "yes"
  const removed = form.removed === "yes" || suspected

  const valid =
    form.type.trim() &&
    form.description.trim() &&
    [
      form.stopped,
      form.removed,
      form.concussion,
      form.parent,
      form.firstAider,
      form.ambulance
    ].every(value => value === "yes" || value === "no") &&
    (form.firstAider !== "yes" || form.firstAiderName.trim()) &&
    form.returnStatus &&
    (form.returnStatus !== "estimated" || form.expectedDate) &&
    !(removed && form.returnStatus === "not_required")

  function submit(event) {
    event.preventDefault()

    if (!valid || disabled) return

    onSave({
      p_injury_id: injury.injury_id,
      p_injury_type: form.type.trim(),
      p_description: form.description.trim(),
      p_treatment_given: form.treatment.trim() || null,
      p_play_stopped: form.stopped === "yes",
      p_removed_from_play: removed,
      p_suspected_concussion: suspected,
      p_parent_informed: form.parent === "yes",
      p_first_aider: form.firstAider === "yes",
      p_first_aider_name:
        form.firstAider === "yes"
          ? form.firstAiderName.trim()
          : null,
      p_ambulance_required: form.ambulance === "yes",
      p_return_date_status: form.returnStatus,
      p_expected_return_date:
        form.returnStatus === "estimated"
          ? form.expectedDate
          : null
    })
  }

  return (
    <form
      className="panel"
      onSubmit={submit}
      style={{
        border: "2px solid #f59e0b",
        marginBottom: 15,
        display: "grid",
        gap: 12
      }}
    >
      <h3>Outstanding Injury Report</h3>

      <strong>{injury.player_name}</strong>
      <p>Match minute: {injury.injury_minute ?? "Not recorded"}</p>

      <label>
        Injury type
        <input
          value={form.type}
          onChange={e => change("type", e.target.value)}
          placeholder="Enter injury type"
          required
        />
      </label>

      <label>
        Description of incident
        <textarea
          rows={4}
          value={form.description}
          onChange={e => change("description", e.target.value)}
          required
        />
      </label>

      <label>
        Treatment and action taken
        <textarea
          rows={3}
          value={form.treatment}
          onChange={e => change("treatment", e.target.value)}
        />
      </label>

      <YesNo
        label="Play stopped?"
        value={form.stopped}
        onChange={v => change("stopped", v)}
      />

      <YesNo
        label="Suspected concussion?"
        value={form.concussion}
        disabled={injury.suspected_concussion}
        onChange={v => change("concussion", v)}
      />

      <YesNo
        label="Removed from play?"
        value={removed ? "yes" : form.removed}
        disabled={injury.removed_from_play || suspected}
        onChange={v => change("removed", v)}
      />

      <YesNo
        label="Parent or guardian informed?"
        value={form.parent}
        onChange={v => change("parent", v)}
      />

      <YesNo
        label="First aider present?"
        value={form.firstAider}
        onChange={v => change("firstAider", v)}
      />

      {form.firstAider === "yes" && (
        <label>
          First aider's full name
          <input
            value={form.firstAiderName}
            onChange={e => change("firstAiderName", e.target.value)}
            required
          />
        </label>
      )}

      <YesNo
        label="Ambulance required?"
        value={form.ambulance}
        onChange={v => change("ambulance", v)}
      />

      <label>
        Expected return
        <select
          value={form.returnStatus}
          onChange={e => change("returnStatus", e.target.value)}
          required
        >
          <option value="">Select status</option>
          <option value="estimated">Estimated return date</option>
          <option value="unknown">Unknown – awaiting assessment</option>
          {!removed && (
            <option value="not_required">Not required</option>
          )}
        </select>
      </label>

      {form.returnStatus === "estimated" && (
        <input
          type="date"
          value={form.expectedDate}
          onChange={e => change("expectedDate", e.target.value)}
          required
        />
      )}

      <small>
        An estimated return date does not confirm fitness to play.
      </small>

      <button
        type="submit"
        disabled={disabled || !valid}
        style={{ background: "#16803c", color: "white" }}
      >
        Complete Injury Report
      </button>
    </form>
  )
}


export function WelfareReport({ report, onClose }) {
  function answer(value) {
    if (value === true) return "Yes"
    if (value === false) return "No"
    return "Not recorded"
  }

  function returnDate(injury) {
    if (injury.expected_return_date) {
      return injury.expected_return_date
    }

    if (injury.return_date_status === "unknown") {
      return "Unknown – awaiting assessment"
    }

    if (injury.return_date_status === "not_required") {
      return "Not required"
    }

    return "Not recorded"
  }

  return (
    <PrintReportFrame
      title="Confidential Injury & Welfare Report"
      onClose={onClose}
    >
      <h1>BOARPACK TRACK</h1>
      <h2>Injury &amp; Welfare Report</h2>

      <p style={{
        border: "2px solid #b91c1c",
        color: "#b91c1c",
        fontWeight: "bold",
        padding: 12,
        textAlign: "center"
      }}>
        CONFIDENTIAL — AUTHORISED PERSONNEL ONLY
      </p>

      <hr />

      <p><b>Club:</b> {report.club}</p>
      <p><b>Squad:</b> {report.squad}</p>
      <p><b>Opposition:</b> {report.opposition}</p>
      <p><b>Venue:</b> {report.venue}</p>
      <p><b>Match date:</b> {report.match_date}</p>
      <p><b>Injuries recorded:</b> {report.injury_count}</p>

      {(report.injuries || []).length === 0 && (
        <p>No injuries recorded.</p>
      )}

      {(report.injuries || []).map((injury, index) => (
        <div
          className="bpt-record"
          key={injury.injury_id}
        >
          <h3>
            Incident {index + 1} — {injury.player_name}
          </h3>

          <p>
            <b>Match minute:</b>{" "}
            {injury.minute ?? "Not recorded"}
          </p>

          <p>
            <b>Injury type:</b> {injury.injury_type}
          </p>

          <p>
            <b>Description of incident:</b>{" "}
            {injury.description}
          </p>

          <p>
            <b>Treatment and action taken:</b>{" "}
            {injury.treatment_given || "Not recorded"}
          </p>

          <table>
            <tbody>
              <tr>
                <td>Play stopped</td>
                <td>{answer(injury.play_stopped)}</td>
              </tr>
              <tr>
                <td>Removed from play</td>
                <td>{answer(injury.removed_from_play)}</td>
              </tr>
              <tr>
                <td>Suspected concussion</td>
                <td>{answer(injury.suspected_concussion)}</td>
              </tr>
              <tr>
                <td>First aider present</td>
                <td>{answer(injury.first_aider)}</td>
              </tr>
              <tr>
                <td>First aider's full name</td>
                <td>{injury.first_aider_name || "Not recorded"}</td>
              </tr>
              <tr>
                <td>Parent or guardian informed</td>
                <td>{answer(injury.parent_informed)}</td>
              </tr>
              <tr>
                <td>Ambulance required</td>
                <td>{answer(injury.ambulance_required)}</td>
              </tr>
            </tbody>
          </table>

          <h3>Return to Play</h3>

          <p>
            <b>Expected return:</b> {returnDate(injury)}
          </p>

          <small>
            An estimated return date does not confirm
            medical clearance or fitness to play.
          </small>

          <h3>Record Details</h3>

          <p>
            <b>Recorded by:</b>{" "}
            {injury.recorded_by || "Not recorded"}
          </p>

          <p>
            <b>Completed by:</b>{" "}
            {injury.completed_by || "Not recorded"}
          </p>

          <p>
            <b>Completed at:</b>{" "}
            {injury.completed_at || "Not recorded"}
          </p>
        </div>
      ))}

      <hr />

      <p>
        <b>Generated:</b> {report.generated_at}
      </p>

      <small>
        Confidential club record. Store and share securely
        with authorised personnel only.
      </small>
    </PrintReportFrame>
  )
}