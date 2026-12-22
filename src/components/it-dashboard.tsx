"use client";
import { useCallback, useState, type FormEvent } from "react";
import type { Staff, StaffRole } from "../lib/workspace";
import type { ITSession, HealthSnapshot } from "./workspace-gate";
import { DropdownMenu } from "./ui/dropdown-menu";

type AuditEntry = { id: number; staffId: number; name: string; email: string; action: string; date: string };
type AdminData = { staff: Staff[]; audit: AuditEntry[]; hasMore: boolean };
type Section = "Health" | "Accounts" | "Audit log";

export function ITDashboard({ session }: { session: ITSession }) {
  const [health, setHealth] = useState(session.health);
  const [adminData, setAdminData] = useState<AdminData | null>(null);
  const [section, setSection] = useState<Section>("Health");
  const [checking, setChecking] = useState(false);
  const [resetTarget, setResetTarget] = useState<Staff | null>(null);
  const [creating, setCreating] = useState(false);
  const [newRole, setNewRole] = useState("L&D");
  const [accountQuery, setAccountQuery] = useState("");
  const [accountRole, setAccountRole] = useState("All roles");
  const [auditQuery, setAuditQuery] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const loadAdminData = useCallback(async (append = false, before?: number) => {
    try {
      const response = await fetch("/api/it" + (before ? "?before=" + before : ""), { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "IT records could not be loaded.");
      setAdminData(current => append && current ? { ...result, audit: [...current.audit, ...result.audit] } as AdminData : result as AdminData);
    } catch (problem) { setError(problem instanceof Error ? problem.message : "IT records could not be loaded."); }
  }, []);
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
  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!resetTarget) return;
    const values = new FormData(event.currentTarget);
    if (values.get("password") !== values.get("confirmPassword")) { setError("The passwords do not match."); return; }
    setError("");
    try {
      const response = await fetch("/api/it", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset-password", staffId: resetTarget.id, password: values.get("password") }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Password could not be reset.");
      setNotice(`Password reset for ${resetTarget.name}. Their active sessions were signed out.`); setResetTarget(null);
      await loadAdminData();
    } catch (problem) { setError(problem instanceof Error ? problem.message : "Password could not be reset."); }
  }
  async function createAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    const values = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/it", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create-account", name: values.get("name"), email: values.get("email"), password: values.get("password"), role: values.get("role") }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Account could not be created.");
      setCreating(false); setNotice(`Account created for ${result.staff.name}.`); await loadAdminData();
    } catch (problem) { setError(problem instanceof Error ? problem.message : "Account could not be created."); }
  }
  const accountRoles: StaffRole[] = ["Admin", "IT", "L&D", "HR", "Employee"];
  const filteredAccounts = (adminData?.staff ?? []).filter(account =>
    (accountRole === "All roles" || account.role === accountRole) &&
    `${account.name} ${account.email} ${account.role}`.toLowerCase().includes(accountQuery.trim().toLowerCase()));
  const filteredAudit = (adminData?.audit ?? []).filter(entry =>
    `${entry.name} ${entry.email} ${entry.action} ${entry.date}`.toLowerCase().includes(auditQuery.trim().toLowerCase()));
  function downloadAudit() {
    if (!adminData?.audit.length) return;
    const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
    const csv = [["Date", "Staff member", "Work email", "Action"], ...adminData.audit.map(entry => [entry.date, entry.name || "Former account", entry.email, entry.action])]
      .map(row => row.map(quote).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url; link.download = `exedra-activity-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click(); URL.revokeObjectURL(url);
  }
  return <main className="it-shell">
    <header className="it-header"><div><p className="it-kicker">EXEDRA / OPERATIONS</p><h1>Technology services</h1>
      <p>System checks, staff access and recorded changes.</p></div>
      <div className="it-account"><span><b>{session.staff.name}</b><small>IT access</small></span><button className="secondary" onClick={session.logout}>Sign out</button></div>
    </header>
    <div className="it-workspace"><nav className="it-nav" aria-label="IT controls"><p>CONTROL AREAS</p>{(["Health", "Accounts", "Audit log"] as const).map((item, index) => <button key={item} aria-current={section === item ? "page" : undefined}
      className={section === item ? "active" : ""} onClick={() => { setSection(item); setError(""); setNotice(""); if (item !== "Health" && !adminData) void loadAdminData(); }}>
        <i>0{index + 1}</i><span>{item}<small>{item === "Health" ? "Live checks" : item === "Accounts" ? "Staff access" : "Recorded changes"}</small></span>
        {item === "Audit log" && adminData && <em>{adminData.audit.length}</em>}</button>)}</nav>
    <div className="it-main">
    {error && <p className="it-error" role="alert">{error}</p>}{notice && <p className="it-notice" role="status">{notice}</p>}
    {section === "Health" && <>
      <section className={"it-status " + (health.status === "Healthy" ? "is-healthy" : "is-attention")} aria-live="polite">
        <span className="it-status-mark" aria-hidden="true">{health.status === "Healthy" ? "✓" : "!"}</span>
        <div><small>OVERALL STATUS</small><h2>{health.status}</h2><p>Last checked {new Date(health.checkedAt).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })}</p></div>
        <button className="secondary" disabled={checking} onClick={() => void refresh()}>{checking ? "Checking…" : "Run checks again"}</button>
      </section>
      <section className="it-metrics" aria-label="Live workspace totals">
        {[ ["Training records", health.records.trainings], ["TNA assessments", health.records.assessments], ["Session records", health.records.sessions], ["Stored files", health.records.files] ].map(([label, value]) =>
          <article key={String(label)}><span>{label}</span><strong>{value}</strong></article>)}
      </section>
      <section className="it-checks"><div className="it-section-heading"><div><h2>System checks</h2><p>Current checks Exedra can run from this application.</p></div><small>Workspace version {health.version}</small></div>
        {health.checks.map(check => <article key={check.id} className="it-check-row"><span className={check.status === "Healthy" ? "it-check-icon good" : "it-check-icon warn"} aria-hidden="true">{check.status === "Healthy" ? "✓" : "!"}</span>
          <div><h3>{check.label}</h3><p>{check.detail}</p></div><strong className={check.status === "Healthy" ? "it-check-state good" : "it-check-state warn"}>{check.status}</strong>
        </article>)}
      </section>
      <aside className="it-limits"><h2>Connected monitoring</h2><p>Hosting, network, backup jobs, email delivery and room devices need their service connections before Exedra can report their status.</p></aside>
    </>}
    {section === "Accounts" && <section className="it-directory">
      <div className="it-directory-head"><div><p className="it-kicker">IDENTITY & ACCESS</p><h2>Staff directory</h2><p>Find a staff account, confirm its access role, or help someone regain access.</p></div>
        <button className="primary" onClick={() => { setNewRole("L&D"); setCreating(true); }}>＋ <span>Add staff account</span></button></div>
      <div className="it-role-summary" aria-label="Accounts by role"><div className="it-role-total"><strong>{adminData?.staff.length ?? "—"}</strong><span>accounts in Exedra</span></div>
        {accountRoles.map((role, index) => <button type="button" className={`it-role-count${accountRole === role ? " selected" : ""}`} aria-pressed={accountRole === role} key={role} onClick={() => setAccountRole(current => current === role ? "All roles" : role)}><i className={`role-mark mark-${index}`} aria-hidden="true"/><span>{role}</span><strong>{adminData?.staff.filter(account => account.role === role).length ?? "—"}</strong></button>)}</div>
      <div className="it-directory-body"><div className="it-directory-tools"><label className="it-account-search"><span>Find a staff account</span><div><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.4"/><path d="m16 16 4.3 4.3"/></svg><input type="search" value={accountQuery} onChange={event => setAccountQuery(event.target.value)} placeholder="Name or work email"/></div></label>
        <DropdownMenu variant="select" label="Role" value={accountRole} onChange={setAccountRole} options={[{ value: "All roles", label: "All roles" }, ...accountRoles.map(role => ({ value: role, label: role }))]}/>
        <p aria-live="polite">{adminData ? `${filteredAccounts.length} of ${adminData.staff.length} accounts` : "Loading accounts…"}</p></div>
        {!adminData ? <p className="it-empty">Loading staff accounts…</p> : filteredAccounts.length ? <div className="it-directory-table-wrap"><table className="it-directory-table"><thead><tr><th scope="col">Staff member</th><th scope="col">Access role</th><th scope="col">Account security</th></tr></thead><tbody>{filteredAccounts.map(account => <tr key={account.id}>
          <td><div className="it-person"><span className="it-account-avatar">{account.name.split(/\s+/).map(part => part[0]).slice(0, 2).join("").toUpperCase()}</span><span><strong>{account.name}{account.id === session.staff.id && <small className="it-you">You</small>}</strong><small>{account.email}</small></span></div></td>
          <td><span className={`it-role-pill role-${account.role.toLowerCase().replace(/[^a-z]+/g, "-")}`}>{account.role}</span></td>
          <td><button className="it-security-action" onClick={() => { setResetTarget(account); setError(""); }}><span>{account.id === session.staff.id ? "Change your password" : "Reset password"}</span><span aria-hidden="true">↗</span></button></td>
        </tr>)}</tbody></table></div> : <div className="it-directory-empty"><span aria-hidden="true">⌕</span><h3>No matching accounts</h3><p>Try a different name, email address, or role.</p><button className="secondary" onClick={() => { setAccountQuery(""); setAccountRole("All roles"); }}>Clear filters</button></div>}</div>
      <div className="it-directory-foot"><span><i aria-hidden="true"/>Account records come from the Exedra staff directory.</span><span>Passwords are never shown here.</span></div>
    </section>}
    {section === "Audit log" && <section className="it-audit-workspace"><div className="it-audit-intro"><div><p className="it-kicker">ACCOUNTABILITY / RECORD</p><h2>Activity history</h2><p>Review who changed Exedra and when. Newest activity appears first.</p></div><button className="secondary" onClick={() => void loadAdminData()}>Refresh activity</button></div>
      {!adminData ? <p className="it-empty">Loading activity…</p> : adminData.audit.length ? <><div className="it-audit-tools"><label className="it-account-search"><span>Search activity</span><div><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.4"/><path d="m16 16 4.3 4.3"/></svg><input type="search" value={auditQuery} onChange={event => setAuditQuery(event.target.value)} placeholder="Name, email, or action"/></div></label><span className="it-audit-count" aria-live="polite">{filteredAudit.length} of {adminData.audit.length} loaded records</span><button className="secondary" onClick={downloadAudit}>Download loaded records</button></div>
      <div className="it-audit-list">{filteredAudit.map(entry => <article key={entry.id}>
        <time dateTime={entry.date}>{new Date(entry.date).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" })}</time>
        <div><strong>{entry.name || "Former account"}</strong><small>{entry.email}</small></div><p>{entry.action}</p>
      </article>)}</div>{filteredAudit.length === 0 && <p className="it-empty">No activity matches that search. Clear the search and try again.</p>}
      {adminData.hasMore && <button className="it-load-more secondary" onClick={() => void loadAdminData(true, adminData.audit.at(-1)?.id)}>Load older activity</button>}
      <p className="it-audit-export-note">Downloads include the activity records currently loaded on this page. Load older activity first to include earlier records.</p></> : <p className="it-empty">No activity has been recorded yet.</p>}</section>}
    </div></div>
    {resetTarget && <div className="it-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setResetTarget(null); }}>
      <form className="it-reset-dialog" onSubmit={resetPassword}><button type="button" className="it-modal-close" aria-label="Close" onClick={() => setResetTarget(null)}>×</button>
        <p className="it-kicker">ACCOUNT SECURITY</p><h2>{resetTarget.id === session.staff.id ? "Change password" : "Reset password"}</h2>
        <p>{resetTarget.id === session.staff.id ? "Choose a new password for your account." : `For ${resetTarget.name}. Their current password will not be shown.`}</p>
        <label>New temporary password<input name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password"/></label>
        <label>Confirm password<input name="confirmPassword" type="password" required minLength={12} maxLength={128} autoComplete="new-password"/></label>
        <small>Use 12 to 128 characters. {resetTarget.id === session.staff.id ? "Other active sessions will be signed out." : "The account’s active sessions will be signed out."}</small>
        <footer><button type="button" className="secondary" onClick={() => setResetTarget(null)}>Cancel</button><button className="primary">Reset password</button></footer>
      </form>
    </div>}
    {creating && <div className="it-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setCreating(false); }}>
      <form className="it-reset-dialog" onSubmit={createAccount}><button type="button" className="it-modal-close" aria-label="Close" onClick={() => setCreating(false)}>×</button>
        <p className="it-kicker">STAFF DIRECTORY</p><h2>Create account</h2><p>Add a staff or employee account to Exedra.</p>
        <label>Full name<input name="name" required maxLength={100}/></label><label>Work email<input name="email" type="email" required maxLength={254}/></label>
        <DropdownMenu variant="select" label="Role" name="role" value={newRole} onChange={setNewRole}
          options={["L&D", "HR", "Admin", "IT", "Employee"].map(role => ({ value: role, label: role === "Employee" ? "Employee / learner" : role }))}/>
        <label>Temporary password<input name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password"/></label>
        <small>Use 12 to 128 characters. Share the temporary password through your approved secure channel.</small>
        <footer><button type="button" className="secondary" onClick={() => setCreating(false)}>Cancel</button><button className="primary">Create account</button></footer>
      </form>
    </div>}
  </main>;
}
