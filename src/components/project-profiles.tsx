"use client";
import { useRef, useState, type FormEvent } from "react";
import { linkedProposals, planStatus, peso, type AnnualPlan, type CalendarProposal } from "../lib/annual-plan";
import { downloadFile, storeFile, newRecordId, type ProjectProfile } from "../lib/workspace";
import type { Training } from "../lib/training";
import { Dialog, DialogHeading } from "./ui/dialog";
import { DatePicker } from "./ui/date-picker";
import { DropdownMenu } from "./ui/dropdown-menu";
import type { Speaker } from "../lib/workspace";

export function profileFunding(profile: ProjectProfile, plans: AnnualPlan[]) {
  const plan = plans.find(p => p.id === profile.planId);
  const funded = (plan?.funding ?? []).filter(f => f.interventionId === profile.interventionId && f.reference === profile.reference)
    .reduce((sum, f) => sum + f.amount, 0);
  const cost = profile.budget.reduce((sum, b) => sum + b.amount, 0);
  const intervention = plan?.interventions.find(i => i.id === profile.interventionId);
  const allocation = (intervention?.inHouse ?? 0) + (intervention?.atip ?? 0);
  const eligible = Boolean(plan && planStatus(plan) === "Approval recorded" && profile.status === "Approved" && cost > 0 && cost <= allocation && funded >= cost);
  return { funded, cost, allocation, eligible };
}
export function ProjectProfiles({ profiles, onChange, plans, proposals, trainings, speakers, onSchedule, onPlans }: {
  profiles: ProjectProfile[]; onChange: (v: ProjectProfile[]) => void; plans: AnnualPlan[]; proposals: CalendarProposal[];
  trainings: Training[]; speakers: Speaker[]; onSchedule: (p: ProjectProfile) => void; onPlans: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<ProjectProfile | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All profiles");
  const sources = plans.filter(p => planStatus(p) === "Approval recorded").flatMap(p =>
    p.interventions.flatMap(i => linkedProposals(i).flatMap(id => {
      const proposal = proposals.find(x => x.id === id);
      const alreadyPrepared = profiles.some(profile => profile.planId === p.id && profile.interventionId === i.id && profile.proposalId === id);
      return proposal && !alreadyPrepared ? [{ key: p.id + "/" + i.id + "/" + id, plan: p, intervention: i, proposal }] : [];
    })));
  const visible = profiles.filter(p => (filter === "All profiles" || (filter === "Scheduled" ? trainings.some(t => t.profileId === p.id) :
    filter === "Ready to schedule" ? profileFunding(p, plans).eligible && !trainings.some(t => t.profileId === p.id) :
    filter === "Drafts" ? p.status === "Draft" : filter === "Funding needed" ? p.status === "Approved" && !profileFunding(p, plans).eligible : false)) &&
    (!query || (p.reference + " " + p.title + " " + p.venue).toLowerCase().includes(query.toLowerCase())));
  const readyCount = profiles.filter(p => profileFunding(p, plans).eligible && !trainings.some(t => t.profileId === p.id)).length;
  const fundedCount = profiles.filter(p => p.status === "Approved" && !profileFunding(p, plans).eligible).length;
  const draftCount = profiles.filter(p => p.status === "Draft").length;
  const scheduledCount = profiles.filter(p => trainings.some(t => t.profileId === p.id)).length;
  const activeStep = sources.length ? 2 : !profiles.length ? 1 :
    profiles.some(p => p.status === "Draft" || !profileFunding(p, plans).eligible) ? 3 : 4;
  function open(profile?: ProjectProfile) {
    setError(""); setRemoving(false); setDraft(profile ? structuredClone(profile) : null); dialog.current?.showModal();
  }
  function choose(key: string) {
    const source = sources.find(s => s.key === key);
    if (!source) return;
    const id = newRecordId();
    const reference = "PP-" + source.plan.year + "-" + id.toString();
    setDraft({ id, reference, planId: source.plan.id, interventionId: source.intervention.id, proposalId: source.proposal.id,
      title: source.proposal.title, date: source.proposal.startDate ?? "", venue: source.proposal.venueZone ?? "",
      mode: source.proposal.mode, host: source.proposal.provider, rationale: "", objectives: source.proposal.objectives,
      participants: source.proposal.count, budget: [{ category: "Estimated costs", amount: source.proposal.budget }], status: "Draft" });
  }
  function change<K extends keyof ProjectProfile>(key: K, value: ProjectProfile[K]) {
    setDraft(old => old ? { ...old, [key]: value } : old);
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    if (draft.signedCopy && (!draft.date || !draft.title.trim() || !draft.venue.trim() || !draft.rationale.trim() || !draft.objectives.trim() ||
      !draft.host.trim() || draft.participants < 1 || draft.budget.some(b => !b.category.trim() || !Number.isFinite(b.amount) || b.amount < 0) ||
      !draft.budget.some(b => b.amount > 0))) { setError("Complete the date, venue, host, rationale, objectives, participants and budget before recording approval."); return; }
    const allocation = plans.find(p => p.id === draft.planId)?.interventions.find(i => i.id === draft.interventionId);
    const budgetTotal = draft.budget.reduce((sum, b) => sum + b.amount, 0);
    if (!allocation || budgetTotal > allocation.atip + allocation.inHouse) {
      setError("The profile budget exceeds the amount in the approved annual plan. Adjust the budget or review the annual allocation.");
      return;
    }
    const next = { ...draft, status: draft.signedCopy ? "Approved" as const : "Draft" as const };
    onChange([...profiles.filter(p => p.id !== next.id), next]); dialog.current?.close();
  }
  async function attach(file?: File) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf") || file.size > 5 * 1024 * 1024) { setError("Choose a signed PDF up to 5 MB."); return; }
    setBusy(true); setError("");
    try { change("signedCopy", await storeFile(file)); } catch { setError("The PDF could not be read."); } finally { setBusy(false); }
  }
  const stage = (p: ProjectProfile) => {
    if (trainings.some(t => t.profileId === p.id)) return "Scheduled";
    if (p.status === "Draft") return "Needs signed copy";
    if (!profileFunding(p, plans).eligible) return "Funding needed";
    return "Ready to schedule";
  };
  const statusFilters = [
    { label: "All profiles", count: profiles.length }, { label: "Drafts", count: draftCount },
    { label: "Funding needed", count: fundedCount }, { label: "Ready to schedule", count: readyCount },
    { label: "Scheduled", count: scheduledCount },
  ];
  return <section className="profile-page">
    <header className="profile-page-heading">
      <div className="profile-page-title"><p className="profile-eyebrow">LEARNING &amp; DEVELOPMENT <span>/</span> PLANNING</p>
        <h2>Project profiles</h2><p>Move an approved training intervention from plan to signed, funded project.</p></div>
      {sources.length > 0 && <div className="profile-create"><span>{sources.length} approved intervention{sources.length === 1 ? "" : "s"} available</span>
        <button className="primary" onClick={() => open()}>Create a profile <span aria-hidden="true">↗</span></button></div>}
    </header>

    <nav className="profile-process" aria-label="Project planning steps">
      <span className="profile-process-intro">From annual plan to training</span>
      <ol>
        <li aria-current={activeStep === 1 ? "step" : undefined}><button onClick={onPlans}><span className={activeStep === 1 ? "profile-step-number" : undefined}>01</span><strong>Annual plan</strong></button><i aria-hidden="true"/></li>
        <li aria-current={activeStep === 2 ? "step" : undefined}><span className={activeStep === 2 ? "profile-step-number" : undefined}>02</span><strong>Project profile</strong><i aria-hidden="true"/></li>
        <li aria-current={activeStep === 3 ? "step" : undefined}><span className={activeStep === 3 ? "profile-step-number" : undefined}>03</span><strong>Sign &amp; fund</strong><i aria-hidden="true"/></li>
        <li aria-current={activeStep === 4 ? "step" : undefined}><span className={activeStep === 4 ? "profile-step-number" : undefined}>04</span><strong>Schedule</strong></li>
      </ol>
    </nav>

    {!sources.length && <section className="profile-next-step" aria-labelledby="profile-next-title">
      <div className="profile-next-index" aria-hidden="true">{profiles.length ? "✓" : "01"}</div>
      <div className="profile-next-copy"><p>{profiles.length ? "UP TO DATE" : "FIRST, COMPLETE THE ANNUAL PLAN"}</p>
        <h3 id="profile-next-title">{profiles.length ? "Every approved intervention has a profile." : "Finalize the annual plan before starting a profile."}</h3>
        <p>{profiles.length ? "There are no remaining approved interventions to turn into project profiles. You can still review the profiles below." :
          "Only interventions from an annual plan with all required approvals can be used here. This keeps project details, funding and training schedules tied to the approved plan."}</p>
      </div>
      <button className="profile-next-link" onClick={onPlans}>{profiles.length ? "Review annual plan" : "Go to annual plans"}<span aria-hidden="true">→</span></button>
    </section>}

    {profiles.length > 0 && <>
      <div className="profile-overview-line">
        <div><span className="profile-overview-number">{profiles.length.toString().padStart(2, "0")}</span>
          <span className="profile-overview-label">project profile{profiles.length === 1 ? "" : "s"} in progress</span></div>
        <div className="profile-overview-stage"><span><i className="profile-dot draft-dot"/>{draftCount} awaiting signature</span>
          <span><i className="profile-dot funding-dot"/>{fundedCount} need funding</span>
          <span><i className="profile-dot ready-dot"/>{readyCount} ready to schedule</span></div>
      </div>
      <div className="profile-list-toolbar">
        <div className="profile-filter-list" role="group" aria-label="Filter project profiles">
          {statusFilters.map(item => <button key={item.label} aria-pressed={filter === item.label} onClick={() => setFilter(item.label)}>
            {item.label}<span>{item.count}</span></button>)}
        </div>
        <label className="profile-search"><span className="sr-only">Search project profiles</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>
          <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Find a profile"/></label>
      </div>
    </>}
    {visible.map(p => {
      const funding = profileFunding(p, plans); const scheduled = trainings.some(t => t.profileId === p.id);
      const progress = funding.cost > 0 ? Math.min(100, Math.round(funding.funded / funding.cost * 100)) : 0;
      return <article className="profile-record" key={p.id}>
        <div className="profile-record-title"><div><span className="profile-reference">{p.reference} <i>·</i> {p.status === "Draft" ? "Draft" : "Signed profile"}</span>
          <h3>{p.title}</h3><div className="profile-record-meta"><span>{p.date || "Date to be confirmed"}</span><span>{p.venue || "Venue to be confirmed"}</span><span>{p.participants} participants</span></div>
          {p.speakerIds?.length ? <p className="profile-speakers">Speaker: {p.speakerIds.map(id => speakers.find(s => s.id === id)?.name).filter(Boolean).join(", ")}</p> : null}</div>
          <span className={"profile-stage " + stage(p).toLowerCase().replaceAll(" ", "-")}>{stage(p)}</span></div>
        <div className="profile-funding-rail"><div className="profile-funding-numbers"><div><small>Profile estimate</small><strong>{peso(funding.cost)}</strong></div>
          <div><small>Funding recorded</small><strong>{peso(funding.funded)}</strong></div><div><small>Annual limit</small><strong>{peso(funding.allocation)}</strong></div></div>
          <div className="profile-funding-track" role="progressbar" aria-label={"Funding recorded for " + p.reference} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><i style={{ width: progress + "%" }}/></div>
          <small className="profile-funding-caption">{progress >= 100 ? "Profile estimate is covered" : peso(Math.max(0, funding.cost - funding.funded)) + " still to be funded"}</small></div>
        <div className="profile-record-actions">
          {p.status === "Draft" && <><button className="secondary" onClick={() => open(p)}>Edit draft</button>
            <button className="text-action" onClick={() => { open(p); setRemoving(true); }}>Remove</button></>}
          {p.signedCopy && <button className="secondary" onClick={() => downloadFile(p.signedCopy!)}>Open signed PDF</button>}
          {p.status === "Approved" && !funding.eligible && <button className="text-action" onClick={onPlans}>Record funding in annual plan →</button>}
          <button className="primary" disabled={!funding.eligible || scheduled} onClick={() => onSchedule(p)}>{scheduled ? "Training scheduled" : "Schedule training"}</button>
        </div>
      </article>;
    })}
    {profiles.length > 0 && !visible.length && <div className="profile-no-results"><h3>No profiles found</h3><p>Try a different name or status.</p><button className="secondary" onClick={() => { setFilter("All profiles"); setQuery(""); }}>Clear search</button></div>}
    {!profiles.length && sources.length > 0 && <section className="profile-first-draft"><div className="profile-first-count"><span>READY TO BEGIN</span><strong>{sources.length.toString().padStart(2, "0")}</strong><small>approved intervention{sources.length === 1 ? "" : "s"}</small></div>
      <div><p>YOUR NEXT STEP</p><h3>Prepare the first project profile</h3><p>Choose an intervention to bring its title, proposed schedule, provider and participant estimate into the profile form. You can save a draft while collecting approval details.</p></div>
      <button className="primary" onClick={() => open()}>Choose an intervention <span aria-hidden="true">→</span></button></section>}
    <Dialog dialogRef={dialog} className="dialog-wide" onClose={() => { setDraft(null); setError(""); }}>
      {removing && draft ? <div className="dialog-form">
        <DialogHeading icon="PP" title="Remove draft profile" description={draft.title || draft.reference}/>
        <div className="dialog-body"><p>This removes the draft from the workspace. The annual intervention remains available.</p></div>
        <div className="dialog-footer"><button className="secondary" onClick={() => setRemoving(false)}>Cancel</button>
          <button className="primary" onClick={() => { onChange(profiles.filter(p => p.id !== draft.id)); dialog.current?.close(); }}>Remove draft</button></div>
      </div> : <form className="dialog-form" onSubmit={save}>
        <DialogHeading icon="PP" title={draft ? "Project profile" : "New project profile"} description="Use an approved annual intervention as the source."/>
        <div className="dialog-body">
          {!draft ? <DropdownMenu variant="select" label="Approved intervention" value="" placeholder="Choose an intervention" onChange={choose}
            options={sources.map(s => ({ value: s.key, label: s.intervention.title + " · " + s.plan.year + " · " + s.proposal.title }))}/> : <>
            <label className="field-label">Training title<input value={draft.title} onChange={e => change("title", e.target.value)}/></label>
            <div className="form-grid"><DatePicker label="Target date" name="profile-date" value={draft.date} onChange={v => change("date", v)}/>
              <label className="field-label">Venue or online link<input value={draft.venue} onChange={e => change("venue", e.target.value)}/></label></div>
            <div className="form-grid"><label className="field-label">Host or provider<input value={draft.host} onChange={e => change("host", e.target.value)}/></label>
              <label className="field-label">Participants<input type="number" min="1" required value={draft.participants} onChange={e => change("participants", Number(e.target.value))}/></label></div>
            <label className="field-label">Rationale<textarea value={draft.rationale} onChange={e => change("rationale", e.target.value)}/></label>
            <label className="field-label">Learning objectives<textarea value={draft.objectives} onChange={e => change("objectives", e.target.value)}/></label>
            {speakers.length > 0 && <fieldset className="speaker-picker"><legend>Resource speakers <small>Optional</small></legend>
              {speakers.map(s => <label key={s.id}><input type="checkbox" checked={draft.speakerIds?.includes(s.id) ?? false}
                onChange={e => change("speakerIds", e.target.checked ? [...(draft.speakerIds ?? []), s.id] : (draft.speakerIds ?? []).filter(id => id !== s.id))}/>
                <span><strong>{s.name}</strong><small>{s.expertise} · {s.organization}</small></span></label>)}
            </fieldset>}
            <h3>Budget breakdown</h3>
            {draft.budget.map((b, index) => <div className="form-grid" key={index}>
              <label className="field-label">Expense<input required value={b.category} onChange={e => change("budget", draft.budget.map((x, i) => i === index ? { ...x, category: e.target.value } : x))}/></label>
              <label className="field-label">Amount (PHP)<input type="number" min="0" required value={b.amount} onChange={e => change("budget", draft.budget.map((x, i) => i === index ? { ...x, amount: Number(e.target.value) } : x))}/></label>
            </div>)}
            <button type="button" className="secondary" onClick={() => change("budget", [...draft.budget, { category: "", amount: 0 }])}>Add expense</button>
            <p className="budget-cap">Approved intervention budget {peso((plans.find(p => p.id === draft.planId)?.interventions.find(i => i.id === draft.interventionId)?.atip ?? 0) +
              (plans.find(p => p.id === draft.planId)?.interventions.find(i => i.id === draft.interventionId)?.inHouse ?? 0))}</p>
            <label className="field-label">Signed project profile PDF (optional for draft)<input type="file" accept=".pdf,application/pdf" onChange={e => { void attach(e.target.files?.[0]); }}/></label>
            {draft.signedCopy && <p>Attached {draft.signedCopy.name} <button type="button" className="text-action" onClick={() => change("signedCopy", undefined)}>Remove</button></p>}
            <p className="approval-note">{draft.signedCopy ? "Saving this signed PDF records the profile as approved. Check the document and details before you continue." :
              "Save this as a draft while collecting the remaining details. Attach the signed PDF when approval is complete."}</p>
          </>}
          {error && <p className="form-error" role="alert">{error}</p>}
        </div>
        <div className="dialog-footer"><button type="button" className="secondary" onClick={() => dialog.current?.close()}>Cancel</button>
          <button className="primary" disabled={!draft || busy}>{busy ? "Reading PDF…" : draft?.signedCopy ? "Record signed approval" : "Save draft"}</button></div>
      </form>}
    </Dialog>
  </section>;
}

