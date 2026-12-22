"use client";
import { useRef, useState, type FormEvent } from "react";
import type { Training } from "../lib/training";
import { downloadFile, storeFile, newRecordId, defaultRoomReadiness, implementationChecklist, type ApplicationPlan, type Participant, type Room, type RoomReadiness, type SeminarRecord, type Speaker, type Task, type WorkspaceData } from "../lib/workspace";
import { Dialog, DialogHeading } from "./ui/dialog";
import { DatePicker } from "./ui/date-picker";
import { DropdownMenu } from "./ui/dropdown-menu";

function fresh(id: number): SeminarRecord {
  return { trainingId: id, tasks: implementationChecklist.map(([phase, title], i) => ({ id: String(i), phase, title, done: false, owner: "", due: "" })), participants: [], report: "" };
}
function followUpDate(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  if (!year || !month || !day) return "";
  const end = new Date(Date.UTC(year, month + 3, 0)).getUTCDate();
  const target = new Date(Date.UTC(year, month + 2, Math.min(day, end)));
  return target.toISOString().slice(0, 10);
}
function addDays(date: string, amount: number) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + amount)).toISOString().slice(0, 10);
}
const esc = (v: string) => v.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] || c));
function printDocument(title: string, lines: string[]) {
  const win = window.open("", "_blank");
  if (!win) return false;
  win.opener = null;
  win.document.write("<!doctype html><html><head><title>" + esc(title) + "</title><style>body{font:16px Arial,sans-serif;color:#182638;max-width:760px;margin:60px auto;padding:24px}h1{color:#103375}p{line-height:1.6}@media print{body{margin:20px}}</style></head><body><p>Land Transportation Office · Learning &amp; Development</p><h1>" + esc(title) + "</h1>" + lines.map(l => "<p>" + esc(l) + "</p>").join("") + "</body></html>");
  win.document.close(); win.focus(); win.print(); return true;
}
function printCertificate(name: string, training: Training) {
  const win = window.open("", "_blank");
  if (!win) return false;
  win.opener = null;
  win.document.write("<!doctype html><html><head><meta charset='utf-8'><title>Certificate of Participation</title><style>" +
    "body{font:16px 'Segoe UI',Arial,sans-serif;color:#172b49;margin:0;padding:28px;background:#f4f6f8}.certificate{max-width:960px;min-height:600px;margin:auto;padding:62px 72px;border:2px solid #123d91;outline:8px solid #fff;outline-offset:-14px;background:#fff;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center}.brand{display:flex;align-items:center;gap:16px;text-align:left}.brand img{width:70px;height:70px;object-fit:contain}.agency{font-size:15px;font-weight:700;letter-spacing:.06em}.unit{font-size:13px;color:#536277;margin-top:4px}.eyebrow{margin:42px 0 10px;color:#073eac;text-transform:uppercase;letter-spacing:.2em;font-size:12px;font-weight:700}h1{font-family:Georgia,serif;font-size:48px;letter-spacing:.03em;font-weight:500;margin:0}.copy{margin:30px 0 12px;color:#536277}.recipient{font-family:Georgia,serif;font-size:34px;border-bottom:1px solid #9aa9bc;min-width:420px;padding:8px 24px}.training{font-size:21px;font-weight:700;margin:20px 0 7px}.date{color:#536277}.signatures{display:flex;justify-content:center;gap:100px;width:100%;margin-top:66px}.signatures div{width:240px;padding-top:9px;border-top:1px solid #536277;font-size:12px;color:#536277}@media print{body{padding:0;background:white}.certificate{min-height:100vh;border:2px solid #123d91;outline:8px solid white;outline-offset:-14px;page-break-inside:avoid}@page{size:landscape;margin:12mm}}</style></head><body><main class='certificate'><header class='brand'><img src='/lto-seal.png' alt=''><div><div class='agency'>LAND TRANSPORTATION OFFICE</div><div class='unit'>Learning and Development</div></div></header><p class='eyebrow'>Certificate of Participation</p><h1>Certificate</h1><p class='copy'>This recognizes the participation of</p><div class='recipient'>" +
    esc(name) + "</div><p class='copy'>in the learning session</p><div class='training'>" + esc(training.title) + "</div><p class='date'>" +
    esc(new Date(training.date + "T12:00:00").toLocaleDateString("en-PH", { dateStyle: "long" })) + " · " + esc(training.venue) +
    "</p><footer class='signatures'><div>Authorized signatory</div><div>Date</div></footer></main></body></html>");
  win.document.close();
  win.addEventListener("load", () => { win.focus(); win.print(); }, { once: true });
  return true;
}
const operationNav = ["Implementation plans", "Learning application plans", "Speakers", "Attendance", "Assessments", "Certificates & reports", "Room controls"];
export function Operations({ page, data, update, staffName, allowed, onNavigate }: {
  page: string; data: WorkspaceData; update: (patch: Partial<WorkspaceData>) => void; staffName: string;
  allowed: string[]; onNavigate: (page: string) => void;
}) {
  const [trainingId, setTrainingId] = useState("");
  const [editing, setEditing] = useState<"speaker" | "room" | "room-check" | "participant" | "application" | "task" | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [date, setDate] = useState("");
  const [phase, setPhase] = useState<Task["phase"]>("Preparation");
  const [taskViewPhase, setTaskViewPhase] = useState<Task["phase"]>("Preparation");
  const [applicationStatus, setApplicationStatus] = useState<ApplicationPlan["status"]>("Draft");
  const [applicationFilter, setApplicationFilter] = useState("All plans");
  const [roomChecks, setRoomChecks] = useState<RoomReadiness[]>([]);
  const [query, setQuery] = useState("");
  const [roomFilter, setRoomFilter] = useState("All rooms");
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const availableTrainings = data.trainings.filter(t => t.status === "Approved");
  const id = Number(trainingId || availableTrainings[0]?.id || 0);
  const training = data.trainings.find(t => t.id === id);
  const record = data.seminars.find(r => r.trainingId === id) ?? fresh(id);
  function saveRecord(next: SeminarRecord) {
    update({ seminars: [...data.seminars.filter(r => r.trainingId !== id), next] });
  }
  function open(kind: NonNullable<typeof editing>, itemId?: number) {
    setEditing(kind); setEditId(itemId ?? null);
    setDate(kind === "application" ? data.applications.find(a => a.id === itemId)?.followUp ?? followUpDate(training?.date ?? "") : "");
    const selectedRoom = data.rooms.find(r => r.id === itemId);
    setRoomChecks(selectedRoom?.readiness ?? defaultRoomReadiness());
    setError(""); dialog.current?.showModal();
    setPhase(kind === "task" ? taskViewPhase : "Preparation"); setApplicationStatus(data.applications.find(a => a.id === itemId)?.status ?? "Draft");
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); const f = new FormData(event.currentTarget);
    const str = (key: string) => String(f.get(key) ?? "").trim();
    const number = (key: string) => Number(str(key));
    const newId = newRecordId();
    if (editing === "speaker") {
      const item: Speaker = { id: editId ?? newId, name: str("name"), organization: str("organization"), expertise: str("expertise"), contact: str("contact") };
      update({ speakers: [...data.speakers.filter(s => s.id !== item.id), item] });
    } else if (editing === "room") {
      const previous = data.rooms.find(r => r.id === editId);
      const item: Room = { ...previous, id: editId ?? newId, name: str("name"), capacity: number("capacity"), equipment: str("equipment"),
        checked: previous?.checked ?? false, readiness: previous?.readiness ?? defaultRoomReadiness() };
      update({ rooms: [...data.rooms.filter(r => r.id !== item.id), item] });
    } else if (editing === "room-check" && room) {
      const checks = roomChecks.map(item => ({ ...item, ready: f.get("readiness-" + item.id) === "on" }));
      const ready = checks.length > 0 && checks.every(item => item.ready);
      const issue = str("issue");
      if (!ready && !issue) { setError("Add a note about what still needs attention."); return; }
      update({ rooms: data.rooms.map(r => r.id === room.id ? { ...r, checked: ready, readiness: checks,
        checkedAt: new Date().toISOString(), checkedBy: staffName, issue: ready ? "" : issue } : r) });
    } else if (editing === "participant" && id) {
      const item: Participant = { id: editId ?? newId, name: str("name"), office: str("office"), position: str("position"),
        attended: f.get("attended") === "on", pre: str("pre"), post: str("post"), evaluation: str("evaluation"), certificate: false };
      const previous = record.participants.find(p => p.id === item.id);
      item.certificate = Boolean(previous?.certificate && item.attended);
      saveRecord({ ...record, participants: [...record.participants.filter(p => p.id !== item.id), item] });
    } else if (editing === "application" && id) {
      if (!date) { setError("Choose a follow-up date."); return; }
      if (applicationStatus === "Followed up" && !str("outcome")) { setError("Record the follow-up outcome."); return; }
      const item: ApplicationPlan = { id: editId ?? newId, trainingId: id, learner: str("learner"), objective: str("objective"),
        activities: str("activities"), indicators: str("indicators"), resources: str("resources"), followUp: date,
        status: applicationStatus, outcome: str("outcome") };
      update({ applications: [...data.applications.filter(a => a.id !== item.id), item] });
    } else if (editing === "task" && id) {
      saveRecord({ ...record, tasks: [...record.tasks, { id: String(newId), phase, title: str("title"), owner: str("owner"), due: date, done: false }] });
    }
    dialog.current?.close();
  }
  const speaker = data.speakers.find(s => s.id === editId);
  const room = data.rooms.find(r => r.id === editId);
  const participant = record.participants.find(p => p.id === editId);
  const application = data.applications.find(a => a.id === editId);
  const titles = { speaker: "Speaker details", room: "Room details", "room-check": "Room readiness check",
    participant: "Participant record", application: "Learning application plan", task: "Add implementation task" };
  function field(label: string, name: string, value = "", required = true, type = "text") {
    return <label className="field-label">{label}<input name={name} defaultValue={value} required={required} type={type} min={type === "number" ? 1 : undefined}/></label>;
  }
  function area(label: string, name: string, value = "", required = true) {
    return <label className="field-label">{label}<textarea name={name} defaultValue={value} required={required}/></label>;
  }
  const trainingPicker = <DropdownMenu variant="select" label="Training session" value={String(id)} onChange={setTrainingId}
    options={availableTrainings.map(t => ({ value: String(t.id), label: t.title + " · " + t.date }))}/>;
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" });
  const dueSoonUntil = addDays(today, 14);
  const dueThisWeekUntil = addDays(today, 7);
  const applicationPlans = data.applications.filter(a => a.trainingId === id);
  const overduePlans = applicationPlans.filter(a => a.status !== "Followed up" && a.followUp < today);
  const dueSoonPlans = applicationPlans.filter(a => a.status !== "Followed up" && a.followUp >= today && a.followUp <= dueSoonUntil);
  const completedPlans = applicationPlans.filter(a => a.status === "Followed up");
  const visibleApplicationPlans = applicationPlans.filter(a => applicationFilter === "All plans" ||
    applicationFilter === "Needs follow-up" && a.status !== "Followed up" ||
    applicationFilter === "Due soon" && a.status !== "Followed up" && a.followUp >= today && a.followUp <= dueSoonUntil ||
    applicationFilter === "Overdue" && a.status !== "Followed up" && a.followUp < today ||
    applicationFilter === "Completed" && a.status === "Followed up");
  const completeTasks = record.tasks.filter(t => t.done).length;
  const visibleSpeakers = data.speakers.filter(s => (s.name + " " + s.organization + " " + s.expertise + " " + s.contact).toLowerCase().includes(query.toLowerCase()));
  const visibleRooms = data.rooms.filter(r => (r.name + " " + r.equipment).toLowerCase().includes(query.toLowerCase()));
  const visibleParticipants = record.participants.filter(p => (p.name + " " + p.office + " " + p.position).toLowerCase().includes(query.toLowerCase()));
  const pageDetails: Record<string, { number: string; section: string; description: string }> = {
    "Implementation plans": { number: "01", section: "DELIVERY CHECKLIST", description: "Keep preparation, delivery and follow-up work together for each session." },
    "Learning application plans": { number: "02", section: "AFTER THE TRAINING", description: "Agree how each learner will use the training at work, then record the follow-up." },
    Speakers: { number: "03", section: "PEOPLE AND RESOURCES", description: "Keep speaker details in one place and link them to project profiles." },
    Attendance: { number: "04", section: "SESSION RECORD", description: "Register participants and mark who attended the session." },
    Assessments: { number: "05", section: "LEARNING RESULTS", description: "Record assessment results and participant evaluations for this session." },
    "Certificates & reports": { number: "06", section: "SESSION CLOSEOUT", description: "Prepare certificates for attendees and complete the training report." },
    "Room controls": { number: "07", section: "VENUE READINESS", description: "Check rooms and equipment before staff arrive for a training session." },
  };
  const details = pageDetails[page] ?? { number: "", section: "TRAINING OPERATIONS", description: "Manage training records and follow-up work." };
  const participantStatus = page === "Attendance" ? `${record.participants.filter(p => p.attended).length} of ${record.participants.length} attended` :
    page === "Assessments" ? `${record.participants.filter(p => p.attended && (p.pre || p.post || p.evaluation)).length} with results recorded` :
    `${record.participants.filter(p => p.attended).length} eligible to receive a certificate`;
  return <section className={"work-panel ops-work ops-" + page.toLowerCase().replaceAll(/[^a-z]+/g, "-")}>
    <nav className="ops-local-nav" aria-label="Training work pages"><button className="ops-local-nav-home" onClick={() => onNavigate("Trainings")}>Training work</button><div>
      {operationNav.filter(item => allowed.includes(item)).map(item => <button key={item} aria-current={page === item ? "page" : undefined}
        onClick={() => onNavigate(item)}>{item}</button>)}
    </div></nav>
    <header className="ops-page-heading"><span className="ops-page-number">{details.number}</span>
      <div className="ops-page-title"><p>{details.section}</p><h2>{page}</h2><span>{details.description}</span></div>
      {page === "Speakers" && <button className="primary" onClick={() => open("speaker")}>Add speaker</button>}
      {page === "Room controls" && <button className="primary" onClick={() => open("room")}>Add room</button>}
    </header>
    {page === "Speakers" ? <>
      <div className="ops-overview">
        <div><strong>{data.speakers.length}</strong><span>Resource speakers</span></div>
        <div><strong>{data.profiles.filter(p => p.speakerIds?.length).length}</strong><span>Linked to project profiles</span></div>
        <div><strong>{data.speakers.filter(s => !s.contact).length}</strong><span>Missing contact details</span></div>
      </div>
      {!data.speakers.length ? <div className="ops-empty"><span className="empty-step">1</span><div><h3>No speakers in the directory yet</h3><p>Add a speaker once, then attach them to any project profile.</p></div></div> :
        <><div className="ops-tools"><label>Search speakers<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Name, organization or expertise"/></label></div>
        <div className="speaker-grid">{visibleSpeakers.map(s => <article className="speaker-card" key={s.id}>
          <div className="speaker-avatar">{s.name.split(/\s+/).slice(0, 2).map(x => x[0]).join("").toUpperCase()}</div>
          <div className="speaker-content"><h3>{s.name}</h3><p>{s.expertise}</p><small>{s.organization}</small>
            {s.contact ? <a href={s.contact.includes("@") ? "mailto:" + s.contact : "tel:" + s.contact}>{s.contact}</a> : <small>Contact details not recorded</small>}
            <small>{data.profiles.filter(p => p.speakerIds?.includes(s.id)).length} linked project profiles</small></div>
          <button className="secondary" onClick={() => open("speaker", s.id)}>Edit details</button>
        </article>)}</div>{!visibleSpeakers.length && <div className="work-empty">No speakers match this search.</div>}</>}
    </> :
    page === "Room controls" ? <>
      <div className="ops-overview">
        <div><strong>{data.rooms.length}</strong><span>Available rooms</span></div>
        <div><strong>{data.rooms.filter(r => r.checked).length}</strong><span>Ready for use</span></div>
        <div><strong>{data.rooms.filter(r => !r.checked).length}</strong><span>Need a readiness check</span></div>
      </div>
      {!data.rooms.length ? <div className="ops-empty"><span className="empty-step">1</span><div><h3>No training rooms listed yet</h3><p>Add room capacity and equipment once. Staff can then check readiness before each session.</p></div></div> :
        <><div className="ops-tools"><label>Search rooms<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Room or equipment"/></label>
        <DropdownMenu variant="select" label="Room status" value={roomFilter} onChange={setRoomFilter} options={["All rooms", "Ready", "Needs attention", "Check required"].map(value => ({ value, label: value }))}/></div>
        <div className="room-grid">{visibleRooms.filter(r => roomFilter === "All rooms" || (roomFilter === "Ready" ? r.checked :
          roomFilter === "Needs attention" ? Boolean(r.checkedAt && !r.checked) : !r.checkedAt)).map(r => {
          const checks = r.readiness ?? defaultRoomReadiness();
          const readyCount = checks.filter(item => item.ready).length;
          const status = r.checked ? "Ready" : r.checkedAt ? "Needs attention" : "Check required";
          return <article className="room-card" key={r.id}>
            <div className="room-card-heading"><div><span className={"profile-stage " + (r.checked ? "scheduled" : r.checkedAt ? "funding-needed" : "needs-signed-copy")}>{status}</span>
              <h3>{r.name}</h3></div></div>
            <p className="room-capacity">{r.capacity} seats <span>·</span> {r.equipment || "Equipment details not recorded"}</p>
            <div className="room-progress"><span>{readyCount} of {checks.length} checks ready</span><div><i style={{ width: (checks.length ? readyCount / checks.length * 100 : 0) + "%" }}/></div></div>
            {r.issue && <p className="room-issue"><strong>Needs attention</strong> · {r.issue}</p>}
            {r.checkedAt && <small className="room-check-meta">Last checked by {r.checkedBy || "staff"} · {new Date(r.checkedAt).toLocaleDateString("en-PH", { dateStyle: "medium" })}</small>}
            <div className="room-card-actions"><button className="secondary" onClick={() => open("room", r.id)}>Edit room</button>
              <button className={r.checked ? "secondary" : "primary"} onClick={() => open("room-check", r.id)}>{r.checked ? "Review readiness" : "Check room readiness"}</button></div>
          </article>;
        })}</div>{!visibleRooms.filter(r => roomFilter === "All rooms" || (roomFilter === "Ready" ? r.checked :
          roomFilter === "Needs attention" ? Boolean(r.checkedAt && !r.checked) : !r.checkedAt)).length && <div className="work-empty">No rooms match these filters.</div>}</>}
    </> :
    !training ? <div className="work-empty">Schedule a training session first.</div> : <>
      <div className="work-picker ops-session-picker"><span>SESSION</span>{trainingPicker}</div>
      {page === "Implementation plans" ? <>
        <div className="implementation-summary">
          <div className="implementation-total"><strong>{record.tasks.length ? Math.round(completeTasks / record.tasks.length * 100) : 0}%</strong>
            <div><b>Implementation complete</b><span>{completeTasks} of {record.tasks.length} tasks done</span></div></div>
          <div className="implementation-track"><i style={{ width: (record.tasks.length ? completeTasks / record.tasks.length * 100 : 0) + "%" }}/></div>
          <div className="implementation-metrics"><span><b>{record.tasks.length - completeTasks}</b> tasks remaining</span>
            <span><b>{record.tasks.filter(t => !t.done && t.due && t.due < today).length}</b> past due</span></div>
        </div>
        <div className="work-summary implementation-tools"><div><strong>Session checklist</strong>
          <p>Assign an owner and due date to each item. Attach a file as a record of the work.</p></div>
          <button className="secondary" onClick={() => open("task")}>Add task</button></div>
        <div className="implementation-stage-nav" role="group" aria-label="Checklist stage">
          {(["Preparation", "Delivery", "Closure"] as const).map(stageName => {
            const stageTasks = record.tasks.filter(t => t.phase === stageName);
            const finished = stageTasks.filter(t => t.done).length;
            return <button key={stageName} aria-pressed={taskViewPhase === stageName} onClick={() => setTaskViewPhase(stageName)}>
              <span>{stageName}</span><small>{finished} of {stageTasks.length} done</small></button>;
          })}
        </div>
        {(["Preparation", "Delivery", "Closure"] as const).map((phase, index) => {
          if (phase !== taskViewPhase) return null;
          const phaseTasks = record.tasks.filter(t => t.phase === phase);
          const descriptions = { Preparation: "Get people, venue and materials ready.", Delivery: "Keep the session running as planned.", Closure: "Finish records and follow-up." };
          return <section className={"work-group implementation-phase implementation-phase-" + phase.toLowerCase()} id={"implementation-" + phase.toLowerCase()} key={phase}>
            <header className="implementation-phase-heading"><div><span>{phase}</span><small>{descriptions[phase]}</small></div>
              <strong>{phaseTasks.filter(t => t.done).length}<i> / {phaseTasks.length}</i></strong></header>
          <div className="implementation-task-grid">{phaseTasks.map(t => <article className={"task-line" + (t.done ? " is-complete" : "")} key={t.id}>
            <label><input type="checkbox" checked={t.done} onChange={e => saveRecord({ ...record, tasks: record.tasks.map(x => x.id === t.id ? { ...x, done: e.target.checked } : x) })}/><span>{t.title}</span></label>
            <label className="task-owner-field"><span>OWNER</span><input aria-label={"Owner for " + t.title} placeholder="Add a name" value={t.owner} onChange={e => saveRecord({ ...record, tasks: record.tasks.map(x => x.id === t.id ? { ...x, owner: e.target.value } : x) })}/></label>
            <div className="task-date"><span>DUE DATE</span><DatePicker label={"Due date for " + t.title} name={"due-" + t.id} value={t.due} hideLabel onChange={v => saveRecord({ ...record, tasks: record.tasks.map(x => x.id === t.id ? { ...x, due: v } : x) })}/>
              {t.due && !t.done && <small className={t.due < today ? "due-label overdue" : t.due <= dueThisWeekUntil ? "due-label soon" : "due-label"}>{t.due < today ? "Past due" : t.due <= dueThisWeekUntil ? "Due this week" : "Scheduled"}</small>}
            </div>
            <div className="task-evidence">
              {t.evidence && <button className="text-action" onClick={() => downloadFile(t.evidence!)}>Download evidence</button>}
              <label className="evidence-upload">{t.evidence ? "Replace evidence" : "Attach evidence"}<input type="file" accept=".pdf,.doc,.docx,.xlsx" onChange={async e => {
                const file = e.target.files?.[0]; e.target.value = "";
                if (!file) return;
                if (file.size > 5 * 1024 * 1024) { setError("Evidence must be up to 5 MB."); return; }
                try {
                  const evidence = await storeFile(file);
                  saveRecord({ ...record, tasks: record.tasks.map(x => x.id === t.id ? { ...x, evidence } : x) }); setError("");
                } catch { setError("The evidence file could not be read."); }
              }}/></label>
            </div>
          </article>)}</div></section>;
        })}
      </> : page === "Learning application plans" ? <>
        <div className="application-overview">
          <div className="application-overview-lead"><span>FOLLOW-UP QUEUE</span><strong>{applicationPlans.length}</strong><small>learner plans</small></div>
          <div className="application-overview-count"><span>Due in the next 14 days</span><strong>{dueSoonPlans.length}</strong></div>
          <div className={overduePlans.length ? "application-overview-count overdue" : "application-overview-count"}><span>Past due</span><strong>{overduePlans.length}</strong></div>
          <p>Follow-up is suggested three months after training. Adjust the date to match the agreement with each learner.</p>
        </div>
        <div className="work-summary application-tools"><div><strong>Learning plans</strong><p>Record the learner’s goal, workplace action and evidence of use.</p></div>
          <button className="primary" onClick={() => open("application")}>Add learner plan</button></div>
        {applicationPlans.length > 0 && <div className="application-queue-tabs" role="group" aria-label="Filter learner plans">
          {[
            ["All plans", applicationPlans.length], ["Needs follow-up", applicationPlans.filter(a => a.status !== "Followed up").length],
            ["Due soon", dueSoonPlans.length], ["Overdue", overduePlans.length], ["Completed", completedPlans.length],
          ].map(([label, count]) => <button key={String(label)} aria-pressed={applicationFilter === label} onClick={() => setApplicationFilter(String(label))}>
            {label}<span>{count}</span></button>)}
        </div>}
        {visibleApplicationPlans.map(a => {
          const followUpStatus = a.status === "Followed up" ? "Follow-up complete" : a.followUp < today ? "Follow-up overdue" :
            a.followUp <= dueSoonUntil ? "Follow-up due soon" : "Follow-up scheduled";
          return <article className="application-card" key={a.id}>
            <div className="application-card-top"><div><span className={"profile-stage " + (a.status === "Followed up" ? "scheduled" : followUpStatus.includes("overdue") ? "funding-needed" : "needs-signed-copy")}>{followUpStatus}</span>
              <h3>{a.learner}</h3></div><button className="secondary" onClick={() => open("application", a.id)}>Edit plan</button></div>
            <div className="application-date"><small>Training</small><strong>{training.title}</strong><small>Follow-up</small><strong>{new Date(a.followUp + "T12:00:00").toLocaleDateString("en-PH", { dateStyle: "medium" })}</strong></div>
            <div className="application-detail"><div><small>What they will apply</small><p>{a.objective}</p></div><div><small>Activities</small><p>{a.activities}</p></div>
              <div><small>Success indicators</small><p>{a.indicators}</p></div>{a.resources && <div><small>Support needed</small><p>{a.resources}</p></div>}
              {a.outcome && <div><small>Follow-up outcome</small><p>{a.outcome}</p></div>}</div>
          </article>;
        })}
        {!applicationPlans.length && <div className="ops-empty"><span className="empty-step">1</span><div><h3>No learner plans recorded yet</h3><p>Add each learner’s workplace objective and follow-up date after the training.</p></div></div>}
        {applicationPlans.length > 0 && !visibleApplicationPlans.length && <div className="work-empty">No plans in this view. <button className="text-action" onClick={() => setApplicationFilter("All plans")}>Show all plans</button></div>}
      </> : <>
        <div className={"participant-summary participant-summary-" + page.toLowerCase().replaceAll(/[^a-z]+/g, "-")}>
          <div className="participant-summary-lead"><strong>{record.participants.length}</strong>
            <span>{page === "Attendance" ? "registered for this session" : "participants in this session"}</span></div>
          <div><span>{page === "Attendance" ? "Checked in" : page === "Assessments" ? "Results recorded" : "Attended"}</span>
            <strong>{page === "Attendance" ? record.participants.filter(p => p.attended).length : page === "Assessments" ? record.participants.filter(p => p.attended && (p.pre || p.post || p.evaluation)).length : record.participants.filter(p => p.attended).length}</strong></div>
          <div><span>{page === "Attendance" ? "Not yet checked in" : page === "Assessments" ? "Awaiting results" : "Certificate-ready"}</span>
            <strong>{page === "Attendance" ? record.participants.filter(p => !p.attended).length : page === "Assessments" ? record.participants.filter(p => p.attended && !(p.pre || p.post || p.evaluation)).length : record.participants.filter(p => p.attended).length}</strong></div>
        </div>
        <div className="work-summary participant-tools"><div><strong>{participantStatus}</strong>
          <p>{page === "Attendance" ? "Mark attendance as each person arrives, or add a participant before the session." : page === "Assessments" ? "Enter pre and post results and any participant evaluation." : "Only participants marked as attended can receive a certificate."}</p></div>
          {page === "Attendance" && <button className="primary" onClick={() => open("participant")}>Add participant</button>}</div>
        {record.participants.length > 0 && <div className="ops-tools"><label>Search participants<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Name, office or position"/></label></div>}
        {visibleParticipants.map(p => <article className="participant-card" key={p.id}><div className="participant-main"><div className="participant-initial">{p.name.trim().charAt(0).toUpperCase()}</div><div><h3>{p.name}</h3><p>{p.position} · {p.office}</p></div></div>
          {page === "Assessments" && <div className="assessment-summary"><span>Pre assessment <strong>{p.pre || "Not recorded"}</strong></span><span>Post assessment <strong>{p.post || "Not recorded"}</strong></span><span>Evaluation <strong>{p.evaluation || "Not recorded"}</strong></span></div>}
          <div className="work-actions">{page === "Attendance" && <label className="check-line"><input type="checkbox" checked={p.attended} onChange={e => saveRecord({ ...record, participants: record.participants.map(x => x.id === p.id ? { ...x, attended: e.target.checked, certificate: e.target.checked && x.certificate } : x) })}/>Attended</label>}
            {page !== "Certificates & reports" ? <button className="secondary" onClick={() => open("participant", p.id)}>Edit</button> :
              <><button className="secondary" disabled={!p.attended} onClick={() => {
                if (!printCertificate(p.name, training)) setError("Allow pop-ups to preview the certificate.");
              }}>{p.certificate ? "Print copy" : "Preview certificate"}</button>
                {p.attended && !p.certificate && <button className="text-action" onClick={() => {
                  if (window.confirm("Mark this certificate as issued after you print and sign it?")) {
                    saveRecord({ ...record, participants: record.participants.map(x => x.id === p.id ? { ...x, certificate: true } : x) });
                  }
                }}>Mark as issued</button>}</>}
            </div></article>)}
        {record.participants.length > 0 && !visibleParticipants.length && <div className="work-empty">No participants match this search.</div>}
        {!record.participants.length && <div className="ops-empty"><span className="empty-step">1</span><div><h3>{page === "Attendance" ? "Add the first participant" : "No participants recorded yet"}</h3>
          <p>{page === "Attendance" ? "Register the people attending this session. You can mark attendance as they arrive." : "Start from Attendance to register participants. Their results and certificate details will appear here."}</p></div></div>}
        {page === "Certificates & reports" && <div className="work-group"><h3>Training report</h3>
          <label className="field-label">Findings and recommendations<textarea value={record.report} onChange={e => saveRecord({ ...record, report: e.target.value })}/></label>
          <button className="secondary" onClick={() => { if (!printDocument("Training report", [
            training.title, "Date: " + training.date, "Time: " + training.time, "Venue: " + training.venue,
            "Host: " + (data.profiles.find(p => p.id === training.profileId)?.host || "Not recorded"),
            "Registered: " + record.participants.length, "Attended: " + record.participants.filter(p => p.attended).length,
            "Attendance rate: " + (record.participants.length ? Math.round(record.participants.filter(p => p.attended).length / record.participants.length * 100) + "%" : "No participants recorded"),
            "Assessment records: " + record.participants.filter(p => p.pre || p.post || p.evaluation).length,
            "Learning application plans: " + data.applications.filter(a => a.trainingId === training.id).length,
            "Implementation tasks complete: " + record.tasks.filter(t => t.done).length + " of " + record.tasks.length,
            "Findings and recommendations: " + (record.report || "Not recorded"),
          ])) setError("Allow pop-ups to print the report."); }}>Print training report</button></div>}
      </>}
    </>}
    {error && !editing && <p role="alert" className="form-error">{error}</p>}
    <Dialog dialogRef={dialog} onClose={() => { setEditing(null); setError(""); }}>
      {editing && <form className="dialog-form" key={editing + String(editId)} onSubmit={submit}>
        <DialogHeading icon="+" title={titles[editing]} description="Enter the details for this record."/>
        <div className="dialog-body">
          {editing === "speaker" && <>{field("Name", "name", speaker?.name)}{field("Organization", "organization", speaker?.organization)}{field("Expertise", "expertise", speaker?.expertise)}{field("Contact", "contact", speaker?.contact, false)}</>}
          {editing === "room" && <>{field("Room name", "name", room?.name)}{field("Capacity", "capacity", room?.capacity.toString(), true, "number")}{field("Equipment", "equipment", room?.equipment, false)}</>}
          {editing === "room-check" && room && <div className="room-check-form">
            <p>Check each item in the room before the training. Leave an item unchecked and explain what needs fixing if it is not ready.</p>
            {roomChecks.map(item => <label className="room-check-item" key={item.id}>
              <input name={"readiness-" + item.id} type="checkbox" defaultChecked={item.ready}/>
              <span>{item.label}</span>
            </label>)}
            <label className="field-label">Issue or follow-up note<textarea name="issue" defaultValue={room.issue ?? ""} placeholder="Required if any item is not ready"/></label>
          </div>}
          {editing === "participant" && <>{field("Full name", "name", participant?.name)}{field("Office", "office", participant?.office)}{field("Position", "position", participant?.position)}
            <label className="check-line"><input name="attended" type="checkbox" defaultChecked={participant?.attended}/>Attended</label>
            <div className="form-grid">{field("Pre-assessment", "pre", participant?.pre, false)}{field("Post-assessment", "post", participant?.post, false)}</div>
            {field("Evaluation result", "evaluation", participant?.evaluation, false)}</>}
          {editing === "application" && <>{field("Learner", "learner", application?.learner)}{area("Application objective", "objective", application?.objective)}
            {area("Activities", "activities", application?.activities)}{area("Success indicators", "indicators", application?.indicators)}
            {area("Resources and support", "resources", application?.resources, false)}
            <DatePicker label="Follow-up date" name="follow-up" value={date} onChange={setDate}/>
            <DropdownMenu variant="select" label="Status" value={applicationStatus} onChange={v => setApplicationStatus(v as ApplicationPlan["status"])}
              options={["Draft", "Agreed", "Followed up"].map(v => ({ value: v, label: v }))}/>
            {area("Follow-up outcome", "outcome", application?.outcome, false)}</>}
          {editing === "task" && <>{field("Task", "title")}{field("Owner", "owner", "", false)}
            <DropdownMenu variant="select" label="Phase" value={phase} onChange={v => setPhase(v as Task["phase"])}
              options={["Preparation", "Delivery", "Closure"].map(v => ({ value: v, label: v }))}/>
            <DatePicker label="Due date" name="task-due" value={date} onChange={setDate}/></>}
          {error && <p className="form-error" role="alert">{error}</p>}
        </div><div className="dialog-footer"><button type="button" className="secondary" onClick={() => dialog.current?.close()}>Cancel</button><button className="primary">{editing === "room-check" ? "Save readiness check" : editing === "task" ? "Add task" : "Save record"}</button></div>
      </form>}
    </Dialog>
  </section>;
}

