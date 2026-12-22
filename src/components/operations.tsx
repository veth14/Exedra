"use client";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { Training } from "../lib/training";
import { downloadFile, storeFile, newRecordId, defaultRoomReadiness, implementationChecklist, seminarForTraining, type ApplicationPlan, type Participant, type ProjectProfile, type Room, type RoomReadiness, type SeminarRecord, type Speaker, type Task, type WorkspaceData } from "../lib/workspace";
import { Dialog, DialogHeading } from "./ui/dialog";
import { DatePicker } from "./ui/date-picker";
import { DropdownMenu } from "./ui/dropdown-menu";

function fresh(id: number, nominees: WorkspaceData["assessments"] = []): SeminarRecord {
  return { trainingId: id, tasks: implementationChecklist.map(([phase, title], i) => ({ id: String(i), phase, title, done: false, owner: "", due: "" })),
    participants: nominees.map(person => ({ id: person.id, name: person.name, email: person.email, rsvp: person.email ? "Pending" : undefined,
      office: person.office, position: person.position, attended: false, pre: "", post: "", evaluation: "", certificate: false })), report: "" };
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
function printTrainingReport(training: Training, record: SeminarRecord, profile: ProjectProfile | undefined, applications: ApplicationPlan[]) {
  const win = window.open("", "_blank");
  if (!win) return false;
  win.opener = null;
  const participants = record.participants.map((person, index) => "<tr><td>" + (index + 1) + "</td><td><strong>" + esc(person.name) + "</strong><small>" + esc(person.position + (person.office ? " · " + person.office : "")) + "</small></td><td><span class='attendance " + (person.attended ? "present" : "absent") + "'>" + (person.attended ? "Present" : "Absent") + "</span></td><td>" + esc(person.pre || "—") + "</td><td>" + esc(person.post || "—") + "</td><td>" + esc(person.evaluation || "—") + "</td></tr>").join("");
  const tasks = record.tasks.map(task => "<tr><td>" + esc(task.phase) + "</td><td>" + esc(task.title) + "</td><td>" + esc(task.owner || "Unassigned") + "</td><td>" + esc(task.done ? "Complete" : "Not complete") + "</td></tr>").join("");
  const attendance = record.participants.filter(person => person.attended).length;
  const completedTasks = record.tasks.filter(task => task.done).length;
  const dateLabel = new Date(training.date + "T12:00:00").toLocaleDateString("en-PH", { dateStyle: "long" });
  win.document.write("<!doctype html><html><head><meta charset='utf-8'><title>Training completion report · " + esc(training.title) + "</title><style>" +
    "*{box-sizing:border-box}body{margin:0;background:#eef1f5;color:#202b3a;font:12px Arial,'Segoe UI',sans-serif}.sheet{width:210mm;min-height:297mm;margin:20px auto;padding:15mm 16mm;background:#fff;box-shadow:0 2px 12px #15243a20}.masthead{display:flex;align-items:center;justify-content:center;gap:13px;padding:2px 0 13px;border-bottom:3px solid #123f91}.masthead img{width:67px;height:67px;object-fit:contain}.agency{text-align:center}.agency .republic{font-size:10px;letter-spacing:.06em;color:#46546a}.agency strong{display:block;margin:4px 0;color:#183d78;font-size:15px;letter-spacing:.035em}.agency span{font-size:10px;color:#46546a}.document-kicker{margin:20px 0 5px;color:#a20e27;font-size:10px;font-weight:700;letter-spacing:.14em;text-transform:uppercase}.title{margin:0;color:#173b75;font-size:25px;line-height:1.18}.subtitle{margin:6px 0 17px;color:#5b6778;font-size:11px}.section{margin-top:17px;break-inside:avoid}.section-heading{display:flex;align-items:center;gap:8px;margin:0 0 9px;padding-bottom:6px;border-bottom:1px solid #ccd5e1;color:#173b75;font-size:13px}.section-heading i{width:4px;height:14px;background:#c8102e}.facts{display:grid;grid-template-columns:1fr 1fr;border:1px solid #d5dce6}.fact{min-height:47px;padding:8px 10px;border-right:1px solid #d5dce6;border-bottom:1px solid #d5dce6}.fact:nth-child(2n){border-right:0}.fact:nth-last-child(-n+2){border-bottom:0}.fact small,.metric small{display:block;margin-bottom:4px;color:#667388;font-size:9px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}.fact strong{font-size:11px;font-weight:600}.metrics{display:grid;grid-template-columns:repeat(4,1fr);border:1px solid #d5dce6}.metric{padding:10px;border-right:1px solid #d5dce6}.metric:last-child{border:0}.metric strong{display:block;margin-bottom:4px;color:#173b75;font-size:19px}.metric small{margin:0;text-transform:none;letter-spacing:0}.table{width:100%;border-collapse:collapse;font-size:10px}.table th{padding:7px 6px;background:#f0f3f7;color:#32435d;text-align:left;font-size:9px;letter-spacing:.035em}.table td{padding:7px 6px;border-bottom:1px solid #e0e5ec;vertical-align:top}.table small{display:block;margin-top:3px;color:#68758a;font-size:9px}.attendance{display:inline-block;padding:3px 6px;border-radius:10px;font-size:9px;font-weight:700}.present{color:#1d6447;background:#e7f2ec}.absent{color:#67552a;background:#f3efdf}.empty{padding:12px;border:1px dashed #cbd4df;color:#657287}.narrative{min-height:68px;padding:11px;border:1px solid #d5dce6;white-space:pre-wrap;line-height:1.5}.signatures{display:grid;grid-template-columns:1fr 1fr;gap:42px;margin-top:35px;break-inside:avoid}.signature{padding-top:7px;border-top:1px solid #758197}.signature strong{display:block;color:#25334a;font-size:10px}.signature span{display:block;margin-top:4px;color:#667388;font-size:9px}.footer{margin-top:22px;padding-top:8px;border-top:1px solid #d5dce6;color:#768195;font-size:9px;text-align:center}@media print{body{background:#fff}.sheet{width:auto;min-height:0;margin:0;padding:0;box-shadow:none}.section{break-inside:avoid}.table tr{break-inside:avoid}@page{size:A4 portrait;margin:14mm}}" +
    "</style></head><body><main class='sheet'><header class='masthead'><img src='/lto-seal.png' alt='Land Transportation Office seal'><div class='agency'><div class='republic'>Republic of the Philippines · Department of Transportation</div><strong>LAND TRANSPORTATION OFFICE</strong><span>Learning and Development</span></div></header>" +
    "<p class='document-kicker'>Learning and development · Session record</p><h1 class='title'>Training completion report</h1><p class='subtitle'>Official record of session delivery, attendance and follow-up</p>" +
    "<section class='section'><h2 class='section-heading'><i></i>Session information</h2><div class='facts'>" +
    "<div class='fact'><small>Training title</small><strong>" + esc(training.title) + "</strong></div><div class='fact'><small>Training date</small><strong>" + esc(dateLabel) + "</strong></div>" +
    "<div class='fact'><small>Time</small><strong>" + esc(training.time || "Not recorded") + "</strong></div><div class='fact'><small>Venue</small><strong>" + esc(training.venue || "Not recorded") + "</strong></div>" +
    "<div class='fact'><small>Host office</small><strong>" + esc(profile?.host || "Not recorded") + "</strong></div><div class='fact'><small>Project profile reference</small><strong>" + esc(profile?.reference || "Not recorded") + "</strong></div></div></section>" +
    "<section class='section'><h2 class='section-heading'><i></i>Session summary</h2><div class='metrics'><div class='metric'><strong>" + record.participants.length + "</strong><small>Registered</small></div><div class='metric'><strong>" + attendance + "</strong><small>Attended</small></div><div class='metric'><strong>" + (record.participants.length ? Math.round(attendance / record.participants.length * 100) + "%" : "—") + "</strong><small>Attendance rate</small></div><div class='metric'><strong>" + completedTasks + " / " + record.tasks.length + "</strong><small>Implementation tasks complete</small></div></div></section>" +
    "<section class='section'><h2 class='section-heading'><i></i>Participant attendance and assessment</h2>" + (participants ? "<table class='table'><thead><tr><th>#</th><th>Participant</th><th>Attendance</th><th>Pre</th><th>Post</th><th>Evaluation</th></tr></thead><tbody>" + participants + "</tbody></table>" : "<div class='empty'>No participants have been recorded for this session.</div>") + "</section>" +
    "<section class='section'><h2 class='section-heading'><i></i>Implementation checklist</h2>" + (tasks ? "<table class='table'><thead><tr><th>Stage</th><th>Task</th><th>Owner</th><th>Status</th></tr></thead><tbody>" + tasks + "</tbody></table>" : "<div class='empty'>No implementation tasks have been recorded.</div>") + "</section>" +
    "<section class='section'><h2 class='section-heading'><i></i>Workplace application follow-up</h2><div class='facts'><div class='fact'><small>Learning application plans recorded</small><strong>" + applications.length + "</strong></div><div class='fact'><small>Follow-up plans completed</small><strong>" + applications.filter(application => application.status === "Followed up").length + "</strong></div></div></section>" +
    "<section class='section'><h2 class='section-heading'><i></i>Findings and recommendations</h2><div class='narrative'>" + esc(record.report || "No findings or recommendations have been recorded.") + "</div></section>" +
    "<footer class='signatures'><div class='signature'><strong>Prepared by</strong><span>Name and signature · Date</span></div><div class='signature'><strong>Reviewed by</strong><span>Name and signature · Date</span></div></footer><div class='footer'>Learning and Development · Training completion report · " + esc(training.title) + "</div></main></body></html>");
  win.addEventListener("load", () => { win.focus(); win.print(); }, { once: true });
  win.document.close(); return true;
}
export function printCertificate(name: string, training: Training) {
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
const operationNav = ["Training work", "Implementation plans", "Learning application plans", "Speakers", "Attendance", "Assessments", "Certificates & reports", "Room controls"];
export function Operations({ page, data, update, staffName, allowed, onNavigate, trainingId, onTrainingIdChange }: {
  page: string; data: WorkspaceData; update: (patch: Partial<WorkspaceData>) => void; staffName: string;
  allowed: string[]; onNavigate: (page: string) => void; trainingId: string; onTrainingIdChange: (id: string) => void;
}) {
  const [editing, setEditing] = useState<"speaker" | "room" | "room-check" | "participant" | "application" | "task" | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [date, setDate] = useState("");
  const [phase, setPhase] = useState<Task["phase"]>("Preparation");
  const [taskViewPhase, setTaskViewPhase] = useState<Task["phase"]>("Preparation");
  const [applicationStatus, setApplicationStatus] = useState<ApplicationPlan["status"]>("Draft");
  const [applicationFilter, setApplicationFilter] = useState("All plans");
  const [roomChecks, setRoomChecks] = useState<RoomReadiness[]>([]);
  const [materialUpload, setMaterialUpload] = useState<"Presentation material" | "Speaker confirmation" | null>(null);
  const presentationInput = useRef<HTMLInputElement>(null);
  const confirmationInput = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [roomFilter, setRoomFilter] = useState("All rooms");
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const availableTrainings = data.trainings.filter(t => t.status === "Approved");
  const id = Number(trainingId || availableTrainings[0]?.id || 0);
  const training = data.trainings.find(t => t.id === id);
  const record = data.seminars.find(r => r.trainingId === id) ?? (training ? seminarForTraining(training, data.assessments) : fresh(id));
  function saveRecord(next: SeminarRecord) {
    update({ seminars: [...data.seminars.filter(r => r.trainingId !== id), next] });
  }
  async function addMaterial(event: ChangeEvent<HTMLInputElement>, category: "Presentation material" | "Speaker confirmation") {
    const input = event.currentTarget;
    const file = input.files?.[0]; input.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setError("Session files must be up to 5 MB each."); return; }
    if ((record.materials?.length ?? 0) >= 20) { setError("This session already has 20 attached files. Remove an old copy before adding another."); return; }
    setMaterialUpload(category); setError("");
    try {
      const stored = await storeFile(file);
      saveRecord({ ...record, materials: [...(record.materials ?? []), { id: newRecordId(), category, file: stored }] });
    } catch { setError("The session file could not be saved."); }
    finally { setMaterialUpload(null); }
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
      const email = str("email").toLowerCase();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError("Enter a valid work email or leave it blank."); return; }
      const previous = record.participants.find(p => p.id === editId);
      const item: Participant = { id: editId ?? newId, name: str("name"), email, rsvp: email ? previous?.rsvp ?? "Pending" : undefined,
        office: str("office"), position: str("position"),
        attended: f.get("attended") === "on", pre: str("pre"), post: str("post"), evaluation: str("evaluation"), certificate: false };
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
  const trainingPicker = <DropdownMenu variant="select" label="Training session" value={String(id)} onChange={onTrainingIdChange}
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
    "Training work": { number: "", section: "SESSION WORK", description: "See what each approved session still needs, then continue with the next step." },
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
    <nav className="ops-local-nav" aria-label="Training work pages"><div>
      {operationNav.filter(item => allowed.includes(item)).map(item => <button key={item} aria-current={page === item ? "page" : undefined}
        onClick={() => onNavigate(item)}>{item}</button>)}
    </div></nav>
    <header className="ops-page-heading"><span className="ops-page-number">{details.number}</span>
      <div className="ops-page-title"><p>{details.section}</p><h2>{page}</h2><span>{details.description}</span></div>
      {page === "Speakers" && <button className="primary" onClick={() => open("speaker")}>Add speaker</button>}
      {page === "Room controls" && <button className="primary" onClick={() => open("room")}>Add room</button>}
    </header>
    {page === "Training work" ? <>
      <div className="training-work-summary">
        <div><strong>{availableTrainings.length}</strong><span>Approved sessions</span></div>
        <div><strong>{availableTrainings.reduce((total, item) => total +
          (data.seminars.find(entry => entry.trainingId === item.id) ?? fresh(item.id)).tasks.filter(task => !task.done).length, 0)}</strong><span>Checklist items open</span></div>
        <div><strong>{data.applications.filter(item => item.status !== "Followed up" && item.followUp <= today).length}</strong><span>Follow-ups due</span></div>
      </div>
      {!availableTrainings.length ? <div className="ops-empty"><div><h3>No approved sessions yet</h3><p>Approved trainings will appear here when there is work to prepare or complete.</p></div>
        <button className="secondary" onClick={() => onNavigate("Trainings")}>Open trainings</button></div> :
        <div className="training-work-list">{availableTrainings.slice().sort((a, b) => a.date.localeCompare(b.date)).map(item => {
          const itemRecord = data.seminars.find(entry => entry.trainingId === item.id) ?? seminarForTraining(item, data.assessments);
          const openTasks = itemRecord.tasks.filter(task => !task.done);
          const phases: Task["phase"][] = ["Preparation", "Delivery", "Closure"];
          const attended = itemRecord.participants.filter(person => person.attended).length;
          const awaitingReplies = itemRecord.participants.filter(person => person.email && (person.rsvp ?? "Pending") === "Pending").length;
          const nextTask = openTasks[0];
          const nextTaskName = nextTask?.title.toLowerCase() ?? "";
          const nextPage = nextTaskName.includes("assessment") ? "Assessments" : nextTaskName.includes("attendance") ? "Attendance" :
            nextTask?.phase === "Closure" ? "Certificates & reports" : nextTask ? "Implementation plans" : "Certificates & reports";
          const nextLabel = nextTaskName.includes("assessment") ? "Continue with assessments" : nextTaskName.includes("attendance") ? "Continue with attendance" :
            nextTask?.phase === "Closure" ? "Continue session closeout" : nextTask ? "Continue preparation" : "Review session records";
          return <article className="training-work-card" key={item.id}>
            <header><div><small>{new Date(item.date + "T12:00:00").toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}</small>
              <h3>{item.title}</h3><p>{item.time || "Time not set"} <span>·</span> {item.venue || "Venue not set"}</p></div>
              <span className={openTasks.length ? "training-work-state in-progress" : "training-work-state complete"}>{openTasks.length ? "Work in progress" : "Checklist complete"}</span></header>
            <div className="training-work-progress" aria-label={openTasks.length + " checklist items remaining"}>
              {phases.map(phase => { const items = itemRecord.tasks.filter(task => task.phase === phase); const done = items.filter(task => task.done).length;
                return <div key={phase}><span>{phase}</span><strong>{done} / {items.length}</strong><i><b style={{ width: (items.length ? done / items.length * 100 : 0) + "%" }}/></i></div>;
              })}
            </div>
            <footer><span>{itemRecord.participants.length} recorded <i>·</i> {item.participants} planned <i>·</i> {attended} attended{awaitingReplies ? <><i> · </i>{awaitingReplies} awaiting reply</> : null} <i>·</i> {data.applications.filter(plan => plan.trainingId === item.id).length} learning plans</span>
              <button className="primary" onClick={() => { onTrainingIdChange(String(item.id)); onNavigate(nextPage); }}>{nextLabel}<span aria-hidden="true">→</span></button></footer>
          </article>;
        })}</div>}
    </> : page === "Speakers" ? <>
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
        <section className="session-materials work-group" aria-labelledby="session-materials-title">
          <div className="session-materials-heading"><div><h3 id="session-materials-title">Session materials</h3>
            <p>Keep presentation files and speaker confirmations with this training record.</p></div>
            <span>{record.materials?.length ?? 0} files</span></div>
          <div className="session-material-actions">
            <button className="secondary" disabled={materialUpload !== null} onClick={() => presentationInput.current?.click()}>
              {materialUpload === "Presentation material" ? "Adding file…" : "Add presentation material"}</button>
            <input ref={presentationInput} type="file" className="session-file-input" accept=".pdf,.ppt,.pptx,.doc,.docx" onChange={event => void addMaterial(event, "Presentation material")}/>
            <button className="secondary" disabled={materialUpload !== null} onClick={() => confirmationInput.current?.click()}>
              {materialUpload === "Speaker confirmation" ? "Adding file…" : "Add speaker confirmation"}</button>
            <input ref={confirmationInput} type="file" className="session-file-input" accept=".pdf,.doc,.docx" onChange={event => void addMaterial(event, "Speaker confirmation")}/>
          </div>
          {record.materials?.length ? <ul className="session-material-list">{record.materials.map(material => <li key={material.id}>
            <span><strong>{material.file.name}</strong><small>{material.category} · {Math.max(1, Math.ceil(atob(material.file.content).length / 1024))} KB</small></span>
            <div><button className="text-action" onClick={() => downloadFile(material.file)}>Download</button>
              <button className="text-action" onClick={() => { if (window.confirm("Remove " + material.file.name + " from this session?"))
                saveRecord({ ...record, materials: record.materials?.filter(item => item.id !== material.id) }); }}>Remove</button></div>
          </li>)}</ul> : <p className="session-material-empty">No session files yet. Add the approved slides or a speaker’s confirmation letter when available.</p>}
        </section>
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
          <p>{page === "Attendance" ? record.participants.some(p => training?.nomineeAssessmentIds?.includes(p.id)) ?
            "TNA nominees are listed below. Check their work emails, then send the invitation through your usual channel. Mark attendance when they arrive." :
            "Mark attendance as each person arrives, or add a participant before the session. Work email links the record to their Exedra learning page; notify them through your usual channel." :
            page === "Assessments" ? "Enter pre and post results and any participant evaluation." : "Only participants marked as attended can receive a certificate."}</p></div>
          {page === "Attendance" && <button className="primary" onClick={() => open("participant")}>Add participant</button>}</div>
        {record.participants.length > 0 && <div className="ops-tools"><label>Search participants<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Name, office or position"/></label></div>}
        {visibleParticipants.map(p => <article className="participant-card" key={p.id}><div className="participant-main"><div className="participant-initial">{p.name.trim().charAt(0).toUpperCase()}</div><div><h3>{p.name}</h3><p>{p.position} · {p.office}</p></div></div>
          {page === "Attendance" && p.email && <span className={"rsvp-state rsvp-" + (p.rsvp ?? "Pending").toLowerCase()}>{p.rsvp === "Going" ? "Going" : p.rsvp === "Unable" ? "Can’t attend" : "Awaiting response"}</span>}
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
          <button className="secondary" onClick={() => { if (!printTrainingReport(training, record,
            data.profiles.find(p => p.id === training.profileId), applicationPlans)) setError("Allow pop-ups to print the report."); }}>Print training report</button></div>}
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
          {editing === "participant" && <>{field("Full name", "name", participant?.name)}{field("Work email", "email", participant?.email, false, "email")}{field("Office", "office", participant?.office)}{field("Position", "position", participant?.position)}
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

