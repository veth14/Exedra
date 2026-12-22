"use client";

import { useRef, useState, type FormEvent } from "react";
import { type CalendarProposal, type CriticalActivity, type PlanGroup, planGroups, interventionTypes, planningConflicts, peso } from "../lib/annual-plan";
import { type Assessment, gap } from "../lib/assessment";
import { Dialog, DialogHeading } from "./ui/dialog";
import { DropdownMenu } from "./ui/dropdown-menu";
import { DatePicker } from "./ui/date-picker";
import styles from "./planning.module.css";

export function PlanningCalendar({ proposals, onChange, onPlans, lockedIds, assessments, initialYear, documents, onDocument, onUpload, activities, onActivities }: {
  proposals: CalendarProposal[]; onChange: (items: CalendarProposal[]) => void;
  onPlans: (year: number) => void; lockedIds: number[]; assessments: Assessment[]; initialYear: number;
  documents: { id: number; name: string; period: string; status: string }[];
  onDocument: (id: number) => void; onUpload: (year: number) => void;
  activities: CriticalActivity[]; onActivities: (items: CriticalActivity[]) => void;
}) {
  const [year, setYear] = useState(String(initialYear));
  const [filter, setFilter] = useState("All");
  const [editing, setEditing] = useState<CalendarProposal | null>(null);
  const [seed, setSeed] = useState<{ competency: string; title: string; participants: string; count: number; schedule: string;
    nominees: { id: number; name: string; position: string; office: string; email?: string }[] } | null>(null);
  const [nomineeIds, setNomineeIds] = useState<number[]>([]);
  const [showCandidates, setShowCandidates] = useState(false);
  const [exportMessage, setExportMessage] = useState("");
  const [exporting, setExporting] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [activityStart, setActivityStart] = useState("");
  const [activityEnd, setActivityEnd] = useState("");
  const [dateError, setDateError] = useState("");
  const activityDialog = useRef<HTMLDialogElement>(null);
  const [formVersion, setFormVersion] = useState(0);
  const [group, setGroup] = useState<PlanGroup>(planGroups[0]);
  const [mode, setMode] = useState<CalendarProposal["mode"]>("Face-to-face");
  const [priority, setPriority] = useState<CalendarProposal["priority"]>("Medium");
  const [type, setType] = useState<string>(interventionTypes[1]);
  const dialog = useRef<HTMLDialogElement>(null);
  const years = [...new Set([2027, initialYear, ...proposals.map(p => p.year), Number(year)])].sort();
  const items = proposals.filter(p => p.year === Number(year) && (filter === "All" || p.status === filter));
  const candidates = new Map<string, { competency: string; title: string; participants: string; count: number; schedule: string;
    nominees: { id: number; name: string; position: string; office: string; email?: string }[] }>();
  for (const assessment of assessments.filter(a => a.status === "Reviewed")) {
    for (const competency of assessment.competencies.filter(c => (gap(c) ?? 0) > 0)) {
      const priority = assessment.priorities.find(p => p.competency.toLowerCase() === competency.name.toLowerCase());
      const existing = candidates.get(competency.name);
      const office = assessment.position + " · " + assessment.office;
      if (existing) {
        existing.count++;
        if (!existing.participants.includes(office)) existing.participants += "; " + office;
        if (!existing.nominees.some(person => person.id === assessment.id)) existing.nominees.push({ id: assessment.id, name: assessment.name,
          position: assessment.position, office: assessment.office, email: assessment.email });
      } else candidates.set(competency.name, {
        competency: competency.name, title: priority?.intervention || competency.name,
        participants: office, count: 1, schedule: priority?.timeframe || "",
        nominees: [{ id: assessment.id, name: assessment.name, position: assessment.position, office: assessment.office, email: assessment.email }],
      });
    }
  }
  const nominationOptions = seed?.nominees ?? (editing?.sourceCompetency ? candidates.get(editing.sourceCompetency)?.nominees ?? [] : []);
  function open(item?: CalendarProposal, candidate?: typeof seed) {
    setFormVersion(v => v + 1);
    setEditing(item ?? null); setSeed(candidate ?? null); setGroup(item?.group ?? (candidate ? "Other interventions" : planGroups[0]));
    setMode(item?.mode ?? "Face-to-face"); setPriority(item?.priority ?? "Medium");
    setType(item?.type ?? interventionTypes[1]);
    setNomineeIds(item?.nomineeAssessmentIds?.slice() ?? candidate?.nominees.map(person => person.id) ?? []);
    setStartDate(item?.startDate ?? ""); setEndDate(item?.endDate ?? ""); setDateError("");
    dialog.current?.showModal();
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    if (!text("title") || !text("provider") || !text("participants") || !text("schedule") || !text("duration") || !text("objectives") || !text("type")) return;
    if (seed && nomineeIds.length === 0) { setDateError("Keep at least one employee selected, or cancel and create a general proposal instead."); return; }
    if ((endDate && (!startDate || endDate < startDate || !endDate.startsWith(text("year") + "-"))) || (startDate && !startDate.startsWith(text("year") + "-"))) {
      setDateError("Choose dates in the calendar year, with the end on or after the start."); return;
    }
    const item: CalendarProposal = {
      id: editing?.id ?? Date.now(), year: Number(text("year")), title: text("title"), group,
      type: text("type"), provider: text("provider"), participants: text("participants"), count: Number(text("count")),
      schedule: text("schedule"), duration: text("duration"), objectives: text("objectives"), budget: Number(text("budget")),
      mode, priority, status: "Proposed", sourceCompetency: editing?.sourceCompetency ?? seed?.competency,
      nomineeAssessmentIds: nomineeIds.length ? nomineeIds : undefined,
      startDate: startDate || undefined, endDate: endDate || undefined,
      facilitator: text("facilitator"), venueZone: text("venueZone"),
    };
    onChange(editing ? proposals.map(p => p.id === item.id ? item : p) : [...proposals, item]);
    setYear(String(item.year)); setFilter("All"); dialog.current?.close();
  }
  function consolidate(item: CalendarProposal) {
    onChange(proposals.map(p => p.id === item.id ? { ...p, status: "Consolidated" } : p));
  }
  function addActivity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = String(new FormData(event.currentTarget).get("title") ?? "").trim();
    if (!title || !activityStart || (activityEnd && activityEnd < activityStart)) {
      setDateError("Enter a title and valid dates."); return;
    }
    onActivities([...activities, { id: Date.now(), title, startDate: activityStart, endDate: activityEnd || activityStart }]);
    activityDialog.current?.close();
  }
  async function download() {
    setExporting(true); setExportMessage("");
    try {
      const response = await fetch("/api/calendar", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year: Number(year), proposals: proposals.filter(p => p.year === Number(year)) }) });
      if (!response.ok) throw new Error("Export failed");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a"); link.href = url; link.download = "LD-Calendar-CY-" + year + ".docx"; link.click();
      URL.revokeObjectURL(url); setExportMessage("Calendar Word template downloaded.");
    } catch { setExportMessage("The calendar could not be downloaded. Please try again."); }
    finally { setExporting(false); }
  }
  return <section className={styles.workspace} aria-label="Indicative L&D Calendar">
    <div className={styles.heading}>
      <div><h2>Indicative L&amp;D Calendar</h2><p>Review proposals and consolidate the entries that will feed the annual plan.</p></div>
      <div className={styles.headingActions}><button className="secondary" onClick={download} disabled={exporting}>Download Word</button>
        <button className="primary" onClick={() => open()}>+ Add proposal</button></div>
    </div>
    {exportMessage && <p role="status" className={styles.notice}>{exportMessage}</p>}
    <div className={styles.candidatePanel}>
      <button className={styles.candidateToggle} aria-expanded={showCandidates} onClick={() => setShowCandidates(!showCandidates)}>
        <span><strong>Suggestions from reviewed training needs</strong><small>{candidates.size} competencies with gaps</small></span>
        <span>{showCandidates ? "Hide" : "Review"} {showCandidates ? "−" : "+"}</span>
      </button>
      {showCandidates && <div className={styles.candidateList}>
        {[...candidates.values()].map(c => <div className={styles.signature} key={c.competency}>
          <div><strong>{c.competency}</strong><small>{c.count} {c.count === 1 ? "employee" : "employees"} · {c.participants}</small></div>
          <button className="secondary" disabled={proposals.some(p => p.year === Number(year) && p.sourceCompetency === c.competency)}
            onClick={() => open(undefined, c)}>Create proposal</button>
        </div>)}
        {!candidates.size && <p className={styles.empty}>Review training needs assessments to see suggestions.</p>}
      </div>}
    </div>
    <div className={styles.calendarPanel}>
      <div className={styles.toolbar}>
        <div className={styles.yearSelect}><DropdownMenu variant="select" label="Calendar year" value={year} onChange={setYear}
          options={years.map(y => ({ value: String(y), label: "CY " + y }))}/></div>
        <div className={styles.filters} aria-label="Proposal status">
          {["All", "Proposed", "Consolidated"].map(s => <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}>{s}</button>)}
        </div>
      </div>
      <div className={styles.listHeader}><strong>Calendar proposals</strong><span>{items.length} entries</span></div>
      <div className={styles.proposals}>{items.map(item => <article key={item.id} className={styles.proposal}>
        <div><div className={styles.eyebrow}>{item.priority} priority · {item.mode}</div><h3>{item.title}</h3>
          <p>{item.objectives}</p><div className={styles.facts}><span>{item.schedule}</span><span>{item.count} planned</span><span>{item.duration}</span><span>{item.provider}</span></div>
          {item.nomineeAssessmentIds?.length ? <p className={styles.nomineeLine}>{item.nomineeAssessmentIds.length} TNA nominee{item.nomineeAssessmentIds.length === 1 ? "" : "s"}: {item.nomineeAssessmentIds.map(id => assessments.find(a => a.id === id)?.name).filter(Boolean).join(", ")}</p> : null}
          {planningConflicts(item, proposals, activities).map(warning => <p className={styles.warning} key={warning}>{warning}</p>)}
        </div>
        <div className={styles.proposalActions}><span className={item.status === "Consolidated" ? styles.green : styles.amber}>{item.status}</span>
          <strong>{peso(item.budget)}</strong>
          {!lockedIds.includes(item.id) && <button className="secondary" onClick={() => open(item)}>Edit</button>}
          {item.status === "Proposed" && <button className="primary" onClick={() => consolidate(item)}>Consolidate</button>}
        </div>
      </article>)}
      {!items.length && <p className={styles.empty}>No proposals match this view.</p>}</div>
    </div>
    <div className={styles.next}><p>Consolidated entries can be selected for the Annual Training Interventions Plan.</p>
      <button className="secondary" onClick={() => onPlans(Number(year))}>Open annual plans →</button></div>
    <section className={styles.card}>
      <div className={styles.cardHead}><h3>Calendar documents</h3><button className="secondary" onClick={() => onUpload(Number(year))}>Upload signed copy</button></div>
      {documents.filter(d => d.period === "CY " + year).map(d => <button className={styles.docRow} key={d.id} onClick={() => onDocument(d.id)}>
        <strong>{d.name}</strong><span>{d.period} · {d.status}</span></button>)}
      {!documents.some(d => d.period === "CY " + year) && <p>No signed copies recorded for this year.</p>}
    </section>
    <section className={styles.card}>
      <div className={styles.cardHead}><h3>Agency activities</h3><button className="secondary" onClick={() => {
        setActivityStart(""); setActivityEnd(""); setDateError(""); activityDialog.current?.querySelector("form")?.reset(); activityDialog.current?.showModal();
      }}>Add activity</button></div>
      <p>Record critical agency activities for schedule conflict checks.</p>
      {activities.filter(a => a.startDate.startsWith(year)).map(a => <div className={styles.signature} key={a.id}>
        <div><strong>{a.title}</strong><small>{a.startDate} {a.endDate !== a.startDate ? "to " + a.endDate : ""}</small></div>
        <button className={styles.link} onClick={() => onActivities(activities.filter(x => x.id !== a.id))}>Remove</button>
      </div>)}
    </section>
    <Dialog dialogRef={dialog} onClose={() => { setEditing(null); setSeed(null); }}>
      <form key={formVersion} className="dialog-form" onSubmit={save}>
        <DialogHeading icon={<span>▤</span>} title={editing ? "Edit calendar proposal" : "Add calendar proposal"} description="Set the proposed details and priority for L&D review."/>
        <div className="dialog-body">
          <label className="field-label">Program title<input name="title" defaultValue={editing?.title ?? seed?.title} required/></label>
          <label className="field-label">Description and objectives<textarea name="objectives" defaultValue={editing?.objectives ?? (seed ? "Develop competency in " + seed.competency + "." : "")} required rows={3}/></label>
          <div className={styles.formGrid}>
            <label className="field-label">Calendar year<input name="year" type="number" min="1900" max="2100" defaultValue={editing?.year ?? Number(year)} required/></label>
            <DropdownMenu variant="select" label="Priority" value={priority} onChange={v => setPriority(v as typeof priority)} options={["High", "Medium", "Low"].map(v => ({ value: v, label: v }))}/>
            <DropdownMenu variant="select" label="ATIP section" value={group} onChange={v => setGroup(v as PlanGroup)} options={planGroups.map(v => ({ value: v, label: v }))}/>
            <DropdownMenu variant="select" label="Mode" value={mode} onChange={v => setMode(v as typeof mode)} options={["Online", "Face-to-face"].map(v => ({ value: v, label: v }))}/>
            <DropdownMenu variant="select" label="L&D intervention type" name="type" value={type} onChange={setType}
              options={interventionTypes.map(v => ({ value: v, label: v }))}/>
            {([["provider", "Provider or office"], ["participants", "Target participants"], ["schedule", "Proposed schedule"], ["duration", "Duration"]] as const).map(([key, label]) =>
              <label className="field-label" key={key}>{label}<input name={key} defaultValue={editing?.[key] ?? (key === "participants" ? seed?.participants : key === "schedule" ? seed?.schedule : undefined)} required/></label>)}
            <label className="field-label">Number of participants<input name="count" type="number" min="1" defaultValue={editing?.count ?? seed?.count ?? 1} required/></label>
            <label className="field-label">Estimated budget (₱)<input name="budget" type="number" min="0" defaultValue={editing?.budget ?? 0} required/></label>
          </div>
          {nominationOptions.length > 0 && <section className={styles.nominationPicker} aria-label="TNA nominees">
            <div><h3>Employees with this recorded gap</h3><p>Review the names before carrying them into the seminar attendance roster.</p></div>
            {nominationOptions.map(person => <label key={person.id}><input type="checkbox" checked={nomineeIds.includes(person.id)} onChange={event => setNomineeIds(current => event.target.checked
              ? [...current, person.id] : current.filter(id => id !== person.id))}/><span><strong>{person.name}</strong><small>{person.position} · {person.office}</small></span></label>)}
          </section>}
          <h3>Schedule checks</h3>
          <p className={styles.facts}>Add dates and shared resources to check for overlaps.</p>
          <div className={styles.formGrid}>
            <DatePicker label="Start date (optional)" name="startDate" value={startDate} onChange={setStartDate}/>
            <DatePicker label="End date (optional)" name="endDate" value={endDate} onChange={setEndDate}/>
            <label className="field-label">Facilitator<input name="facilitator" defaultValue={editing?.facilitator}/></label>
            <label className="field-label">Venue or zone<input name="venueZone" defaultValue={editing?.venueZone}/></label>
          </div>
          {(startDate || endDate) && <button type="button" className={styles.link} onClick={() => { setStartDate(""); setEndDate(""); }}>Clear dates</button>}
          {dateError && <p className={styles.warning} role="alert">{dateError}</p>}
        </div>
        <div className="dialog-footer"><button type="button" className="secondary" onClick={() => dialog.current?.close()}>Cancel</button><button className="primary" type="submit">Save proposal</button></div>
      </form>
    </Dialog>
    <Dialog dialogRef={activityDialog} onClose={() => setDateError("")}>
      <form className="dialog-form" onSubmit={addActivity}>
        <DialogHeading icon={<span>▤</span>} title="Add agency activity" description="Use dates to check for conflicts with training proposals."/>
        <div className="dialog-body">
          <label className="field-label">Activity title<input name="title" required/></label>
          <DatePicker label="Start date" name="activityStart" value={activityStart} onChange={setActivityStart}/>
          <DatePicker label="End date (optional)" name="activityEnd" value={activityEnd} onChange={setActivityEnd}/>
          {dateError && <p className={styles.warning} role="alert">{dateError}</p>}
        </div>
        <div className="dialog-footer"><button type="button" className="secondary" onClick={() => activityDialog.current?.close()}>Cancel</button>
          <button type="submit" className="primary">Save activity</button></div>
      </form>
    </Dialog>
  </section>;
}
