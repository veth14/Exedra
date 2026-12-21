"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import type { Training } from "../lib/training";
import { DropdownMenu } from "./ui/dropdown-menu";
import styles from "./training-calendar.module.css";

const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const statuses = ["Approved", "Pending", "Draft"] as const;
type Filter = "All" | Training["status"];
function parse(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d, 12);
}
function key(date: Date) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}
function monthLabel(date: Date) {
  return date.toLocaleDateString("en-PH", { month: "long", year: "numeric" });
}
function fullDate(date: Date) {
  return date.toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}
const subscribe = () => () => {};
const getToday = () => key(new Date());
const getServerToday = () => "";

function Arrow({ direction }: { direction: "left" | "right" }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={direction === "left" ? "m15 6-6 6 6 6" : "m9 6 6 6-6 6"}/>
  </svg>;
}
function StatusDot({ status }: { status: Training["status"] }) {
  return <span className={styles.status + " " + styles[status.toLowerCase()]}><i/>{status}</span>;
}

export function TrainingCalendar({ items, onOpen, onDocument, onUpload, documents, initialDate }: {
  items: Training[];
  onOpen: (id: number) => void;
  onDocument: (id: number) => void;
  onUpload: () => void;
  documents: { id: number; name: string; period: string; status: string }[];
  initialDate?: string;
}) {
  const today = useSyncExternalStore(subscribe, getToday, getServerToday);
  const [month, setMonth] = useState(() => {
    const first = [...items].sort((a, b) => a.date.localeCompare(b.date))[0];
    const date = initialDate ? parse(initialDate) : first ? parse(first.date) : new Date();
    return new Date(date.getFullYear(), date.getMonth(), 1, 12);
  });
  const [selectedDay, setSelectedDay] = useState("");
  const [filter, setFilter] = useState<Filter>("All");
  const [view, setView] = useState<"month" | "agenda">("month");
  const [showDocuments, setShowDocuments] = useState(false);
  const agendaRef = useRef<HTMLElement>(null);
  const monthKey = key(month).slice(0, 7);
  const monthItems = items.filter(t => t.date.startsWith(monthKey) && (filter === "All" || t.status === filter))
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  const agenda = selectedDay ? monthItems.filter(t => t.date === selectedDay) : monthItems;
  const offset = (month.getDay() + 6) % 7;
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((offset + daysInMonth) / 7) * 7;
  function changeMonth(amount: number) {
    setMonth(new Date(month.getFullYear(), month.getMonth() + amount, 1, 12));
    setSelectedDay("");
  }
  function goToday() {
    const date = new Date();
    setMonth(new Date(date.getFullYear(), date.getMonth(), 1, 12));
    setSelectedDay(key(date));
  }
  function chooseDay(date: Date) {
    const dateKey = key(date);
    if (!dateKey.startsWith(monthKey)) setMonth(new Date(date.getFullYear(), date.getMonth(), 1, 12));
    setSelectedDay(selectedDay === dateKey ? "" : dateKey);
  }
  return <div className={styles.workspace + (view === "agenda" ? " " + styles.agendaView : "")}>
    <section className={styles.calendar} aria-label="Training calendar">
      <div className={styles.toolbar}>
        <div className={styles.monthControls}>
          <div className={styles.arrows}>
            <button type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}><Arrow direction="left"/></button>
            <button type="button" aria-label="Next month" onClick={() => changeMonth(1)}><Arrow direction="right"/></button>
          </div>
          <h2 aria-live="polite">{monthLabel(month)}</h2>
          <button type="button" className={styles.todayButton} onClick={goToday}>Today</button>
        </div>
        <div className={styles.views} aria-label="Calendar view">
          <button type="button" aria-pressed={view === "month"} onClick={() => setView("month")}>Month</button>
          <button type="button" aria-pressed={view === "agenda"} onClick={() => { setView("agenda"); setSelectedDay(""); }}>Agenda</button>
        </div>
      </div>
      {view === "month" && <div className={styles.grid} role="group" aria-label={monthLabel(month)}>
        {weekdays.map(day => <div key={day} className={styles.weekday}>{day}</div>)}
        {Array.from({ length: cells }, (_, index) => {
          const date = new Date(month.getFullYear(), month.getMonth(), index - offset + 1, 12);
          const dateKey = key(date);
          const outside = date.getMonth() !== month.getMonth();
          const events = outside ? [] : monthItems.filter(t => t.date === dateKey);
          return <div key={dateKey} className={styles.cell + (outside ? " " + styles.outside : "") + (selectedDay === dateKey ? " " + styles.selectedCell : "")}>
            <button type="button" className={styles.dayNumber + (dateKey === today ? " " + styles.currentDay : "")}
              aria-label={fullDate(date) + (events.length ? ", " + events.length + " trainings" : "")}
              aria-pressed={selectedDay === dateKey} onClick={() => chooseDay(date)}>{date.getDate()}</button>
            <div className={styles.events}>
              {events.map(t => <button type="button" key={t.id} className={styles.event + " " + styles[t.status.toLowerCase()]}
                onClick={() => onOpen(t.id)} title={t.title}>
                <i/><span>{t.title}</span>
              </button>)}
            </div>
            <div className={styles.mobileDots} aria-hidden="true">
              {events.map(t => <i key={t.id} className={styles[t.status.toLowerCase()]}/>)}
            </div>
          </div>;
        })}
      </div>}
      {view === "month" && <div className={styles.legend} aria-label="Training status legend">
        {statuses.map(status => <StatusDot key={status} status={status}/>)}
      </div>}
      {view === "month" && selectedDay && <button type="button" className={styles.mobileAgendaLink} onClick={() => {
        agendaRef.current?.focus({ preventScroll: true });
        agendaRef.current?.scrollIntoView({ block: "start" });
      }}>View selected day’s schedule <Arrow direction="right"/></button>}
    </section>
    <aside ref={agendaRef} tabIndex={-1} className={styles.agenda} aria-label="Training agenda">
      <div className={styles.agendaHeading}>
        <div><p className={styles.kicker}>Schedule</p><h2>{selectedDay ? parse(selectedDay).toLocaleDateString("en-PH", { month: "long", day: "numeric" }) : "Month schedule"}</h2></div>
        <span className={styles.count}>{agenda.length}</span>
      </div>
      {selectedDay && <button type="button" className={styles.reset} onClick={() => setSelectedDay("")}>Show whole month</button>}
      <div className={styles.filter}>
        <DropdownMenu variant="select" label="Filter by status" value={filter} onChange={v => setFilter(v as Filter)}
          options={["All", ...statuses].map(s => ({ value: s, label: s === "All" ? "All statuses" : s }))}/>
      </div>
      <div className={styles.agendaList}>
        {agenda.map(t => <button type="button" key={t.id} className={styles.agendaItem} onClick={() => onOpen(t.id)}>
          <span className={styles.dateTile}><small>{parse(t.date).toLocaleDateString("en-PH", { month: "short" }).toUpperCase()}</small><strong>{parse(t.date).getDate()}</strong></span>
          <span className={styles.agendaCopy}><strong>{t.title}</strong><small>{t.time}</small><small>{t.venue}</small><StatusDot status={t.status}/></span>
          <Arrow direction="right"/>
        </button>)}
        {!agenda.length && <p className={styles.empty}>No trainings {selectedDay ? "on this date" : "in this month"} for the selected status.</p>}
      </div>
    </aside>
    <section className={styles.document}>
      <div className={styles.documentIcon} aria-hidden="true">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"><path d="M6 3h8l5 5v13H6zM14 3v6h5M9 13h7m-7 4h5"/></svg>
      </div>
      <div className={styles.documentCopy}><h2>Indicative L&amp;D Calendar</h2><p>{documents.length ? documents.length + " calendar document" + (documents.length === 1 ? "" : "s") + " available" : "No calendar documents yet"}. Proposals do not authorize spending.</p></div>
      <div className={styles.documentActions}>
        <button type="button" onClick={onUpload}>Upload document</button>
        <button type="button" onClick={() => setShowDocuments(!showDocuments)} disabled={!documents.length} aria-expanded={showDocuments}>
          {showDocuments ? "Hide documents" : "View documents"} <Arrow direction="right"/>
        </button>
      </div>
      {showDocuments && <div className={styles.documentList}>
        {documents.map(doc => <button type="button" key={doc.id} onClick={() => onDocument(doc.id)}>
          <strong>{doc.name}</strong><span>{doc.period} · {doc.status}</span><Arrow direction="right"/>
        </button>)}
      </div>}
    </section>
  </div>;
}
