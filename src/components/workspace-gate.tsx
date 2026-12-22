"use client";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import type { Staff, WorkspaceData } from "../lib/workspace";
import type { EmployeePortalData } from "../lib/employee";
import { Dialog, DialogHeading } from "./ui/dialog";
import { DropdownMenu } from "./ui/dropdown-menu";

export type WorkspaceSession = { staff: Staff & { role: "Admin" | "L&D" | "HR" }; data: WorkspaceData; version: number; logout: () => void };
export type EmployeeSession = { staff: Staff & { role: "Employee" }; employee: EmployeePortalData; logout: () => void };
export type SystemCheck = { id: string; label: string; status: "Healthy" | "Needs attention"; detail: string };
export type HealthSnapshot = { status: "Healthy" | "Needs attention"; checkedAt: string; version: number; records: { trainings: number; assessments: number; sessions: number; files: number }; checks: SystemCheck[]; limits: string[] };
export type ITSession = { staff: Staff & { role: "IT" }; health: HealthSnapshot; logout: () => void };
export type AppSession = WorkspaceSession | EmployeeSession | ITSession;
export function WorkspaceGate({ children }: { children: (session: AppSession) => ReactNode }) {
  const [session, setSession] = useState<Omit<WorkspaceSession, "logout"> | Omit<EmployeeSession, "logout"> | Omit<ITSession, "logout"> | null>(null);
  const [mode, setMode] = useState<"loading" | "setup" | "login">("loading");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function load() {
    try {
      const response = await fetch("/api/session", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "The workspace could not be opened. Please try again.");
      if (result.staff) {
        if (result.staff.role === "Employee") {
          const employee = await fetch("/api/employee", { cache: "no-store" });
          if (!employee.ok) throw new Error();
          setSession({ staff: result.staff, employee: await employee.json() });
          return;
        }
        if (result.staff.role === "IT") {
          const health = await fetch("/api/health", { cache: "no-store" });
          if (!health.ok) throw new Error();
          setSession({ staff: result.staff, health: await health.json() });
          return;
        }
        const workspace = await fetch("/api/workspace", { cache: "no-store" });
        if (!workspace.ok) throw new Error();
        setSession({ staff: result.staff, ...await workspace.json() });
      } else setMode(result.setup ? "setup" : "login");
    } catch (problem) { setError(problem instanceof Error ? problem.message : "The workspace could not be opened. Please try again."); setMode("login"); }
  }
  useEffect(() => { void Promise.resolve().then(load); }, []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/session", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: mode, name: form.get("name"), email: form.get("email"), password: form.get("password") }) });
      const result = await response.json();
      if (!response.ok) { setError(result.error || "Sign in failed."); return; }
      await load();
    } catch { setError("Connection failed. Please try again."); } finally { setBusy(false); }
  }
  async function logout() {
    try {
      const response = await fetch("/api/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) });
      if (!response.ok) throw new Error();
      setSession(null); setMode("login"); setError("");
    } catch { setError("Sign out failed. Please try again."); }
  }
  if (session) return <>{error && <p role="alert" className="feedback">{error}</p>}{children({ ...session, logout: () => { void logout(); } })}</>;
  return <main className="auth-screen"><section className="auth-shell">
    <aside className="auth-brand-panel">
      <div className="auth-brand"><Image src="/lto-seal.png" alt="" width={58} height={58} priority/><span><strong>Exedra</strong><small>Learning &amp; Development</small></span></div>
      <div className="auth-brand-copy"><p>LAND TRANSPORTATION OFFICE</p><h2>Learning work,<br/>kept in one place.</h2>
        <span>Plan training, prepare sessions, and keep staff learning records together.</span></div>
      <small className="auth-brand-foot">STAFF WORKSPACE · PHILIPPINES</small>
    </aside>
    <section className="auth-card" aria-labelledby="auth-title">
      <p className="auth-kicker">{mode === "setup" ? "FIRST-TIME SETUP" : "STAFF & IT ACCESS"}</p>
      <h1 id="auth-title">{mode === "setup" ? "Set up Exedra" : "Welcome back"}</h1>
      <p className="auth-description">{mode === "setup" ? "Create the first administrator account for this workspace." : "Sign in with your work account to continue."}</p>
      {mode === "loading" ? <p role="status">Opening workspace…</p> : <form onSubmit={submit}>
      {mode === "setup" && <label className="field-label">Full name<input name="name" required maxLength={100} autoComplete="name"/></label>}
      <label className="field-label">Work email<input name="email" type="email" required autoComplete="username"/></label>
      <label className="field-label">Password<input name="password" type="password" required minLength={mode === "setup" ? 12 : undefined} autoComplete={mode === "setup" ? "new-password" : "current-password"}/></label>
      {mode === "setup" && <small>Use at least 12 characters.</small>}
      {error && <p role="alert" className="form-error">{error}</p>}
      <button className="primary" disabled={busy}>{busy ? "Please wait…" : mode === "setup" ? "Create administrator account" : "Sign in"}</button>
      </form>}
      <p className="auth-help">Having trouble signing in? Contact your Exedra administrator.</p>
    </section>
  </section></main>;
}

export function StaffManager() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [role, setRole] = useState("L&D");
  const [staff, setStaff] = useState<Staff[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function refresh() {
    const response = await fetch("/api/staff", { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load staff accounts.");
    setStaff((await response.json()).staff);
  }
  async function show() { dialog.current?.showModal(); setError(""); try { await refresh(); } catch { setError("Could not load staff accounts."); } }
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = event.currentTarget; const values = new FormData(form);
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/staff", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(values)) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      form.reset(); await refresh();
    } catch (error) { setError(error instanceof Error ? error.message : "Could not create account."); } finally { setBusy(false); }
  }
  return <><button className="secondary" onClick={() => { void show(); }}>Staff accounts</button>
    <Dialog dialogRef={dialog} onClose={() => setError("")}><div className="dialog-form">
      <DialogHeading icon="ID" title="Accounts" description="Create accounts for L&D, HR, administrators, and employees."/>
      <div className="dialog-body">
      <ul className="staff-list">{staff.map(s => <li key={s.id}><strong>{s.name}</strong><small>{s.email} · {s.role}</small></li>)}</ul>
      <form className="staff-form" onSubmit={add}>
        <h3>Create an account</h3>
        <label className="field-label">Full name<input name="name" required/></label>
        <label className="field-label">Work email<input name="email" type="email" required/></label>
        <label className="field-label">Temporary password<input name="password" type="password" minLength={12} required autoComplete="new-password"/></label>
        <DropdownMenu variant="select" label="Role" name="role" value={role} onChange={setRole}
          options={["L&D", "HR", "Admin", "IT", "Employee"].map(v => ({ value: v, label: v === "Employee" ? "Employee / learner" : v }))}/>
        <button className="primary" disabled={busy}>Create account</button>
        {error && <p role="alert" className="form-error">{error}</p>}
      </form></div>
    </div></Dialog>
  </>;
}

