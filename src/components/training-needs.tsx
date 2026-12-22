"use client";

import { useRef, useState, type FormEvent } from "react";
import { baseCompetencies, blankCompetency, catalog, categories, gap, type Assessment, type Category, type Competency, type CompetencyReassessment, type Priority, type Rating } from "../lib/assessment";
import type { Training } from "../lib/training";
import type { SeminarRecord } from "../lib/workspace";
import { DatePicker } from "./ui/date-picker";
import { Dialog, DialogHeading } from "./ui/dialog";
import { DropdownMenu } from "./ui/dropdown-menu";
import styles from "./training-needs.module.css";

function Glyph({ kind }: { kind: "check" | "file" | "plus" | "arrow" | "search" }) {
  const paths = {
    check: <><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2m-7 9 3 3 5-6"/></>,
    file: <path d="M6 3h8l5 5v13H6zM14 3v6h5M9 13h7m-7 4h5"/>,
    plus: <path d="M12 5v14M5 12h14"/>,
    arrow: <path d="m9 6 6 6-6 6"/>,
    search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
  };
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[kind]}</svg>;
}
function formatDate(value: string) {
  return new Date(value + "T12:00:00").toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
}
function Badge({ status }: { status: Assessment["status"] }) {
  return <span className={styles.badge + " " + (status === "For review" ? styles.review : status === "Reviewed" ? styles.reviewed : "")}><i/>{status}</span>;
}
function RatingSelect({ label, value, onChange }: { label: string; value: Rating; onChange: (v: Rating) => void }) {
  return <DropdownMenu variant="select" label={label} value={value} onChange={v => onChange(v as Rating)}
    placeholder="Not rated" options={["1", "2", "3", "4", "N/A"].map((v, i) => ({ value: v, label: ["1 · Basic", "2 · Intermediate", "3 · Advanced", "4 · Superior", "N/A · Not applicable"][i] }))}/>;
}
function DetailsForm({ initial, onSave, onCancel }: {
  initial?: Assessment; onSave: (details: Pick<Assessment, "name" | "email" | "position" | "grade" | "office" | "supervisor" | "date" | "years" | "employment">, leadership: boolean) => void; onCancel: () => void;
}) {
  const [date, setDate] = useState(initial?.date ?? "");
  const [dateError, setDateError] = useState("");
  const [employment, setEmployment] = useState(initial?.employment ?? "Permanent");
  const [leadership, setLeadership] = useState(false);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!date) { setDateError("Choose an assessment date."); return; }
    const f = new FormData(e.currentTarget);
    const get = (key: string) => String(f.get(key) ?? "").trim();
    if (!get("name") || !get("position") || !get("office") || !get("supervisor")) return;
    const email = get("email").toLowerCase();
    onSave({ name: get("name"), email, position: get("position"), grade: get("grade"), office: get("office"), supervisor: get("supervisor"), date, years: get("years"), employment }, leadership);
  }
  return <form className="dialog-form assessment-form" onSubmit={submit}>
    <DialogHeading icon={<Glyph kind="check"/>} title={initial ? "Edit assessment details" : "New assessment"}
      description={initial ? "Update the employee’s assessment information." : "Enter the employee’s information to start an assessment."}/>
    <div className="dialog-body">
      <section className={styles.formSection} aria-labelledby="employee-information">
        <h3 id="employee-information">Employee information</h3>
        <div className={styles.formRow}>
          <label className="field-label">Employee name<input name="name" defaultValue={initial?.name} required maxLength={100}/></label>
          <label className="field-label">Work email<input name="email" type="email" defaultValue={initial?.email} maxLength={254} autoComplete="email"/></label>
          <label className="field-label">Position<input name="position" defaultValue={initial?.position} required maxLength={100}/></label>
          <label className="field-label">Office / division / unit<input name="office" defaultValue={initial?.office} required maxLength={100}/></label>
          <label className="field-label">Immediate supervisor<input name="supervisor" defaultValue={initial?.supervisor} required maxLength={100}/></label>
        </div>
      </section>
      <section className={styles.formSection} aria-labelledby="assessment-information">
        <h3 id="assessment-information">Assessment information</h3>
        <div className={styles.formRow}>
          <DatePicker label="Date of assessment" name="assessmentDate" value={date} error={dateError} onChange={v => { setDate(v); setDateError(""); }}/>
          <DropdownMenu variant="select" label="Employment status" value={employment} onChange={setEmployment}
            options={["Permanent", "Temporary", "Contractual", "Other"].map(v => ({ value: v, label: v }))}/>
          <label className="field-label">Salary grade<input name="grade" type="number" min="1" max="33" defaultValue={initial?.grade}/></label>
          <label className="field-label">Years in position<input name="years" type="number" min="0" max="70" step="0.5" defaultValue={initial?.years}/></label>
        </div>
      </section>
      {!initial && <label className={styles.checkLabel}>
        <input type="checkbox" checked={leadership} onChange={e => setLeadership(e.target.checked)}/>
        <span><strong>Include leadership competencies</strong><small>For positions with supervisory or management duties.</small></span>
      </label>}
    </div>
    <div className="dialog-footer"><button type="button" className="secondary" onClick={onCancel}>Cancel</button><button className="primary">{initial ? "Save changes" : "Save assessment"}</button></div>
  </form>;
}
function CompetencyForm({ competency, onSave, onCancel }: { competency: Competency; onSave: (c: Competency) => void; onCancel: () => void }) {
  const [self, setSelf] = useState(competency.self);
  const [supervisor, setSupervisor] = useState(competency.supervisor);
  const [target, setTarget] = useState(competency.target);
  const [training, setTraining] = useState(competency.training);
  const currentGap = gap({ ...competency, supervisor, target });
  return <form className="dialog-form" onSubmit={e => {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    onSave({ ...competency, self, supervisor, target, training, remarks: String(f.get("remarks") ?? "") });
  }}>
    <DialogHeading icon={<Glyph kind="check"/>} title={competency.name} description={competency.category + " competency"}/>
    <div className="dialog-body">
      <RatingSelect label="Employee self-rating" value={self} onChange={setSelf}/>
      <RatingSelect label="Supervisor rating" value={supervisor} onChange={setSupervisor}/>
      <RatingSelect label="Required proficiency" value={target} onChange={setTarget}/>
      <p className={styles.gapNote}>Gap from supervisor rating {currentGap === null ? "will appear when both ratings are entered." : "· " + currentGap}</p>
      <DropdownMenu variant="select" label="Training needed" value={training} onChange={v => setTraining(v as Competency["training"])}
        placeholder="Choose Yes or No" options={["Yes", "No"].map(v => ({ value: v, label: v }))}/>
      <label className="field-label">Remarks<input name="remarks" defaultValue={competency.remarks} maxLength={300}/></label>
    </div>
    <div className="dialog-footer"><button type="button" className="secondary" onClick={onCancel}>Cancel</button><button className="primary">Save ratings</button></div>
  </form>;
}
function AddCompetency({ existing, onSave, onCancel }: { existing: Competency[]; onSave: (c: Competency) => void; onCancel: () => void }) {
  const [value, setValue] = useState("");
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<"All" | Category>("All");
  const choices = categories.map(category => ({
    category,
    names: catalog[category].filter(name => !existing.some(c => c.category === category && c.name === name))
      .filter(name => (name + " " + category).toLowerCase().includes(query.trim().toLowerCase())),
  })).filter(c => (group === "All" || c.category === group) && c.names.length > 0);
  return <form className="dialog-form competency-form" onSubmit={e => {
    e.preventDefault(); if (!value) return;
    const [category, name] = value.split("|"); onSave(blankCompetency(category as Category, name));
  }}>
    <DialogHeading icon={<Glyph kind="plus"/>} title="Add competency" description="Choose a competency relevant to the employee’s duties."/>
    <div className={"dialog-body " + styles.catalogBody}>
      <label className="field-label">Search competencies
        <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by name or group"/>
      </label>
      <div className={styles.catalogGroups} aria-label="Competency group">
        {(["All", ...categories] as const).map(c => <button type="button" key={c} aria-pressed={group === c}
          onClick={() => setGroup(c)}>{c === "All" ? "All groups" : c}</button>)}
      </div>
      <div className={styles.catalogList} aria-label="Available competencies">
        {choices.map(({ category, names }) => <section key={category} className={styles.catalogSection}>
          <h3>{category}</h3>
          {names.map(name => {
            const key = category + "|" + name;
            return <button type="button" key={key} aria-pressed={value === key}
              className={styles.catalogChoice} onClick={() => setValue(key)}>
              <span>{name}</span>{value === key && <span className={styles.selectedText}>Selected</span>}
            </button>;
          })}
        </section>)}
        {!choices.length && <p className={styles.empty}>No available competencies match your search.</p>}
      </div>
    </div>
    <div className="dialog-footer">
      <span className={styles.selectionNote} aria-live="polite">{value ? "1 competency selected" : "Select one competency"}</span>
      <button type="button" className="secondary" onClick={onCancel}>Cancel</button><button className="primary" disabled={!value}>Add competency</button>
    </div>
  </form>;
}
function PriorityForm({ competencies, onSave, onCancel }: { competencies: Competency[]; onSave: (p: Priority) => void; onCancel: () => void }) {
  const [competency, setCompetency] = useState("");
  return <form className="dialog-form" onSubmit={e => {
    e.preventDefault(); if (!competency) return; const f = new FormData(e.currentTarget);
    onSave({ id: Date.now(), competency, intervention: String(f.get("intervention")).trim(), timeframe: String(f.get("timeframe")).trim() });
  }}>
    <DialogHeading icon={<Glyph kind="check"/>} title="Add development priority" description="Record a recommended learning intervention and timeframe."/>
    <div className="dialog-body">
      <DropdownMenu variant="select" label="Competency or development need" value={competency} onChange={setCompetency} options={competencies.map(c => ({ value: c.name, label: c.name }))}/>
      <label className="field-label">Recommended intervention<input name="intervention" required maxLength={150}/></label>
      <label className="field-label">Target / timeframe<input name="timeframe" required maxLength={80} placeholder="e.g. First quarter"/></label>
    </div>
    <div className="dialog-footer"><button type="button" className="secondary" onClick={onCancel}>Cancel</button><button className="primary" disabled={!competency}>Save priority</button></div>
  </form>;
}

type Mode = "new" | "edit" | "rating" | "competency" | "priority";
function ReassessmentForm({ options, competencies, onSave, onCancel }: {
  options: { training: Training; seminar: SeminarRecord }[]; competencies: Competency[];
  onSave: (item: Omit<CompetencyReassessment, "id" | "reviewer">) => void; onCancel: () => void;
}) {
  const [trainingId, setTrainingId] = useState(String(options[0]?.training.id ?? ""));
  const [competency, setCompetency] = useState("");
  const [rating, setRating] = useState<Rating>("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  return <form className="dialog-form" onSubmit={event => {
    event.preventDefault(); const values = new FormData(event.currentTarget);
    if (!trainingId || !competency || !rating) return;
    onSave({ trainingId: Number(trainingId), competency, date, rating, remarks: String(values.get("remarks") ?? "").trim() });
  }}>
    <DialogHeading icon={<Glyph kind="check"/>} title="Post-training competency review" description="Record the supervisor’s follow-up rating. Seminar test scores stay separate."/>
    <div className="dialog-body">
      <DropdownMenu variant="select" label="Attended training" value={trainingId} onChange={setTrainingId}
        options={options.map(({ training }) => ({ value: String(training.id), label: training.title + " · " + formatDate(training.date) }))}/>
      <DropdownMenu variant="select" label="Competency reviewed" value={competency} onChange={setCompetency}
        options={competencies.map(item => ({ value: item.name, label: item.name }))}/>
      <DatePicker label="Review date" name="reviewDate" value={date} onChange={setDate}/>
      <RatingSelect label="Supervisor’s current rating" value={rating} onChange={setRating}/>
      <label className="field-label">Evidence or comments<input name="remarks" maxLength={300} placeholder="What work or observation informed this rating?"/></label>
      <p className={styles.note}>This creates a dated review record. It does not overwrite the original Training Needs Assessment.</p>
    </div>
    <div className="dialog-footer"><button type="button" className="secondary" onClick={onCancel}>Cancel</button><button className="primary" disabled={!trainingId || !competency || !rating}>Save review</button></div>
  </form>;
}

export function TrainingNeeds({ assessments, onChange, trainings, seminars, reviewer, documents, onDocument, onUpload }: {
  assessments: Assessment[]; onChange: (a: Assessment[]) => void;
  trainings: Training[]; seminars: SeminarRecord[]; reviewer: string;
  documents: { id: number; name: string; period: string; status: string }[];
  onDocument: (id: number) => void; onUpload: () => void;
}) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"competencies" | "priorities">("competencies");
  const [category, setCategory] = useState<"All" | Category>("All");
  const [mode, setMode] = useState<Mode | "reassessment" | null>(null);
  const [ratingIndex, setRatingIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const visible = assessments.filter(a => (a.name + " " + a.office + " " + a.position).toLowerCase().includes(query.trim().toLowerCase()));
  const current = visible.find(a => a.id === selectedId) ?? visible[0];
  const reassessmentOptions = current?.status === "Reviewed" ? seminars.flatMap(seminar => {
    const training = trainings.find(item => item.id === seminar.trainingId);
    const attended = seminar.participants.some(participant => participant.attended && (current.email
      ? participant.email?.trim().toLowerCase() === current.email.trim().toLowerCase()
      : participant.name.trim().toLowerCase() === current.name.trim().toLowerCase()));
    return training && attended ? [{ training, seminar }] : [];
  }) : [];
  const gaps = current?.competencies.map(gap).filter((g): g is number => g !== null) ?? [];
  function open(next: Mode | "reassessment", index = 0) { setRatingIndex(index); setMode(next); dialog.current?.showModal(); }
  function close() { dialog.current?.close(); setMode(null); }
  function update(next: Assessment) { onChange(assessments.map(a => a.id === next.id ? next : a)); }
  return <div>
    <div className="page-heading">
      <div><h1>Training needs</h1><p className="intro">Review competency gaps and recommended learning interventions.</p></div>
      <button type="button" className="primary" onClick={() => open("new")}><Glyph kind="plus"/> New assessment</button>
    </div>
    <div className={styles.workspace}>
    <section className={styles.directory}>
      <div className={styles.directoryHead}><h2>Assessments</h2><span>{visible.length} of {assessments.length}</span></div>
      <label className={styles.search}><Glyph kind="search"/><span className="sr-only">Search assessments</span>
        <input type="search" placeholder="Search name or office" value={query} onChange={e => {
          setQuery(e.target.value); setSelectedId(null); setCategory("All");
        }}/></label>
      <div className={styles.records}>
        {visible.map(a => <button type="button" key={a.id} className={styles.record + (current?.id === a.id ? " " + styles.active : "")}
          aria-pressed={current?.id === a.id} onClick={() => { setSelectedId(a.id); setTab("competencies"); setCategory("All"); }}>
          <strong>{a.name}</strong><small>{a.position} · {a.office}</small><Badge status={a.status}/>
        </button>)}
        {!visible.length && <p className={styles.empty}>No assessments match your search.</p>}
      </div>
    </section>
    <section className={styles.detail}>
      {current ? <>
        <div className={styles.detailHead}>
          <div className={styles.identity}><p className={styles.kicker}>Training needs assessment · Annex A</p>
            <h2>{current.name}</h2><p>{current.position} · {current.office}</p></div>
          <div className={styles.headActions}><Badge status={current.status}/>
            <button type="button" className="secondary" onClick={() => open("edit")}>Edit details</button></div>
        </div>
        <dl className={styles.facts}>
          <div><dt>Assessment date</dt><dd>{formatDate(current.date)}</dd></div>
          <div><dt>Supervisor</dt><dd>{current.supervisor}</dd></div>
          <div><dt>Salary grade</dt><dd>{current.grade || "—"}</dd></div>
          <div><dt>Employment</dt><dd>{current.employment}</dd></div>
          <div><dt>Years in position</dt><dd>{current.years || "—"}</dd></div>
        </dl>
        <section className={styles.gapOverview} aria-label="Competency gap overview">
          <h3>Gap overview</h3>
          <div className={styles.summary}>
            <div><strong>{gaps.filter(g => g === 0).length}</strong><span>Maintain / monitor</span></div>
            <div><strong>{gaps.filter(g => g === 1).length}</strong><span>Targeted learning</span></div>
            <div><strong>{gaps.filter(g => g >= 2).length}</strong><span>Priority development</span></div>
            <div><strong>{current.competencies.length - gaps.length}</strong><span>Unrated / N/A</span></div>
          </div>
        </section>
        <div className={styles.tabs}>
          <button type="button" aria-pressed={tab === "competencies"} onClick={() => setTab("competencies")}>Competencies</button>
          <button type="button" aria-pressed={tab === "priorities"} onClick={() => setTab("priorities")}>Development priorities</button>
        </div>
        {tab === "competencies" ? <div className={styles.tabContent}>
          <div className={styles.tabTools}>
            <DropdownMenu variant="select" label="Competency group" value={category} onChange={v => setCategory(v as "All" | Category)}
              options={["All", ...categories].map(v => ({ value: v, label: v === "All" ? "All groups" : v }))}/>
            <button type="button" className="secondary" onClick={() => open("competency")}><Glyph kind="plus"/> Add competency</button>
          </div>
          <div className={styles.competencies}>
            {current.competencies.map((c, index) => (category === "All" || c.category === category) && <button type="button" key={c.category + c.name}
              className={styles.competency} onClick={() => open("rating", index)}>
              <span><small>{c.category}</small><strong>{c.name}</strong></span>
              <span className={styles.gap + (gap(c) !== null && gap(c)! >= 2 ? " " + styles.high : "")}>{gap(c) === null ? (c.target === "N/A" || c.supervisor === "N/A" ? "N/A" : "Unrated") : "Gap " + gap(c)}</span>
              <Glyph kind="arrow"/>
            </button>)}
            {!current.competencies.some(c => category === "All" || c.category === category) && <p className={styles.empty}>No competencies in this group yet.</p>}
          </div>
          <p className={styles.note}>Gap uses required proficiency minus supervisor rating, with negative results shown as zero. N/A and incomplete ratings are excluded.</p>
          <section className={styles.reassessmentHistory} aria-labelledby="reassessment-title">
            <div className={styles.priorityHeading}><div><h3 id="reassessment-title">Post-training reviews</h3>
              <p className={styles.note}>Dated supervisor ratings after attended training. Original TNA ratings remain unchanged.</p></div>
              {reassessmentOptions.length > 0 && <button type="button" className="secondary" onClick={() => open("reassessment")}><Glyph kind="plus"/> Record review</button>}
            </div>
            {current.reassessments?.length ? <ul>{current.reassessments.slice().sort((a, b) => b.date.localeCompare(a.date)).map(item => {
              const title = trainings.find(training => training.id === item.trainingId)?.title ?? "Training session";
              return <li key={item.id}><span><strong>{item.competency}</strong><small>{title} · {formatDate(item.date)} · Reviewed by {item.reviewer}</small>
                {item.remarks && <small>{item.remarks}</small>}</span><b>{item.rating === "N/A" ? "N/A" : "Rating " + item.rating}</b></li>;
            })}</ul> : <p className={styles.empty}>{reassessmentOptions.length ? "No post-training review recorded yet." : "A review can be recorded after this employee is marked attended for a training session."}</p>}
          </section>
        </div> : <div className={styles.tabContent}>
          <div className={styles.priorityHeading}><h3>Recommended interventions</h3><button type="button" className="secondary" disabled={current.priorities.length >= 4} onClick={() => open("priority")}><Glyph kind="plus"/> Add priority</button></div>
          {current.priorities.map((p, i) => <div className={styles.priority} key={p.id}><span>{i + 1}</span><div><strong>{p.competency}</strong><p>{p.intervention}</p><small>{p.timeframe}</small></div></div>)}
          {!current.priorities.length && <p className={styles.empty}>No development priorities recorded yet.</p>}
        </div>}
        <div className={styles.detailFooter}>
          {current.status !== "Reviewed" && <button type="button" className="secondary" onClick={() => update({ ...current, status: "Reviewed" })}>Mark reviewed</button>}
        </div>
      </> : <p className={styles.empty}>Select an assessment to view its details.</p>}
    </section>
    <section className={styles.documents}>
      <div className={styles.priorityHeading}><div><p className={styles.kicker}>Supporting files</p><h2>TNA documents</h2></div>
        <button type="button" className="secondary" onClick={onUpload}><Glyph kind="plus"/> Upload document</button></div>
      {documents.map(d => <button type="button" key={d.id} className={styles.docRow} onClick={() => onDocument(d.id)}>
        <Glyph kind="file"/><strong>{d.name}</strong><small>{d.period} · {d.status}</small><Glyph kind="arrow"/>
      </button>)}
    </section>
    <Dialog dialogRef={dialog} onClose={() => setMode(null)}>
      {mode === "new" && <DetailsForm onCancel={close} onSave={(details, leadership) => {
        const id = Date.now();
        onChange([{ ...details, id, status: "Draft", competencies: baseCompetencies(leadership), priorities: [] }, ...assessments]);
        setSelectedId(id); setQuery(""); setTab("competencies"); setCategory("All"); close();
      }}/>}
      {mode === "edit" && current && <DetailsForm initial={current} onCancel={close} onSave={details => { update({ ...current, ...details }); close(); }}/>}
      {mode === "rating" && current?.competencies[ratingIndex] && <CompetencyForm competency={current.competencies[ratingIndex]} onCancel={close}
        onSave={c => { update({ ...current, competencies: current.competencies.map((old, i) => i === ratingIndex ? c : old) }); close(); }}/>}
      {mode === "competency" && current && <AddCompetency existing={current.competencies} onCancel={close}
        onSave={c => { update({ ...current, competencies: [...current.competencies, c] }); setCategory(c.category); close(); }}/>}
      {mode === "priority" && current && <PriorityForm competencies={current.competencies} onCancel={close}
        onSave={p => { update({ ...current, priorities: [...current.priorities, p] }); close(); }}/>}
      {mode === "reassessment" && current && <ReassessmentForm options={reassessmentOptions} competencies={current.competencies}
        onCancel={close} onSave={item => { update({ ...current, reassessments: [...(current.reassessments ?? []), { ...item, id: Date.now(), reviewer }] }); close(); }}/>
      }
    </Dialog>
    </div>
  </div>;
}
