"use client";
import { useState } from "react";
import type { ITSession, HealthSnapshot } from "./workspace-gate";

export function ITDashboard({ session }: { session: ITSession }) {
  const [health, setHealth] = useState(session.health);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  async function refresh() {
    setChecking(true); setError("");
    try {
      const response = await fetch("/api/health", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Health checks could not be refreshed.");
      setHealth(result as HealthSnapshot);
    } catch (problem) { setError(problem instanceof Error ? problem.message : "Health checks could not be refreshed."); }
    finally { setChecking(false); }
  }
  return <main className="it-shell">
    <header className="it-header"><div><p className="it-kicker">EXEDRA · IT OPERATIONS</p><h1>System health</h1>
      <p>Read-only checks for the Exedra application and saved workspace.</p></div>
      <div className="it-account"><span><b>{session.staff.name}</b><small>IT access</small></span><button className="secondary" onClick={session.logout}>Sign out</button></div>
    </header>
    <section className={"it-status " + (health.status === "Healthy" ? "is-healthy" : "is-attention")} aria-live="polite">
      <span className="it-status-mark" aria-hidden="true">{health.status === "Healthy" ? "✓" : "!"}</span>
      <div><small>OVERALL STATUS</small><h2>{health.status}</h2><p>Last checked {new Date(health.checkedAt).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })}</p></div>
      <button className="secondary" disabled={checking} onClick={() => void refresh()}>{checking ? "Checking…" : "Run checks again"}</button>
    </section>
    {error && <p className="it-error" role="alert">{error}</p>}
    <section className="it-metrics" aria-label="Workspace totals">
      {[ ["Training records", health.records.trainings], ["TNA assessments", health.records.assessments], ["Session records", health.records.sessions], ["Stored files", health.records.files] ].map(([label, value]) =>
        <article key={String(label)}><span>{label}</span><strong>{value}</strong></article>)}
    </section>
    <section className="it-checks"><div className="it-section-heading"><div><h2>What is running well</h2><p>Checks that Exedra can run from this application.</p></div><small>Workspace version {health.version}</small></div>
      {health.checks.map(check => <article key={check.id} className="it-check-row"><span className={check.status === "Healthy" ? "it-check-icon good" : "it-check-icon warn"} aria-hidden="true">{check.status === "Healthy" ? "✓" : "!"}</span>
        <div><h3>{check.label}</h3><p>{check.detail}</p></div><strong className={check.status === "Healthy" ? "it-check-state good" : "it-check-state warn"}>{check.status}</strong>
      </article>)}
    </section>
    <aside className="it-limits"><h2>Monitoring coverage</h2><p>This prototype can check the application process and saved records. It does not yet monitor the hosting provider, network, email delivery, backup jobs, or room devices.</p>
      <ul>{health.limits.map(limit => <li key={limit}>{limit}</li>)}</ul><small>Connect hosting and service monitoring before relying on Exedra for live infrastructure alerts.</small>
    </aside>
  </main>;
}
