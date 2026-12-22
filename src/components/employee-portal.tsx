"use client";
import { useState } from "react";
import Image from "next/image";
import type { EmployeeSession } from "./workspace-gate";
import { printCertificate } from "./operations";

function localToday() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" });
}
function longDate(value: string) {
  return new Date(value + "T12:00:00").toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}
export function EmployeePortal({ session }: { session: EmployeeSession }) {
  const { employee, staff } = session;
  const [sessions, setSessions] = useState(employee.sessions);
  const [rsvpBusy, setRsvpBusy] = useState<number | null>(null);
  const [rsvpError, setRsvpError] = useState("");
  const today = localToday();
  const upcoming = sessions.filter(item => item.date >= today && !item.attended).sort((a, b) => a.date.localeCompare(b.date));
  const history = sessions.filter(item => item.date < today || item.attended).sort((a, b) => b.date.localeCompare(a.date));
  const certificates = sessions.filter(item => item.certificate);
  const learningNeeded = employee.competencies.filter(item => item.gap !== null && item.gap > 0);
  async function respond(trainingId: number, response: "Going" | "Unable") {
    setRsvpBusy(trainingId); setRsvpError("");
    try {
      const result = await fetch("/api/employee", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trainingId, response }) });
      if (!result.ok) throw new Error("Your response could not be saved. Please try again or contact L&D.");
      setSessions(current => current.map(item => item.id === trainingId ? { ...item, rsvp: response } : item));
    } catch (error) { setRsvpError(error instanceof Error ? error.message : "Your response could not be saved."); }
    finally { setRsvpBusy(null); }
  }
  return <div className="employee-portal">
    <header className="employee-topbar"><div className="employee-brand">
        <Image src="/lto-seal.png" alt="Land Transportation Office seal" width={44} height={44} priority/>
        <span><strong>Exedra</strong><small>My learning</small></span>
      </div><div className="employee-account"><span className="employee-account-avatar">{staff.name.trim().slice(0, 1).toUpperCase()}</span>
        <span><strong>{staff.name}</strong><small>{staff.email}</small></span><button className="secondary" onClick={session.logout}>Sign out</button></div>
    </header>
    <main className="employee-main">
      <header className="employee-welcome"><div><p>LAND TRANSPORTATION OFFICE · LEARNING AND DEVELOPMENT</p>
        <h1>My learning</h1><span>Your training record, progress, and certificates.</span></div></header>
      <section className="employee-profile">
        <div className="employee-profile-mark" aria-hidden="true">{(employee.profile?.name ?? staff.name).trim().split(/\s+/).slice(0, 2).map(value => value[0]).join("").toUpperCase()}</div>
        <div><small>EMPLOYEE PROFILE</small><h2>{employee.profile?.name ?? staff.name}</h2>
          {employee.profile ? <p>{employee.profile.position} <span>·</span> {employee.profile.office} <span>·</span> Salary grade {employee.profile.grade || "not recorded"}</p> :
            <p>Your profile details will appear when L&amp;D links your reviewed training needs assessment.</p>}</div>
        <div className="employee-profile-email"><small>Account email</small><strong>{employee.email}</strong></div>
      </section>
      <section className="employee-stats" aria-label="Learning summary">
        <div><strong>{employee.sessions.filter(item => item.attended).length}</strong><span>Trainings attended</span></div>
        <div><strong>{upcoming.length}</strong><span>Upcoming</span></div>
        <div><strong>{certificates.length}</strong><span>Certificates available</span></div>
        <div><strong>{learningNeeded.length}</strong><span>Areas with a recorded gap</span></div>
      </section>
      <section className="employee-section">
        <div className="employee-section-heading"><div><h2>Coming up</h2><p>Sessions linked to your work email.</p></div></div>
        {rsvpError && <p role="alert" className="form-error">{rsvpError}</p>}
        {upcoming.length ? <div className="employee-upcoming-list">{upcoming.map(item => <article key={item.id}>
          <div className="employee-calendar-mark"><span>{new Date(item.date + "T12:00:00").toLocaleDateString("en-PH", { month: "short" }).toUpperCase()}</span><strong>{new Date(item.date + "T12:00:00").getDate()}</strong></div>
          <div className="employee-upcoming-copy"><small>Scheduled for you</small><h3>{item.title}</h3><p>{item.time || "Time not recorded"} <span>·</span> {item.venue || "Venue not recorded"}</p>
            <span className={"employee-status " + (item.rsvp === "Going" ? "attended" : "")}>{item.rsvp === "Going" ? "You’re going" : item.rsvp === "Unable" ? "You can’t attend" : "Please reply"}</span>
            <div className="employee-rsvp-actions"><button className={item.rsvp === "Going" ? "primary" : "secondary"} disabled={rsvpBusy === item.id} onClick={() => void respond(item.id, "Going")}>I can attend</button>
              <button className="secondary" disabled={rsvpBusy === item.id} onClick={() => void respond(item.id, "Unable")}>I can’t attend</button></div>
          </div>
        </article>)}</div> : <p className="employee-empty">No upcoming sessions are linked to your account.</p>}
      </section>
      <section className="employee-section">
        <div className="employee-section-heading"><div><h2>Learning record</h2><p>Training participation and assessment results recorded by L&amp;D.</p></div></div>
        {history.length ? <div className="employee-record-list">{history.map(item => <article key={item.id}>
          <div className="employee-record-copy"><span className={item.attended ? "employee-status attended" : "employee-status"}>{item.attended ? "Attended" : "Not attended"}</span>
            <h3>{item.title}</h3><p>{longDate(item.date)} <span>·</span> {item.venue || "Venue not recorded"}</p>
            {(item.pre || item.post || item.evaluation) && <div className="employee-result-line">
              {item.pre && <span>Pre-test <strong>{item.pre}</strong></span>}{item.post && <span>Post-test <strong>{item.post}</strong></span>}{item.evaluation && <span>Evaluation <strong>{item.evaluation}</strong></span>}
            </div>}
          </div>
          {item.certificate && <button className="secondary" onClick={() => {
            const ok = printCertificate(employee.profile?.name ?? staff.name, { id: item.id, title: item.title, date: item.date,
              time: item.time, venue: item.venue, status: "Approved", participants: 1 });
            if (!ok) window.alert("Allow pop-ups to open your certificate.");
          }}>Open certificate</button>}
        </article>)}</div> : <p className="employee-empty">No completed training records are linked to your account yet.</p>}
      </section>
      <section className="employee-section">
        <div className="employee-section-heading"><div><h2>Competencies and development</h2><p>Reviewed competency information from your training needs assessment.</p></div></div>
        {employee.competencies.length ? <div className="employee-competency-list">{employee.competencies.map(item => <article key={item.category + item.name}>
          <div><small>{item.category}</small><h3>{item.name}</h3></div><span className={item.gap && item.gap > 0 ? "employee-competency-state needs-learning" : "employee-competency-state"}>
            {item.gap === null ? "Assessment incomplete" : item.gap > 0 ? "Development recommended" : "At required level"}</span>
        </article>)}</div> : <p className="employee-empty">Reviewed competency information will appear here when your work email is linked to your assessment.</p>}
        {employee.reviews.length > 0 && <div className="employee-review-history"><h3>Recent supervisor reviews after training</h3>
          {employee.reviews.map((review, index) => <article key={review.name + review.date + index}><span><strong>{review.name}</strong><small>{review.training} · {longDate(review.date)}</small></span>
            <b>{review.rating === "N/A" ? "N/A" : "Rating " + review.rating}</b></article>)}</div>}
      </section>
      <footer className="employee-footnote">Only records connected to your Exedra account email are shown. If a training or assessment is missing, contact the L&amp;D office so staff can check the record.</footer>
    </main>
  </div>;
}
