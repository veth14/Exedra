"use client";

import Image from "next/image";
import { useRef, useState, type FormEvent } from "react";

type IconName = "grid" | "calendar" | "book" | "check" | "file" | "users" | "pin" | "clock" | "arrow" | "plus" | "chevron" | "more" | "close";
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
};
function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

type Training = { id: number; title: string; date: string; venue: string; time: string; status: "Approved" | "Pending" | "Draft"; participants: number };
const initial: Training[] = [
  { id: 1, title: "Records Management Workshop", date: "2027-01-14", venue: "LTO Bulwagan", time: "9:00 AM – 12:00 PM", status: "Approved", participants: 28 },
  { id: 2, title: "Public Service Ethics", date: "2027-01-21", venue: "LTO Conference Room", time: "1:00 PM – 4:00 PM", status: "Pending", participants: 32 },
  { id: 3, title: "Digital Records Orientation", date: "2027-02-04", venue: "LTO Bulwagan", time: "9:00 AM – 12:00 PM", status: "Approved", participants: 26 },
];
const nav: { label: string; icon: IconName }[] = [
  { label: "Overview", icon: "grid" }, { label: "Trainings", icon: "book" },
  { label: "Calendar", icon: "calendar" }, { label: "Training needs", icon: "check" },
  { label: "Annual plans", icon: "file" },
];
const extras = ["Implementation plans", "Learning application plans", "Speakers", "Attendance", "Assessments", "Certificates & reports", "Room controls"];
const homeTasks = [
  { title: "Review training needs", description: "Check employee assessments and development needs.", page: "Training needs" },
  { title: "Prepare the L&D calendar", description: "Review proposed programs, dates and budgets.", page: "Calendar" },
  { title: "Review annual plans", description: "Check training proposals and signature status.", page: "Annual plans" },
  { title: "Track training activities", description: "Open implementation plans and supporting documents.", page: "Implementation plans" },
  { title: "Follow up on learning", description: "Review learning application plans after training.", page: "Learning application plans" },
];
type PlanningDocument = { id: number; name: string; short: string; period: string; status: string; description: string; file?: File };
const initialDocuments: PlanningDocument[] = [
  { id: 1, name: "Training Needs Assessment", short: "TNA · Annex A", period: "CY 2027", status: "For review", description: "Employee and supervisor ratings, required competencies, and recommended learning interventions." },
  { id: 2, name: "Indicative L&D Calendar", short: "Training proposals", period: "CY 2027", status: "Draft", description: "Proposed programs, target participants, schedules, delivery modes and estimated budgets. Calendar inclusion does not authorize spending." },
  { id: 3, name: "Annual Training Interventions Plan", short: "ATIP · Annex B", period: "CY 2027", status: "Awaiting signature", description: "Annual interventions, cost allocations, tentative schedules and the required signatories." },
  { id: 4, name: "Implementation Plan", short: "Training activities", period: "CY 2027", status: "In progress", description: "Pre-conduct, actual-conduct and post-conduct tasks, owners and supporting documents for an approved training." },
  { id: 5, name: "Learning Application Plan", short: "LAP · Annex D", period: "After training", status: "Not started", description: "Learner and supervisor commitments, activities, success indicators, resources and follow-up schedule." },
];
function dateParts(date: string) {
  const d = new Date(date + "T12:00:00");
  return { month: d.toLocaleDateString("en-PH", { month: "short" }).toUpperCase(), day: String(d.getDate()).padStart(2, "0"), full: d.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }) };
}
function DateTile({ date }: { date: string }) {
  const d = dateParts(date);
  return <div className="date-tile"><span>{d.month}</span><strong>{d.day}</strong></div>;
}
function Status({ status }: { status: Training["status"] }) {
  return <span className={"status " + status.toLowerCase()}><i />{status}</span>;
}
function DocumentList({ documents, onOpen }: { documents: PlanningDocument[]; onOpen: (id: number) => void }) {
  return <div className="document-list">
    {documents.map(doc => <button className="document-row" key={doc.id} onClick={() => onOpen(doc.id)}>
      <span className="document-icon"><Icon name="file" size={20}/></span>
      <span className="document-name"><strong>{doc.name}</strong><small>{doc.short} · {doc.period}</small></span>
      <span className={"doc-status " + (doc.status === "For review" ? "review" : "")}>{doc.status}</span>
      <span className="row-arrow"><Icon name="chevron" size={17}/></span>
    </button>)}
  </div>;
}

function TrainingList({ items, onOpen }: { items: Training[]; onOpen: (id: number) => void }) {
    return <div className="training-list">
      {items.length === 0 && <p className="empty">There are no training records here yet.</p>}
      {items.map(t => <button className="training-row" key={t.id} onClick={() => onOpen(t.id)}>
        <DateTile date={t.date} />
        <span className="row-title"><strong>{t.title}</strong><small><Icon name="pin" size={15}/>{t.venue}</small></span>
        <Status status={t.status}/><span className="row-arrow"><Icon name="chevron" size={18}/></span>
      </button>)}
    </div>;
  }

export default function Home() {
  const [trainings, setTrainings] = useState(initial);
  const [documents, setDocuments] = useState(initialDocuments);
  const [page, setPage] = useState("Overview");
  const [menu, setMenu] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [modal, setModal] = useState<"new" | "detail" | "upload" | "document" | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const sorted = [...trainings].sort((a, b) => a.date.localeCompare(b.date));


  const current = trainings.find(t => t.id === selected);
  const currentDocument = documents.find(d => d.id === selectedDocument);
  function go(label: string) { setPage(label); setMenu(false); setMobileNav(false); setNotice(""); }
  function open(kind: "new" | "detail" | "upload" | "document", id?: number) {
    setSelected(id ?? null); setSelectedDocument(kind === "document" ? id ?? null : null); setModal(kind);
    dialog.current?.showModal();
  }
  function close() { dialog.current?.close(); setModal(null); }
  function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const file = data.get("file");
    const template = initialDocuments.find(d => d.id === Number(data.get("type")));
    if (!(file instanceof File) || !file.size || !template) return;
    setDocuments(old => [{ ...template, id: Date.now(), status: "For review", file, period: "Uploaded file" }, ...old]);
    close(); setPage("Overview"); setNotice("Document added to this preview session.");
  }
  function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const title = String(data.get("title")).trim();
    const venue = String(data.get("venue")).trim();
    if (!title || !venue) return;
    setTrainings(old => [...old, { id: Date.now(), title, venue, date: String(data.get("date")), time: "Time to be confirmed", status: "Draft", participants: 0 }]);
    close(); setPage("Trainings"); setNotice("Training draft saved for this session.");
  }
  function approve(id: number) {
    setTrainings(old => old.map(t => t.id === id ? { ...t, status: "Approved" } : t));
    close(); setNotice("Proposal marked approved in this preview.");
  }
  return <div className={"app" + (page === "Overview" ? " home-view" : "")}>
    <header className="site-header">
      <div className="header-inner">
        <button className="brand" onClick={() => go("Overview")} aria-label="Exedra overview">
          <Image src="/lto-seal.png" alt="Land Transportation Office seal" width={52} height={52} priority />
          <span><strong>Exedra</strong><small>Learning &amp; Development</small></span>
        </button>
        <div className="header-actions">
          <div className="account"><span className="avatar">LD</span><span><b>L&amp;D Office</b><small>Staff workspace</small></span></div>
        </div>
      </div>
      <div id="section-navigation" className="nav-border">
        <button className="mobile-nav-toggle" aria-expanded={mobileNav} aria-controls="main-navigation" onClick={() => { setMobileNav(!mobileNav); setMenu(false); }}>
          <Icon name="grid" size={18}/>{mobileNav ? "Close navigation" : "Navigation"}<span>{page}</span>
        </button>
        <nav id="main-navigation" className={mobileNav ? "nav-inner mobile-open" : "nav-inner"} aria-label="Main navigation">
        {nav.map(n => <button key={n.label} className={page === n.label ? "nav-link active" : "nav-link"} aria-current={page === n.label ? "page" : undefined} onClick={() => go(n.label)}><Icon name={n.icon} size={18}/>{n.label}</button>)}
        <div className="more-wrap">
          <button className={extras.includes(page) ? "nav-link active" : "nav-link"} aria-expanded={menu} onClick={() => setMenu(!menu)}><Icon name="more" size={19}/>More</button>
          {menu && <div className="more-menu">{extras.map(n => <button key={n} onClick={() => go(n)}>{n}</button>)}</div>}
        </div>
      </nav></div>
    </header>
    <main className="main-content">
      {notice && <div className="feedback" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss message"><Icon name="close" size={16}/></button></div>}
      {page === "Overview" ? <div className="home-layout">
        <section className="home-intro">
          <p className="home-kicker">L&amp;D workspace</p>
          <h1>Training workspace</h1>
          <p className="home-description">Choose a task to continue planning, conducting or following up on training.</p>
          <button className="primary" onClick={() => open("upload")}><Icon name="plus" size={18}/>Upload a document</button>
          <button className="home-schedule-link" onClick={() => go("Trainings")}>View training schedule <Icon name="arrow" size={17}/></button>
        </section>
        <section className="task-index" aria-labelledby="task-heading">
          <div className="task-index-heading"><h2 id="task-heading">Choose a task</h2><span>Training workflow</span></div>
          <div className="task-index-list">{homeTasks.map((task, index) => <button className="task-index-row" key={task.page} onClick={() => go(task.page)}>
            <span className="task-index-number">{String(index + 1).padStart(2, "0")}</span>
            <span className="task-index-copy"><strong>{task.title}</strong><small>{task.description}</small></span>
            <Icon name="arrow" size={21}/>
          </button>)}</div>
        </section>
      </div> : <>
        <div className="page-heading">
          <div><h1>{page}</h1><p className="intro">{page === "Trainings" ? "View and manage your training records." : page === "Calendar" ? "Review proposed training interventions and schedules." : page === "Annual plans" ? "Review annual plans and their signature status." : page === "Training needs" ? "Review employee learning needs before planning training." : "Learning and Development workspace."}</p></div>
          {page === "Trainings" && <button className="primary" onClick={() => open("new")}><Icon name="plus" size={19}/>Plan a training</button>}
        </div>
        {["Training needs", "Calendar", "Annual plans", "Implementation plans", "Learning application plans", "Documents"].includes(page) ?
          <section className="document-panel module-panel">
            <div className="workspace-section-heading"><div><h2>{page === "Documents" ? "All planning documents" : page === "Calendar" ? "Indicative L&D Calendar" : page}</h2><p>Open a document to see its details.</p></div></div>
            <DocumentList documents={documents.filter(d => page === "Documents" || (page === "Training needs" && d.name === "Training Needs Assessment") || (page === "Calendar" && d.name === "Indicative L&D Calendar") || (page === "Annual plans" && d.name === "Annual Training Interventions Plan") || (page === "Implementation plans" && d.name === "Implementation Plan") || (page === "Learning application plans" && d.name === "Learning Application Plan"))} onOpen={id => open("document", id)}/>
            <button className="panel-link" onClick={() => open("upload")}>Upload a document <Icon name="plus" size={16}/></button>
          </section> : page === "Trainings" ?
          <section className="upcoming"><div className="section-heading"><h2>Training records</h2></div>
            <TrainingList items={sorted} onOpen={id => open("detail", id)}/>
          </section> :
          <section className="upcoming"><div className="section-heading"><h2>{page}</h2></div><p className="empty">This area is planned for a later stage.</p><button className="text-action back" onClick={() => go("Overview")}>Back to overview <Icon name="arrow" size={17}/></button></section>}
      </>}
      <p className="preview-label">Exedra workspace preview · Sample data</p>
    </main>
    <dialog ref={dialog} onClose={() => setModal(null)} className="dialog">
      <button className="close-button" onClick={close} aria-label="Close dialog"><Icon name="close"/></button>
      {modal === "upload" ? <form onSubmit={upload}>
        <h2>Upload document</h2><p className="dialog-intro">Choose a document type and file. This preview keeps files in the current session only.</p>
        <label>Document type<select name="type" required defaultValue=""><option value="" disabled>Select a type</option>{initialDocuments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
        <label>File<input name="file" type="file" accept=".doc,.docx,.pdf" required/></label>
        <div className="dialog-actions"><button type="button" className="secondary" onClick={close}>Cancel</button><button className="primary" type="submit">Add document</button></div>
      </form> : modal === "document" && currentDocument ? <div>
        <p className="section-kicker">{currentDocument.short}</p><h2>{currentDocument.name}</h2>
        <p className="dialog-intro">{currentDocument.description}</p>
        <dl><div><dt>Period</dt><dd>{currentDocument.period}</dd></div><div><dt>Status</dt><dd>{currentDocument.status}</dd></div>
        {currentDocument.file && <div><dt>File</dt><dd>{currentDocument.file.name}</dd></div>}</dl>
        <div className="dialog-actions"><button className="secondary" onClick={close}>Close</button>
          {currentDocument.file && <button className="primary" onClick={() => {
            const file = currentDocument.file;
            if (!file) return;
            const url = URL.createObjectURL(file);
            const link = document.createElement("a"); link.href = url; link.download = file.name; link.click();
            URL.revokeObjectURL(url);
          }}>Download file</button>}
        </div>
      </div> : modal === "new" ? <form onSubmit={create}>
        <h2>Plan a training</h2><p className="dialog-intro">Start a draft with the basic details.</p>
        <label>Training name<input name="title" required maxLength={100} placeholder="e.g. Records Management Workshop"/></label>
        <label>Proposed date<input name="date" type="date" required/></label>
        <label>Venue<input name="venue" required maxLength={100} placeholder="e.g. LTO Bulwagan"/></label>
        <div className="dialog-actions"><button type="button" className="secondary" onClick={close}>Cancel</button><button className="primary" type="submit">Save draft</button></div>
      </form> : modal === "detail" && current ? <div>
        <p className="section-kicker">Training details</p><h2>{current.title}</h2><Status status={current.status}/>
        <dl><div><dt>Date</dt><dd>{dateParts(current.date).full}</dd></div><div><dt>Venue</dt><dd>{current.venue}</dd></div><div><dt>Time</dt><dd>{current.time}</dd></div><div><dt>Participants</dt><dd>{current.participants}</dd></div></dl>
        <div className="dialog-actions"><button className="secondary" onClick={close}>Close</button>{current.status === "Pending" && <button className="primary" onClick={() => approve(current.id)}>Approve proposal</button>}</div>
      </div> : null}
    </dialog>
  </div>;
}

