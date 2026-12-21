"use client";

import { useRef, useState, type FormEvent } from "react";
import {
  type AnnualPlan, type CalendarProposal, type Intervention, type SignatureRole, type FundingEntry,
  planGroups, signatureRoles, nextSignature, planStatus, recordEvent, linkedProposals, peso,
} from "../lib/annual-plan";
import { Dialog, DialogHeading } from "./ui/dialog";
import { DropdownMenu } from "./ui/dropdown-menu";
import { DatePicker } from "./ui/date-picker";
import styles from "./planning.module.css";
import type { ProjectProfile } from "../lib/workspace";

type Modal = { kind: "year" | "select" | "budget" | "ready" | "revise" | "allocation" } |
  { kind: "actual"; entry: FundingEntry } |
  { kind: "edit" | "remove"; item: Intervention } | { kind: "signature"; role: SignatureRole };
type Document = { id: number; name: string; short: string; period: string; status: string };
const stages = ["Prepared", "Certified", "Noted", "Allotment", "Approved"];
function stageDone(plan: AnnualPlan) {
  const s = plan.signatures;
  return [Boolean(s[signatureRoles[0]]), Boolean(s[signatureRoles[1]]),
    Boolean(s[signatureRoles[2]] && s[signatureRoles[3]]), Boolean(s[signatureRoles[4]]), Boolean(s[signatureRoles[5]])];
}
function formatDate(date: string) {
  return new Date(date.length === 10 ? date + "T12:00:00" : date).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
}

export function AnnualPlans({ plans, onChange, proposals, profiles, onCalendar, documents, onDocument, onUpload, initialYear }: {
  plans: AnnualPlan[]; onChange: (plans: AnnualPlan[]) => void; proposals: CalendarProposal[];
  profiles: ProjectProfile[];
  onCalendar: (year: number) => void; documents: Document[]; onDocument: (id: number) => void; onUpload: (year: number) => void; initialYear: number;
}) {
  const [selected, setSelected] = useState((plans.find(p => p.year === initialYear) ?? plans[0]).id);
  const [tab, setTab] = useState("Interventions");
  const [modal, setModal] = useState<Modal | null>(null);
  const [checked, setChecked] = useState<number[]>([]);
  const [signedDate, setSignedDate] = useState("");
  const [fundingDate, setFundingDate] = useState("");
  const [fundingItem, setFundingItem] = useState("");
  const [fundingReference, setFundingReference] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [exporting, setExporting] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const plan = plans.find(p => p.id === selected) ?? plans[0];
  const available = proposals.filter(p => p.year === plan.year && p.status === "Consolidated" &&
    !plan.interventions.some(i => linkedProposals(i).includes(p.id)));
  const cost = plan.interventions.reduce((sum, i) => sum + i.inHouse + i.atip, 0);
  const actual = (plan.funding ?? []).filter(f => f.status === "Actual").reduce((sum, f) => sum + f.amount, 0);
  const allocated = (plan.funding ?? []).filter(f => f.status === "Allocated").reduce((sum, f) => sum + f.amount, 0);
  const balance = plan.allotment === undefined ? undefined : plan.allotment - actual;
  const uncommitted = balance === undefined ? undefined : balance - allocated;
  const done = stageDone(plan);
  const currentStage = done.findIndex(v => !v);
  function update(next: AnnualPlan, action: string) {
    onChange(plans.map(p => p.id === next.id ? recordEvent(next, action) : p));
  }
  function open(next: Modal) {
    setError(""); setChecked([]);
    if (next.kind === "signature") setSignedDate(plan.signatures[next.role]?.date ?? "");
    if (next.kind === "allocation" || next.kind === "actual") {
      setFundingDate(""); setFundingItem(String(plan.interventions[0]?.id ?? ""));
      setFundingReference("");
    }
    setModal(next); dialog.current?.showModal();
  }
  function close() { dialog.current?.close(); setModal(null); }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modal) return;
    const data = new FormData(event.currentTarget);
    const text = (key: string) => String(data.get(key) ?? "").trim();
    if (modal.kind === "year") {
      const year = Number(text("year"));
      if (plans.some(p => p.year === year)) { setError("A plan for this year already exists."); return; }
      const id = Math.max(0, ...plans.map(p => p.id)) + 1;
      onChange([...plans, recordEvent({ id, year, ready: false, interventions: [], signatures: {} }, "Annual plan created")]);
      setSelected(id); setTab("Interventions");
    } else if (modal.kind === "select") {
      if (!checked.length) { setError("Select at least one calendar proposal."); return; }
      const selectedProposals = available.filter(p => checked.includes(p.id));
      const entries = plan.interventions.map(i => ({ ...i, proposalIds: linkedProposals(i) }));
      let nextId = Math.max(0, ...entries.map(i => i.id)) + 1;
      for (const p of selectedProposals) {
        const existing = entries.find(i => i.group === p.group && i.type === p.type);
        const external = p.group === "External agencies";
        if (existing) {
          existing.proposalIds = [...existing.proposalIds, p.id];
          existing.atip += p.budget;
        } else {
          const suffix = external ? " by other agencies" : p.group === "Office policies" ? " for office policies" : "";
          entries.push({ id: nextId++, proposalIds: [p.id], group: p.group, title: p.type + suffix, type: p.type,
            provider: external ? "External agencies" : "LTO offices", participants: "LTO personnel",
            schedule: "CY " + plan.year, duration: p.duration, mode: p.mode,
            inHouse: 0, atip: p.budget });
        }
      }
      update({ ...plan, interventions: entries }, selectedProposals.length + " calendar proposals linked to annual allocations");
      setNotice("Proposals grouped by section and training type. Estimates start in ATIP expenses. Review the expense split.");
    } else if (modal.kind === "budget") {
      update({ ...plan, allotment: Number(text("allotment")) }, "Available allotment updated");
      setNotice("Available allotment updated.");
    } else if (modal.kind === "edit") {
      if (!text("title") || !text("type") || !text("schedule") || !text("provider") || !text("participants")) { setError("Complete the entry details."); return; }
      const item = { ...modal.item, title: text("title"), type: text("type"), provider: text("provider"), participants: text("participants"), schedule: text("schedule"),
        duration: text("duration"), mode: text("mode"),
        inHouse: Number(text("inHouse")), atip: Number(text("atip")) };
      update({ ...plan, interventions: plan.interventions.map(i => i.id === item.id ? item : i) }, "Updated " + item.title);
    } else if (modal.kind === "remove") {
      update({ ...plan, interventions: plan.interventions.filter(i => i.id !== modal.item.id) }, "Removed " + modal.item.title);
    } else if (modal.kind === "allocation") {
      if (!fundingDate || !fundingReference || !fundingItem || Number(text("amount")) <= 0) {
        setError("Enter the approved project profile reference, amount and date."); return;
      }
      if (uncommitted === undefined || Number(text("amount")) > uncommitted) {
        setError("Record sufficient available allotment before allocating this amount."); return;
      }
      const entry: FundingEntry = { id: Math.max(0, ...(plan.funding ?? []).map(f => f.id)) + 1,
        interventionId: Number(fundingItem), amount: Number(text("amount")), date: fundingDate, reference: fundingReference, status: "Allocated" };
      update({ ...plan, funding: [...(plan.funding ?? []), entry] }, "Allocation recorded · " + entry.reference);
    } else if (modal.kind === "actual") {
      const amount = Number(text("amount"));
      if (!fundingDate || !text("voucher") || amount <= 0 || amount > modal.entry.amount) {
        setError("Enter a voucher reference, date and an amount within the allocation."); return;
      }
      const funding = (plan.funding ?? []).map(f => f.id === modal.entry.id ?
        { ...f, amount, status: "Actual" as const, voucher: text("voucher"), actualDate: fundingDate } : f);
      if (amount < modal.entry.amount) funding.push({ ...modal.entry,
        id: Math.max(0, ...funding.map(f => f.id)) + 1, amount: modal.entry.amount - amount });
      update({ ...plan, funding }, "Actual expense recorded · " + text("voucher"));
    } else if (modal.kind === "ready") {
      update({ ...plan, ready: true }, "Plan prepared for signature review"); setTab("Signatures");
    } else if (modal.kind === "revise") {
      update({ ...plan, ready: false, signatures: {} }, "Plan returned to draft; signature records cleared");
      setTab("Interventions"); setNotice("Plan returned to draft. Previous signature records were cleared.");
    } else if (modal.kind === "signature") {
      if (!text("name") || !signedDate) { setError("Enter the name and date from the signed copy."); return; }
      update({ ...plan, signatures: { ...plan.signatures, [modal.role]: { name: text("name"), date: signedDate } } }, "Recorded " + modal.role + " · " + text("name"));
    }
    close();
  }
  async function download() {
    setExporting(true); setNotice("");
    try {
      const response = await fetch("/api/atip", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(plan) });
      if (!response.ok) throw new Error("Export failed");
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a"); link.href = url; link.download = "ATIP-CY-" + plan.year + ".docx"; link.click();
      URL.revokeObjectURL(url); setNotice("Word template downloaded.");
    } catch { setNotice("The Word document could not be prepared. Please try again."); }
    finally { setExporting(false); }
  }
  const title = modal?.kind === "year" ? "New annual plan" : modal?.kind === "select" ? "Select calendar proposals" :
    modal?.kind === "budget" ? "Available allotment" : modal?.kind === "edit" ? "Review intervention" :
    modal?.kind === "remove" ? "Remove intervention" : modal?.kind === "allocation" ? "Record funding allocation" :
    modal?.kind === "actual" ? "Record actual expense" : modal?.kind === "ready" ? "Prepare for signatures" : modal?.kind === "revise" ? "Return to draft" : "Record signature details";
  return <div className={styles.workspace}>
    <div className={styles.heading}><div><h1>Annual plans</h1><p>Prepare the Annual Training Interventions Plan from the L&amp;D calendar.</p></div>
      <button className="secondary" onClick={() => open({ kind: "year" })}>+ New annual plan</button></div>
    {notice && <div className={styles.notice} role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss message">×</button></div>}
    <section className={styles.planBar}>
      <div><span className={styles.eyebrow}>ATIP · Annex B</span><h2>Annual Training Interventions Plan</h2>
        <span className={styles.badge}>{planStatus(plan)}</span></div>
      <div className={styles.yearSelect}><DropdownMenu variant="select" label="Calendar year" value={String(plan.id)}
        options={plans.map(p => ({ value: String(p.id), label: "CY " + p.year }))}
        onChange={v => { setSelected(Number(v)); setTab("Interventions"); setNotice(""); }}/></div>
    </section>
    <section className={styles.workflow} aria-label="Signature stages">
      {stages.map((stage, i) => <div className={styles.stage} key={stage} data-state={done[i] ? "done" : currentStage === i && plan.ready ? "current" : "pending"}>
        <span>{done[i] ? "✓" : i + 1}</span><div><strong>{stage}</strong><small>{done[i] ? "Recorded" : currentStage === i && plan.ready ? "Next step" : "Pending"}</small></div>
      </div>)}
    </section>
    <div className={styles.layout}>
      <section className={styles.panel}>
        <div className={styles.tabs} aria-label="Plan sections">
          {["Interventions", "Running balance", "Signatures", "Documents", "History"].map(t => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}
        </div>
        <div className={styles.content}>
          {tab === "Interventions" ? <>
            <div className={styles.sectionHead}><div><h3>Plan interventions</h3><p>Selected from the consolidated calendar for CY {plan.year}.</p></div>
              {!plan.ready && <button className="primary" onClick={() => open({ kind: "select" })}>Select from calendar</button>}</div>
            {planGroups.map((group, index) => {
              const entries = plan.interventions.filter(i => i.group === group);
              return <section className={styles.group} key={group}>
                <div className={styles.groupHead}><span>{["I", "II", "III"][index]}</span><h4>{group}</h4><small>{entries.length} {entries.length === 1 ? "entry" : "entries"}</small></div>
                {entries.map(i => <div className={styles.entry} key={i.id}>
                  <div><strong>{i.title}</strong><p>{i.type} · {i.provider}</p><small>{i.participants} · {i.schedule} · {linkedProposals(i).length} linked proposals</small>
                    {i.duration && <p>{i.duration} · {i.mode}</p>}
                    <details className={styles.sources}><summary>Calendar sources</summary>
                      {proposals.filter(p => linkedProposals(i).includes(p.id)).map(p => <p key={p.id}>{p.title} · {peso(p.budget)}</p>)}
                    </details></div>
                  <div className={styles.entryCost}><strong>{peso(i.inHouse + i.atip)}</strong><small>{i.inHouse && i.atip ? "In-house + ATIP" : i.inHouse ? "In-house" : "ATIP"}</small></div>
                  {!plan.ready && <button className={styles.edit} onClick={() => open({ kind: "edit", item: i })} aria-label={"Review " + i.title}>Edit</button>}
                </div>)}
                {!entries.length && <p className={styles.empty}>No interventions selected.</p>}
              </section>;
            })}
            <div className={styles.actions}>
              {plan.ready ? <button className="secondary" disabled={Boolean(plan.funding?.length || profiles.some(p => p.planId === plan.id))} onClick={() => open({ kind: "revise" })}>Return to draft</button> :
                <button className="primary" disabled={!plan.interventions.length} onClick={() => open({ kind: "ready" })}>Prepare for signatures</button>}
            </div>
          </> : tab === "Running balance" ? <>
            <div className={styles.sectionHead}><div><h3>Funding and actual expenses</h3><p>Record allocations from approved project profiles and actual expenses from payment vouchers.</p></div>
              <button className="primary" disabled={!plan.signatures[signatureRoles[5]]} onClick={() => open({ kind: "allocation" })}>Record allocation</button></div>
            {!plan.signatures[signatureRoles[5]] && <p className={styles.empty}>Record final ATIP approval before adding funding allocations.</p>}
            {(plan.funding ?? []).map(f => <div className={styles.signature} key={f.id}>
              <div><strong>{plan.interventions.find(i => i.id === f.interventionId)?.title}</strong>
                <small>{f.reference} · {f.status} · {formatDate(f.actualDate ?? f.date)}{f.voucher ? " · " + f.voucher : ""}</small></div>
              <strong>{peso(f.amount)}</strong>
              {f.status === "Allocated" && <button className="secondary" onClick={() => open({ kind: "actual", entry: f })}>Record actual</button>}
            </div>)}
            {!plan.funding?.length && <p className={styles.empty}>No funding entries recorded yet.</p>}
          </> : tab === "Signatures" ? <>
            <div className={styles.sectionHead}><div><h3>Signature records</h3><p>Record names and dates from the signed copy in the required sequence.</p></div></div>
            {signatureRoles.map((role, index) => <div className={styles.signature} key={role}>
              <span className={styles.number}>{index + 1}</span><div><strong>{role}</strong>
                <small>{plan.signatures[role] ? plan.signatures[role]!.name + " · " + formatDate(plan.signatures[role]!.date) : "No signed copy recorded"}</small></div>
              <button className="secondary" disabled={!nextSignature(plan, index)} onClick={() => open({ kind: "signature", role })}>{plan.signatures[role] ? "Edit record" : "Record"}</button>
            </div>)}
          </> : tab === "Documents" ? <>
            <div className={styles.sectionHead}><div><h3>Official documents</h3><p>Export the Word template for signing and upload the signed copy.</p></div>
              <button className="secondary" onClick={() => onUpload(plan.year)}>Upload signed copy</button></div>
            <button className="primary" onClick={download} disabled={exporting}>{exporting ? "Preparing…" : "Download ATIP Word template"}</button>
            <div className={styles.group}>{documents.filter(doc => doc.period === "CY " + plan.year).map(doc => <button className={styles.docRow} key={doc.id} onClick={() => onDocument(doc.id)}>
              <strong>{doc.name}</strong><span>{doc.period} · {doc.status}</span></button>)}</div>
          </> : <>
            <div className={styles.sectionHead}><div><h3>Decision history</h3><p>Changes recorded in this preview session.</p></div></div>
            {[...(plan.history ?? [])].reverse().map((h, i) => <div className={styles.signature} key={i}><div><strong>{h.action}</strong><small>{formatDate(h.date)}</small></div></div>)}
            {!plan.history?.length && <p className={styles.empty}>No decisions recorded yet.</p>}
          </>}
        </div>
      </section>
      <aside className={styles.rail}>
        <section className={styles.card}><div className={styles.cardHead}><h3>Funding summary</h3><button onClick={() => open({ kind: "budget" })} disabled={plan.ready}>Edit</button></div>
          <dl className={styles.budget}>
            <div><dt>Available allotment</dt><dd>{plan.allotment === undefined ? "Not recorded" : peso(plan.allotment)}</dd></div>
            <div><dt>Planned estimate</dt><dd>{peso(cost)}</dd></div>
            <div><dt>Actual expenses</dt><dd>{peso(actual)}</dd></div>
            <div className={styles.balance}><dt>Actual balance</dt><dd>{balance === undefined ? "Unknown" : peso(balance)}</dd></div>
            <div><dt>Allocated, pending payment</dt><dd>{peso(allocated)}</dd></div>
            <div><dt>Unallocated balance</dt><dd>{uncommitted === undefined ? "Unknown" : peso(uncommitted)}</dd></div>
          </dl>
          {plan.allotment !== undefined && cost > plan.allotment && <p className={styles.warning}>Planned estimates exceed the available allotment.</p>}
          <p>Allotment is recorded from the Budget Section and Financial Division.</p>
          <button className={styles.link} onClick={() => setTab("Running balance")}>View funding records →</button>
        </section>
        <section className={styles.card}><h3>Calendar source</h3><p>{available.length} consolidated {available.length === 1 ? "proposal is" : "proposals are"} available for CY {plan.year}.</p>
          <button className={styles.link} onClick={() => onCalendar(plan.year)}>Open planning calendar →</button></section>
        <section className={styles.card}><h3>Word and signed copies</h3><p>Use the existing ATIP template for signatures.</p>
          <button className={styles.link} onClick={() => setTab("Documents")}>View documents →</button></section>
      </aside>
    </div>
    <Dialog dialogRef={dialog} onClose={() => setModal(null)}>
      {modal && <form className="dialog-form" onSubmit={save}>
        <DialogHeading icon={<span>▤</span>} title={title}
          description={modal.kind === "select" ? "Choose consolidated entries for CY " + plan.year + "." :
            modal.kind === "signature" ? modal.role : modal.kind === "revise" ? "This clears the current signature records so the plan can be revised." :
            modal.kind === "ready" ? "Confirm the interventions and expenses before recording signatures." : undefined}/>
        <div className="dialog-body">
          {modal.kind === "year" ? <label className="field-label">Calendar year<input type="number" name="year" min="1900" max="2100" defaultValue={plans.some(p => p.year === initialYear) ? Math.min(2100, Math.max(...plans.map(p => p.year)) + 1) : initialYear} required/></label>
          : modal.kind === "select" ? <>
            {available.map(p => <label className={styles.choice} key={p.id}><input type="checkbox" checked={checked.includes(p.id)}
              onChange={e => setChecked(old => e.target.checked ? [...old, p.id] : old.filter(id => id !== p.id))}/>
              <span><strong>{p.title}</strong><small>{p.group} · {p.schedule} · {peso(p.budget)}</small></span></label>)}
            {!available.length && <p>No consolidated proposals are available for this year. Open the planning calendar to review proposals.</p>}
          </> : modal.kind === "budget" ? <label className="field-label">Available allotment (₱)<input name="allotment" type="number" min="0" defaultValue={plan.allotment ?? 0} required/><small>Enter the amount provided by the Budget Section.</small></label>
          : modal.kind === "edit" ? <>
            <label className="field-label">Annual allocation title<input name="title" defaultValue={modal.item.title} required/></label>
            <label className="field-label">L&D intervention type<input name="type" defaultValue={modal.item.type} required/></label>
            <label className="field-label">Provider or responsible office<input name="provider" defaultValue={modal.item.provider} required/></label>
            <label className="field-label">Target participants<input name="participants" defaultValue={modal.item.participants} required/></label>
            <label className="field-label">Tentative schedule<input name="schedule" defaultValue={modal.item.schedule} required/></label>
            <div className={styles.formGrid}>
              <label className="field-label">Duration<input name="duration" defaultValue={modal.item.duration ?? ""}/></label>
              <DropdownMenu variant="select" label="Mode" value={modal.item.mode ?? ""} name="mode" onChange={v => setModal({ ...modal, item: { ...modal.item, mode: v } })}
                options={["Online", "Face-to-face", "Various"].map(v => ({ value: v, label: v }))}/>
            </div>
            <div className={styles.formGrid}>
              <label className="field-label">In-house expenses (₱)<input name="inHouse" type="number" min="0" defaultValue={modal.item.inHouse} required/></label>
              <label className="field-label">ATIP expenses (₱)<input name="atip" type="number" min="0" defaultValue={modal.item.atip} required/></label>
            </div>
            <button type="button" className={styles.link} onClick={() => setModal({ kind: "remove", item: modal.item })}>Remove from plan</button>
          </> : modal.kind === "allocation" ? <>
            <DropdownMenu variant="select" label="Annual allocation" value={fundingItem} onChange={v => { setFundingItem(v); setFundingReference(""); }}
              options={plan.interventions.map(i => ({ value: String(i.id), label: i.title }))}/>
            <label className="field-label">Amount allocated (₱)<input name="amount" type="number" min="1" required/></label>
            <DropdownMenu variant="select" label="Approved project profile" value={fundingReference} onChange={setFundingReference}
              placeholder="Choose a signed profile" options={profiles.filter(p => p.status === "Approved" && p.planId === plan.id && p.interventionId === Number(fundingItem))
                .map(p => ({ value: p.reference, label: p.reference + " · " + p.title }))}/>
            {!profiles.some(p => p.status === "Approved" && p.planId === plan.id && p.interventionId === Number(fundingItem)) && <small>Approve a project profile for this allocation first.</small>}
            <DatePicker label="Allocation date" name="allocationDate" value={fundingDate} onChange={setFundingDate}/>
          </> : modal.kind === "actual" ? <>
            <p>{peso(modal.entry.amount)} · {modal.entry.reference}</p>
            <label className="field-label">Actual amount (₱)<input name="amount" type="number" min="1" max={modal.entry.amount} defaultValue={modal.entry.amount} required/></label>
            <label className="field-label">Payment voucher reference<input name="voucher" required/></label>
            <DatePicker label="Actual expense date" name="actualDate" value={fundingDate} onChange={setFundingDate}/>
          </> : modal.kind === "remove" ? <p>Remove {modal.item.title} from this plan? Its calendar proposals will remain available.</p> : modal.kind === "signature" ? <>
            <label className="field-label">Name or office on signed copy<input name="name" defaultValue={plan.signatures[modal.role]?.name} required/></label>
            <DatePicker label="Date on signed copy" name="date" value={signedDate} onChange={setSignedDate}/>
          </> : modal.kind === "ready" ? <p>{plan.interventions.length} allocations · {peso(cost)} planned.{plan.allotment !== undefined && cost > plan.allotment ? " The plan exceeds the recorded allotment." : ""}</p> :
          <p>The plan will return to draft and its signature records will be cleared.</p>}
          {error && <p className={styles.warning} role="alert">{error}</p>}
        </div>
        <div className="dialog-footer"><button type="button" className="secondary" onClick={close}>Cancel</button>
          <button className="primary" type="submit" disabled={modal.kind === "select" && !available.length}>
            {modal.kind === "select" ? "Add selected entries" : modal.kind === "remove" ? "Remove intervention" : modal.kind === "ready" ? "Prepare plan" : modal.kind === "revise" ? "Return to draft" : "Save"}</button></div>
      </form>}
    </Dialog>
  </div>;
}
