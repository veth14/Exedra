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
export function Operations({ page, data, update, staffName }: { page: string; data: WorkspaceData; update: (patch: Partial<WorkspaceData>) => void; staffName: string }) {
  const [trainingId, setTrainingId] = useState("");
  const [editing, setEditing] = useState<"speaker" | "room" | "room-check" | "participant" | "application" | "task" | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [date, setDate] = useState("");
  const [phase, setPhase] = useState<Task["phase"]>("Preparation");
  const [applicationStatus, setApplicationStatus] = useState<ApplicationPlan["status"]>("Draft");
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
    setPhase("Preparation"); setApplicationStatus(data.applications.find(a => a.id === itemId)?.status ?? "Draft");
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
  const completeTasks = record.tasks.filter(t => t.done).length;
  const visibleSpeakers = data.speakers.filter(s => (s.name + " " + s.organization + " " + s.expertise + " " + s.contact).toLowerCase().includes(query.toLowerCase()));
  const visibleRooms = data.rooms.filter(r => (r.name + " " + r.equipment).toLowerCase().includes(query.toLowerCase()));
  const visibleParticipants = record.participants.filter(p => (p.name + " " + p.office + " " + p.position).toLowerCase().includes(query.toLowerCase()));
  return <section className="work-panel">
    <div className="work-heading"><div><p className="home-kicker">Training operations</p><h2>{page}</h2>
      <p>{page === "Implementation plans" ? "Track the work before, during and after each session." : page === "Learning application plans" ? "Record how learners will apply new skills and when to follow up." : page === "Room controls" ? "Maintain room details and record manual readiness checks." : page === "Speakers" ? "Keep a directory of resource speakers and their expertise." : "Manage participant records for each training session."}</p></div>
      {page === "Speakers" && <button className="primary" onClick={() => open("speaker")}>Add speaker</button>}
      {page === "Room controls" && <button className="primary" onClick={() => open("room")}>Add room</button>}
    </div>
    {page === "Speakers" ? <>
      <div className="ops-overview">
        <div><strong>{data.speakers.length}</strong><span>Resource speakers</span></div>
        <div><strong>{data.profiles.filter(p => p.speakerIds?.length).length}</strong><span>Linked to project profiles</span></div>
        <div><strong>{data.speakers.filter(s => !s.contact).length}</strong><span>Missing contact details</span></div>
      </div>
      {!data.speakers.length ? <div className="ops-empty"><span className="empty-step">1</span><div><h3>Build your speaker directory</h3><p>Add a speaker once, then attach them to any project profile.</p></div><button className="primary" onClick={() => open("speaker")}>Add first speaker</button></div> :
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
      {!data.rooms.length ? <div className="ops-empty"><span className="empty-step">1</span><div><h3>Add your first training room</h3><p>Room details and equipment checks help staff prepare before a session.</p></div><button className="primary" onClick={() => open("room")}>Add first room</button></div> :
        <><div className="ops-tools"><label>Search rooms<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Room or equipment"/></label>
        <DropdownMenu variant="select" label="Room status" value={roomFilter} onChange={setRoomFilter} options={["All rooms", "Ready", "Needs attention", "Check required"].map(value => ({ value, label: value }))}/></div>
        <div className="room-grid">{visibleRooms.filter(r => roomFilter === "All rooms" || (roomFilter === "Ready" ? r.checked :
          roomFilter === "Needs attention" ? Boolean(r.checkedAt && !r.checked) : !r.checkedAt)).map(r => {
          const checks = r.readiness ?? defaultRoomReadiness();
          const readyCount = checks.filter(item => item.ready).length;
          const status = r.checked ? "Ready" : r.checkedAt ? "Needs attention" : "Check required";
          return <article className="room-card" key={r.id}>
            <div className="room-card-heading"><div><span className={"profile-stage " + (r.checked ? "scheduled" : r.checkedAt ? "funding-needed" : "needs-signed-copy")}>{status}</span>
              <h3>{r.name}</h3></div><button className="secondary" onClick={() => open("room", r.id)}>Edit room</button></div>
            <p className="room-capacity">{r.capacity} seats <span>·</span> {r.equipment || "Equipment details not recorded"}</p>
            <div className="room-progress"><span>{readyCount} of {checks.length} checks ready</span><div><i style={{ width: (checks.length ? readyCount / checks.length * 100 : 0) + "%" }}/></div></div>
            {r.issue && <p className="room-issue"><strong>Needs attention</strong> · {r.issue}</p>}
            {r.checkedAt && <small className="room-check-meta">Last checked by {r.checkedBy || "staff"} · {new Date(r.checkedAt).toLocaleDateString("en-PH", { dateStyle: "medium" })}</small>}
            <button className={r.checked ? "secondary" : "primary"} onClick={() => open("room-check", r.id)}>{r.checked ? "Review readiness" : "Check room readiness"}</button>
          </article>;
        })}</div>{!visibleRooms.filter(r => roomFilter === "All rooms" || (roomFilter === "Ready" ? r.checked :
          roomFilter === "Needs attention" ? Boolean(r.checkedAt && !r.checked) : !r.checkedAt)).length && <div className="work-empty">No rooms match these filters.</div>}</>}
    </> :
    !training ? <div className="work-empty">Schedule a training session first.</div> : <>
      <div className="work-picker">{trainingPicker}</div>
      {page === "Implementation plans" ? <>
        <div className="ops-overview">
          <div><strong>{record.tasks.length ? Math.round(completeTasks / record.tasks.length * 100) : 0}%</strong><span>Complete</span></div>
          <div><strong>{record.tasks.length - completeTasks}</strong><span>Tasks remaining</span></div>
          <div><strong>{record.tasks.filter(t => !t.done && t.due && t.due < today).length}</strong><span>Past due</span></div>
        </div>
        <div className="work-summary"><strong>{completeTasks} of {record.tasks.length} tasks complete</strong>
          <button className="secondary" onClick={() => open("task")}>Add task</button></div>
        {(["Preparation", "Delivery", "Closure"] as const).map(phase => <div className="work-group" key={phase}><h3>{phase}</h3>
          {record.tasks.filter(t => t.phase === phase).map(t => <div className="task-line" key={t.id}>
            <label><input type="checkbox" checked={t.done} onChange={e => saveRecord({ ...record, tasks: record.tasks.map(x => x.id === t.id ? { ...x, done: e.target.checked } : x) })}/><span>{t.title}</span></label>
            <input aria-label={"Owner for " + t.title} placeholder="Owner" value={t.owner} onChange={e => saveRecord({ ...record, tasks: record.tasks.map(x => x.id === t.id ? { ...x, owner: e.target.value } : x) })}/>
            <div className="task-date"><DatePicker label="Due date" name={"due-" + t.id} value={t.due} onChange={v => saveRecord({ ...record, tasks: record.tasks.map(x => x.id === t.id ? { ...x, due: v } : x) })}/>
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
          </div>)}</div>)}
      </> : page === "Learning application plans" ? <>
        <div className="ops-overview">
          <div><strong>{applicationPlans.length}</strong><span>Plans for this training</span></div>
          <div><strong>{dueSoonPlans.length}</strong><span>Follow-ups due soon</span></div>
          <div><strong>{overduePlans.length}</strong><span>Follow-ups overdue</span></div>
        </div>
        <div className="work-summary"><div><strong>Follow-up after training</strong><p>Plans start three months after this session. Edit the date to match LTO’s agreed follow-up.</p></div>
          <button className="primary" onClick={() => open("application")}>Add learner plan</button></div>
        {applicationPlans.map(a => {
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
        {!applicationPlans.length && <div className="ops-empty"><span className="empty-step">1</span><div><h3>No learner plans yet</h3><p>Add a learner, a workplace objective and a follow-up date to record how the training will be used.</p></div>
          <button className="primary" onClick={() => open("application")}>Create first plan</button></div>}
      </> : <>
        <div className="ops-overview">
          <div><strong>{record.participants.length}</strong><span>Registered</span></div>
          <div><strong>{record.participants.filter(p => p.attended).length}</strong><span>Attended</span></div>
          <div><strong>{record.participants.filter(p => p.attended && (p.pre || p.post || p.evaluation)).length}</strong><span>With assessment records</span></div>
        </div>
        <div className="work-summary"><div><strong>{record.participants.filter(p => p.attended).length} attended · {record.participants.length} registered</strong>
          <p>{page === "Attendance" ? "Add participants and mark attendance after the session." : page === "Assessments" ? "Record pre and post results and learner evaluations." : "Certificates are available for participants marked as attended."}</p></div>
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
        {!record.participants.length && <div className="ops-empty"><span className="empty-step">1</span><div><h3>No participants recorded</h3><p>Start from Attendance, then return here to enter assessment results or prepare certificates.</p></div>
          {page === "Attendance" && <button className="primary" onClick={() => open("participant")}>Add first participant</button>}</div>}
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

\n