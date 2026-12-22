"use client";
import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";
import { DropdownMenu } from "../components/ui/dropdown-menu";
import { DatePicker } from "../components/ui/date-picker";
import { Dialog, DialogHeading } from "../components/ui/dialog";
import { TrainingCalendar } from "../components/training-calendar";
import { TrainingNeeds } from "../components/training-needs";
import { AnnualPlans } from "../components/annual-plans";
import { PlanningCalendar } from "../components/planning-calendar";
import { ProjectProfiles, profileFunding } from "../components/project-profiles";
import { Operations } from "../components/operations";
import { EmployeePortal } from "../components/employee-portal";
import { ActivityReport } from "../components/activity-report";
import { ITDashboard } from "../components/it-dashboard";
import { WorkspaceGate, StaffManager, type EmployeeSession, type ITSession, type WorkspaceSession } from "../components/workspace-gate";
import { useWorkspaceSave } from "../components/use-workspace-save";
import { downloadFile, storeFile, newRecordId, implementationChecklist, seminarForTraining, type ProjectProfile, type WorkspaceData } from "../lib/workspace";
import { planStatus, type CriticalActivity } from "../lib/annual-plan";
import type { Training } from "../lib/training";
type IconName = "grid" | "calendar" | "book" | "check" | "file" | "users" | "pin" | "clock" | "arrow" | "plus" | "chevron" | "more" | "close" | "search";
const paths: Record<IconName, React.ReactNode> = {
  grid: <><rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></>,
  book: <><path d="M12 6c-3-3-6-3-9-2v14c4-1 6 0 9 3 3-3 5-4 9-3V4c-3-1-6-1-9 2Zm0 0v15"/></>,
  check: <><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2m-7 9 3 3 5-6"/></>,
  file: <><path d="M6 3h8l5 5v13H6zM14 3v6h5M9 13h7m-7 4h5"/></>,
  users: <><circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2m1-15a3 3 0 0 1 0 6m2 3a6 6 0 0 1 3 6"/></>,
  pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  chevron: <path d="m9 6 6 6-6 6"/>,
  more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
};
function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function dateParts(date: string) {
  const d = new Date(date + "T12:00:00");
  return { month: d.toLocaleDateString("en-PH", { month: "short" }).toUpperCase(), day: String(d.getDate()).padStart(2, "0"), full: d.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }) };
}
function timeMinutes(value: string) {
  const matches = [...value.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/gi)];
  if (matches.length < 2) return null;
  return matches.slice(0, 2).map(match => {
    let hour = Number(match[1]) % 12;
    if (match[3].toUpperCase() === "PM") hour += 12;
    return hour * 60 + Number(match[2] || "0");
  }) as [number, number];
}
function venueTimeConflict(trainings: Training[], venue: string, date: string, time: string) {
  const proposed = timeMinutes(time);
  return trainings.find(t => {
    if (t.date !== date || t.venue.trim().toLowerCase() !== venue.trim().toLowerCase() || t.status === "Draft") return false;
    const existing = timeMinutes(t.time);
    return !proposed || !existing || (proposed[0] < existing[1] && proposed[1] > existing[0]);
  });
}
function Status({ status }: { status: Training["status"] }) {
  return <span className={"status " + status.toLowerCase()}><i />{status}</span>;
}
function TrainingDirectory({ items, onOpen }: { items: Training[]; onOpen: (id: number) => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"All" | Training["status"]>("All");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const detailPanel = useRef<HTMLElement>(null);
  const term = query.trim().toLowerCase();
  const visible = items.filter(t =>
    (filter === "All" || t.status === filter) &&
    (!term || (t.title + " " + t.venue).toLowerCase().includes(term))
  );
  const current = visible.find(t => t.id === selectedId) ?? visible[0];
  function selectTraining(id: number) {
    setSelectedId(id);
    if (window.matchMedia("(max-width: 760px)").matches) {
      detailPanel.current?.focus({ preventScroll: true });
      detailPanel.current?.scrollIntoView({ block: "nearest" });
    }
  }
  return <section className="training-browser" aria-label="Training records">
    <div className="browser-list">
      <div className="browser-tools">
        <div className="browser-list-heading"><h2>Training records</h2><span>{visible.length} of {items.length}</span></div>
        <label className="browser-search"><Icon name="search" size={18}/><span className="sr-only">Search by training or venue</span>
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search trainings"/>
        </label>
        <div className="browser-filter">
          <DropdownMenu variant="select" label="Status" value={filter} onChange={v => setFilter(v as typeof filter)}
            options={["All", "Approved", "Pending", "Draft"].map(v => ({ value: v, label: v === "All" ? "All statuses" : v }))}/>
        </div>
      </div>
      <div className="browser-records">
        {visible.map(t => <button key={t.id} className={"browser-record" + (current?.id === t.id ? " is-selected" : "")} aria-pressed={current?.id === t.id} onClick={() => selectTraining(t.id)}>
          <span className="record-date">{dateParts(t.date).full}</span>
          <strong>{t.title}</strong>
          <span className="record-meta"><span className="record-venue">{t.venue}</span><Status status={t.status}/></span>
        </button>)}
        {!visible.length && <div className="directory-empty"><p>No trainings match your search or filter.</p><button className="text-action" onClick={() => { setQuery(""); setFilter("All"); }}>Clear search and filter</button></div>}
      </div>
    </div>
    <section className="browser-detail" ref={detailPanel} tabIndex={-1} aria-label="Selected training">
      {current ? <div className="detail-content" key={current.id}>
        <div className="detail-banner">
          <div className="detail-topline"><span>Training details</span><Status status={current.status}/></div>
          <div className="detail-title-row">
            <div className="detail-date" aria-label={dateParts(current.date).full}>
              <span>{dateParts(current.date).month}</span><strong>{dateParts(current.date).day}</strong><small>{current.date.slice(0, 4)}</small>
            </div>
            <h2>{current.title}</h2>
          </div>
        </div>
        <div className="detail-body">
          <h3>Session information</h3>
          <dl className="detail-facts">
            <div><dt><Icon name="clock" size={18}/>Time</dt><dd>{current.time}</dd></div>
            <div><dt><Icon name="pin" size={18}/>Venue</dt><dd>{current.venue}</dd></div>
            <div><dt><Icon name="users" size={18}/>Participants</dt><dd>{current.participants}</dd></div>
          </dl>
          <div className="detail-action">
            <button className="primary" onClick={() => onOpen(current.id)}>{current.status === "Pending" ? "Review proposal" : "Open training record"} <Icon name="arrow" size={18}/></button>
          </div>
        </div>
      </div> : <p className="empty">Select a training to see its details.</p>}
    </section>
  </section>;
}


const nav: { label: string; icon: IconName }[] = [
  { label: "Overview", icon: "grid" }, { label: "Trainings", icon: "book" },
  { label: "Calendar", icon: "calendar" }, { label: "Training needs", icon: "check" },
  { label: "Annual plans", icon: "file" }, { label: "Project profiles", icon: "file" },
];
const extras = ["Training work", "Implementation plans", "Learning application plans", "Speakers", "Attendance", "Assessments", "Certificates & reports", "Activity report", "Room controls"];
const hrPages = ["Overview", "Trainings", "Training needs", "Learning application plans", "Attendance", "Assessments", "Certificates & reports", "Activity report"];
const ldPages = ["Overview", "Trainings", "Calendar", "Training needs", "Annual plans", "Project profiles", ...extras.filter(p => p !== "Learning application plans")];
const operationPages = ["Training work", "Implementation plans", "Learning application plans", "Speakers", "Attendance", "Assessments", "Certificates & reports", "Room controls"];
export default function Home() { return <WorkspaceGate>{session => session.staff.role === "Employee" ?
  <EmployeePortal session={session as EmployeeSession}/> : session.staff.role === "IT" ? <ITDashboard session={session as ITSession}/> : <Workspace session={session as WorkspaceSession}/>}</WorkspaceGate>; }
function Workspace({ session }: { session: WorkspaceSession }) {
  const [data, setData] = useState(session.data);
  const save = useWorkspaceSave(data, session.version);
  const update = (patch: Partial<WorkspaceData>) => setData(old => ({ ...old, ...patch }));
  const [page, setPage] = useState("Overview");
  const [activeTrainingId, setActiveTrainingId] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [calendarView, setCalendarView] = useState<"planning" | "sessions">("planning");
  const [year, setYear] = useState(2027);
  const [calendarDate, setCalendarDate] = useState("");
  const [modal, setModal] = useState<"detail" | "upload" | "document" | "schedule" | null>(null);
  const [selected, setSelected] = useState<number>(0);
  const [profile, setProfile] = useState<ProjectProfile | null>(null);
  const [date, setDate] = useState("");
  const [sessionTime, setSessionTime] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const allowed = session.staff.role === "Admin" ? ["Overview", ...nav.slice(1).map(n => n.label), ...extras] : session.staff.role === "HR" ? hrPages : ldPages;
  function go(label: string) { if (!allowed.includes(label)) return; setPage(label); setMobileNav(false); }
  function open(kind: NonNullable<typeof modal>, id = 0, p?: ProjectProfile) {
    setSelected(id); setProfile(p ?? null); setDate(p?.date ?? ""); setSessionTime(""); setError(""); setModal(kind); dialog.current?.showModal();
  }
  const current = data.trainings.find(t => t.id === selected);
  const doc = data.documents.find(d => d.id === selected);
  const scheduleConflict = profile && date && sessionTime.trim() ? venueTimeConflict(data.trainings, profile.venue, date, sessionTime) : undefined;
  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget); const file = form.get("file");
    if (!(file instanceof File) || !file.size || file.size > 5 * 1024 * 1024) { setError("Choose a Word or PDF file up to 5 MB."); return; }
    const type = String(form.get("type"));
    setBusy(true);
    try {
      const stored = await storeFile(file);
      const template = type === "Training Needs Assessment" ? { short: "TNA · Annex A", description: "Employee and supervisor assessment." } :
        type === "Annual Training Interventions Plan" ? { short: "ATIP · Annex B", description: "Annual training interventions and signatures." } :
        { short: "Planning document", description: "Supporting workspace document." };
      update({ documents: [{ id: newRecordId(), name: type, ...template, period: "Uploaded file", status: "For review", file: stored }, ...data.documents] });
      dialog.current?.close();
    } catch { setError("The file could not be read."); } finally { setBusy(false); }
  }
  function schedule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!profile || !date) { setError("Choose a session date."); return; }
    if (!profileFunding(profile, data.annualPlans).eligible || data.trainings.some(t => t.profileId === profile.id)) { setError("This profile is not ready for scheduling."); return; }
    const proposedTime = sessionTime.trim();
    const proposedRange = timeMinutes(proposedTime);
    if (!proposedRange || proposedRange[1] <= proposedRange[0]) {
      setError("Enter a time range such as 9:00 AM – 12:00 PM."); return;
    }
    const conflict = venueTimeConflict(data.trainings, profile.venue, date, proposedTime);
    if (conflict) { setError("This venue is already booked for " + conflict.title + " at that time. Choose another time or venue."); return; }
    const training: Training = { id: newRecordId(), profileId: profile.id, title: profile.title, date, venue: profile.venue,
      time: proposedTime, status: "Approved", participants: profile.participants, nomineeAssessmentIds: profile.nomineeAssessmentIds?.slice() };
    update({ trainings: [...data.trainings, training], seminars: [...data.seminars, seminarForTraining(training, data.assessments)] });
    dialog.current?.close(); go("Trainings");
  }
  async function logout() {
    if (await save.flush()) session.logout();
  }
  const sorted = [...data.trainings].sort((a, b) => a.date.localeCompare(b.date));
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" });
  const upcoming = sorted.filter(t => t.status === "Approved" && t.date >= today);
  const docs = (name: string) => data.documents.filter(d => d.name === name);
  const tasks: { title: string; description: string; page: string; count: number }[] = [
    { title: "Review training needs", description: "Assessments waiting for review", page: "Training needs", count: data.assessments.filter(a => a.status === "For review").length },
    { title: "Consolidate calendar proposals", description: "Proposals still being prepared", page: "Calendar", count: data.proposals.filter(p => p.status === "Proposed").length },
    { title: "Review annual plans", description: "Plans awaiting signatures", page: "Annual plans", count: data.annualPlans.filter(p => planStatus(p) === "Awaiting signature").length },
    { title: "Prepare project profiles", description: "Draft profiles requiring attention", page: "Project profiles", count: data.profiles.filter(p => p.status === "Draft").length },
    { title: "Check training replies", description: "Participants who have not responded yet", page: "Attendance", count: data.seminars
      .filter(record => data.trainings.some(training => training.id === record.trainingId && training.status === "Approved" && training.date >= today))
      .reduce((count, record) => count + record.participants.filter(person => person.email && (person.rsvp ?? "Pending") === "Pending").length, 0) },
    { title: "Complete implementation tasks", description: "Open sessions with work to complete", page: "Training work", count:
      data.seminars.reduce((n, s) => n + s.tasks.filter(t => !t.done).length, 0) +
      data.trainings.filter(t => t.status === "Approved" && !data.seminars.some(s => s.trainingId === t.id)).length * implementationChecklist.length },
    { title: "Follow up learning plans", description: "Agreed plans due for follow-up", page: "Learning application plans", count: data.applications.filter(a => a.status === "Agreed" && a.followUp <= today).length },
    { title: "Check training rooms", description: "Rooms waiting for a readiness check", page: "Room controls", count: data.rooms.filter(r => !r.checked).length },
    { title: "Complete speaker details", description: "Resource speakers without contact information", page: "Speakers", count: data.speakers.filter(s => !s.contact).length },
  ].filter(t => allowed.includes(t.page));
  return <div className={"app" + (page === "Overview" ? " home-view" : "")}>
    <header className="site-header"><div className="header-inner">
      <button className="brand" onClick={() => go("Overview")} aria-label="Exedra overview">
        <Image src="/lto-seal.png" alt="Land Transportation Office seal" width={52} height={52} priority/>
        <span><strong>Exedra</strong><small>Learning &amp; Development</small></span>
      </button>
      <div className="header-actions"><div className="account"><span className="avatar">{session.staff.name.slice(0, 2).toUpperCase()}</span>
        <span><b>{session.staff.name}</b><small>{session.staff.role} workspace</small></span></div>
        <button className="secondary" onClick={logout}>Sign out</button></div>
    </div><div className="nav-border">
      <button className="mobile-nav-toggle" aria-expanded={mobileNav} onClick={() => setMobileNav(!mobileNav)}><Icon name="grid" size={18}/>Navigation <span>{page}</span></button>
      <nav className={mobileNav ? "nav-inner mobile-open" : "nav-inner"} aria-label="Main navigation">
        {nav.filter(n => allowed.includes(n.label)).map(n => <button key={n.label} className={page === n.label ? "nav-link active" : "nav-link"} aria-current={page === n.label ? "page" : undefined} onClick={() => go(n.label)}><Icon name={n.icon} size={18}/>{n.label}</button>)}
        <div className="more-wrap"><DropdownMenu variant="actions" label="More" icon={<Icon name="more" size={19}/>}
          triggerClassName={extras.includes(page) ? "nav-link active" : "nav-link"} options={extras.filter(p => allowed.includes(p)).map(p => ({ value: p, label: p }))} onChange={go}/></div>
      </nav>
    </div></header>
    <main className="main-content">
      <div className="save-indicator" role="status">{save.status === "Saved" ? "All changes saved" : save.status === "Saving" ? "Saving changes…" : save.status === "Conflict" ? "Another staff member updated this workspace. Your changes are still on this screen." : "Changes could not be saved."}
        {save.status === "Error" && <button className="text-action" onClick={save.retry}>Retry</button>}
        {save.status === "Conflict" && <button className="text-action" onClick={() => { if (window.confirm("Reload the latest saved workspace? Unsaved changes on this screen will be lost.")) window.location.reload(); }}>Reload saved workspace</button>}</div>
      {page === "Overview" ? <>
        <div className="page-heading"><div><p className="home-kicker">{session.staff.role} workspace</p><h1>Today’s work</h1><p className="intro">Review what needs attention and continue your work.</p></div>
          {session.staff.role === "Admin" && <StaffManager/>}</div>
        <div className="overview-grid"><section className="work-panel"><div className="work-heading"><div><h2>Work queue</h2><p>Items that need your attention.</p></div></div>
          {tasks.filter(t => t.count > 0).map(t => <button className="queue-row" key={t.page} onClick={() => { if (t.page === "Calendar") setCalendarView("planning"); go(t.page); }}>
            <span><strong>{t.title}</strong><small>{t.description}</small></span><span className="queue-end"><b>{t.count}</b><Icon name="arrow" size={20}/></span>
          </button>)}
          {!tasks.some(t => t.count > 0) && <div className="work-empty">No outstanding items in your work queue.</div>}
        </section>
        <section className="work-panel"><div className="work-heading"><div><h2>Training schedule</h2><p>Scheduled sessions in date order.</p></div><button className="secondary" onClick={() => go("Trainings")}>View trainings</button></div>
          {upcoming.slice(0, 3).map(t => <button className="queue-row" key={t.id} onClick={() => open("detail", t.id)}><span><strong>{t.title}</strong><small>{dateParts(t.date).full} · {t.venue}</small></span><Status status={t.status}/></button>)}
          {!upcoming.length && <p className="work-empty">No upcoming sessions scheduled.</p>}
        </section></div>
      </> : page === "Training needs" ? <TrainingNeeds assessments={data.assessments} onChange={v => update({ assessments: v })} trainings={data.trainings} seminars={data.seminars} reviewer={session.staff.name} documents={docs("Training Needs Assessment")} onDocument={id => open("document", id)} onUpload={() => open("upload", 1)}/> :
      page === "Annual plans" ? <AnnualPlans plans={data.annualPlans} onChange={v => update({ annualPlans: v })} proposals={data.proposals} profiles={data.profiles} initialYear={year}
        onCalendar={y => { setYear(y); setCalendarView("planning"); go("Calendar"); }} documents={docs("Annual Training Interventions Plan")} onDocument={id => open("document", id)} onUpload={() => open("upload", 3)}/> :
      page === "Calendar" ? <>
        <div className="page-heading"><div><h1>Calendar</h1><p className="intro">Review proposed interventions and scheduled sessions.</p></div></div>
        <div className="calendar-view-switch"><button aria-pressed={calendarView === "planning"} onClick={() => setCalendarView("planning")}>Planning calendar</button>
          <button aria-pressed={calendarView === "sessions"} onClick={() => setCalendarView("sessions")}>Session schedule</button></div>
        {calendarView === "planning" ? <PlanningCalendar proposals={data.proposals} onChange={v => update({ proposals: v })} assessments={data.assessments} initialYear={year}
          activities={data.activities} onActivities={(v: CriticalActivity[]) => update({ activities: v })} documents={docs("Indicative L&D Calendar")}
          onDocument={id => open("document", id)} onUpload={() => open("upload", 2)} onPlans={y => { setYear(y); go("Annual plans"); }}
          lockedIds={data.annualPlans.flatMap(p => p.interventions.flatMap(i => i.proposalIds ?? (i.proposalId ? [i.proposalId] : [])))}/> :
          <TrainingCalendar key={calendarDate + sorted.length} initialDate={calendarDate} items={sorted} onOpen={id => open("detail", id)} documents={docs("Indicative L&D Calendar")}
            onDocument={id => open("document", id)} onUpload={() => open("upload", 2)}/>}
      </> : page === "Trainings" ? <>
        <div className="page-heading"><div><h1>Trainings</h1><p className="intro">Find sessions and review their details.</p></div>
          {allowed.includes("Project profiles") && <button className="primary" onClick={() => go("Project profiles")}>Open project profiles <Icon name="arrow" size={18}/></button>}</div>
        <TrainingDirectory items={sorted} onOpen={id => open("detail", id)}/>
      </> : page === "Project profiles" ? <ProjectProfiles profiles={data.profiles} onChange={v => update({ profiles: v })} plans={data.annualPlans}
        proposals={data.proposals} trainings={data.trainings} speakers={data.speakers} assessments={data.assessments} onSchedule={p => open("schedule", 0, p)} onPlans={() => go("Annual plans")}/> :
      page === "Activity report" ? <ActivityReport year={year} trainings={data.trainings} seminars={data.seminars} assessments={data.assessments} applications={data.applications}/> :
      operationPages.includes(page) ? <Operations key={page} page={page} data={data} update={update} staffName={session.staff.name} allowed={allowed}
        onNavigate={go} trainingId={activeTrainingId} onTrainingIdChange={setActiveTrainingId}/> : null}
    </main>
    <Dialog dialogRef={dialog} onClose={() => { setModal(null); setError(""); }}>
      {modal === "upload" ? <form className="dialog-form" onSubmit={upload}>
        <DialogHeading icon={<Icon name="file"/>} title="Upload document" description="Add a supporting Word or PDF file, up to 5 MB."/>
        <div className="dialog-body"><DropdownMenu variant="select" label="Document type" name="type" required value={selected ? ({ 1: "Training Needs Assessment", 2: "Indicative L&D Calendar", 3: "Annual Training Interventions Plan" } as Record<number,string>)[selected] : ""}
          onChange={v => { const key = ["Training Needs Assessment", "Indicative L&D Calendar", "Annual Training Interventions Plan"].indexOf(v) + 1; setSelected(key); }}
          options={["Training Needs Assessment", "Indicative L&D Calendar", "Annual Training Interventions Plan"]
            .filter((_, i) => session.staff.role === "Admin" || (session.staff.role === "HR" ? i === 0 : i > 0))
            .map(v => ({ value: v, label: v }))}/>
          <label className="field-label">File<input type="file" name="file" accept=".doc,.docx,.pdf" required/></label>
          {error && <p className="form-error" role="alert">{error}</p>}</div>
        <div className="dialog-footer"><button type="button" className="secondary" onClick={() => dialog.current?.close()}>Cancel</button><button className="primary" disabled={busy}>Add document</button></div>
      </form> : modal === "document" && doc ? <div className="dialog-form"><DialogHeading icon={<Icon name="file"/>} title={doc.name} description={doc.description}/>
        <div className="dialog-body"><dl className="dialog-facts"><div><dt>Period</dt><dd>{doc.period}</dd></div><div><dt>Status</dt><dd>{doc.status}</dd></div>{doc.file && <div><dt>File</dt><dd>{doc.file.name}</dd></div>}</dl></div>
        <div className="dialog-footer"><button className="secondary" onClick={() => dialog.current?.close()}>Close</button>{doc.file && <button className="primary" onClick={() => downloadFile(doc.file!)}>Download file</button>}</div>
      </div> : modal === "schedule" && profile ? <form className="dialog-form" onSubmit={schedule}><DialogHeading icon={<Icon name="calendar"/>} title="Schedule training" description={profile.title + " · " + profile.reference}/>
        <div className="dialog-body"><DatePicker label="Session date" name="session-date" value={date} onChange={setDate}/>
          <label className="field-label">Session time<input name="time" required value={sessionTime} onChange={e => setSessionTime(e.target.value)} placeholder="e.g. 9:00 AM – 12:00 PM"/></label>
          {scheduleConflict && <p className="form-error" role="status">Possible venue conflict with {scheduleConflict.title}. Choose another time or venue.</p>}
          {error && <p role="alert" className="form-error">{error}</p>}</div>
        <div className="dialog-footer"><button type="button" className="secondary" onClick={() => dialog.current?.close()}>Cancel</button><button className="primary">Schedule session</button></div>
      </form> : modal === "detail" && current ? <div className="dialog-form"><DialogHeading icon={<Icon name="calendar"/>} title={current.title}/>
        <div className="dialog-body"><div className="dialog-status"><span>Training status</span><Status status={current.status}/></div>
          <dl className="dialog-facts"><div><dt>Date</dt><dd>{dateParts(current.date).full}</dd></div><div><dt>Time</dt><dd>{current.time}</dd></div>
            <div><dt>Venue</dt><dd>{current.venue}</dd></div><div><dt>Participants</dt><dd>{current.participants}</dd></div></dl></div>
        <div className="dialog-footer"><button className="secondary" onClick={() => dialog.current?.close()}>Close</button>
          {current.status === "Pending" && allowed.includes("Project profiles") && <button className="primary" onClick={() => { dialog.current?.close(); go("Project profiles"); }}>Review project profiles</button>}</div>
      </div> : null}
    </Dialog>
  </div>;
}

