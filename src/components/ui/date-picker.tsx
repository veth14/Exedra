"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import styles from "./date-picker.module.css";

const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const firstYear = 1900;
const lastYear = 2100;
function iso(date: Date) {
  return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}
function fromIso(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day, 12);
}
function today() {
  return fromIso(iso(new Date()));
}
function display(date: Date) {
  return date.toLocaleDateString("en-PH", { month: "long", day: "numeric", year: "numeric" });
}
function Chevron({ direction }: { direction: "left" | "right" | "down" }) {
  const path = direction === "left" ? "m15 6-6 6 6 6" : direction === "right" ? "m9 6 6 6-6 6" : "m6 9 6 6 6-6";
  return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg>;
}

export function DatePicker({ label, name, value, onChange, error, hideLabel = false }: {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hideLabel?: boolean;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const calendar = useRef<HTMLElement>(null);
  const focusDay = useRef(false);
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"days" | "months" | "years">("days");
  const [cursor, setCursor] = useState(today);
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const yearStart = Math.floor(year / 12) * 12;
  const first = new Date(year, month, 1, 12).getDay();
  const count = new Date(year, month + 1, 0).getDate();

  useLayoutEffect(() => {
    const panel = calendar.current;
    const button = trigger.current;
    if (!open || !panel || !button || !panel.showPopover) return;
    panel.showPopover();
    function position() {
      if (!panel || !button) return;
      const anchor = button.getBoundingClientRect();
      const bounds = panel.getBoundingClientRect();
      const margin = 12;
      const left = Math.max(margin, Math.min(anchor.left, window.innerWidth - bounds.width - margin));
      const below = anchor.bottom + 6;
      const top = below + bounds.height <= window.innerHeight - margin
        ? below
        : Math.max(margin, anchor.top - bounds.height - 6);
      panel.style.left = left + "px";
      panel.style.top = Math.min(top, Math.max(margin, window.innerHeight - bounds.height - margin)) + "px";
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(panel);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      observer.disconnect();
      if (panel.isConnected && panel.matches(":popover-open")) panel.hidePopover();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  useEffect(() => {
    if (open && view === "days" && focusDay.current) {
      root.current?.querySelector<HTMLButtonElement>('[data-day="' + iso(cursor) + '"]')?.focus();
      focusDay.current = false;
    }
  }, [open, view, cursor]);

  function toggle() {
    if (open) { setOpen(false); return; }
    focusDay.current = true;
    setCursor(value ? fromIso(value) : today());
    setView("days");
    setOpen(true);
  }
  function select(date: Date) {
    onChange(iso(date));
    setOpen(false);
    trigger.current?.focus();
  }
  function move(amount: number) {
    if (view === "years") {
      setCursor(new Date(Math.max(firstYear, Math.min(lastYear, year + amount * 12)), month, 1, 12));
    } else if (view === "months") {
      setCursor(new Date(Math.max(firstYear, Math.min(lastYear, year + amount)), month, 1, 12));
    } else {
      const next = new Date(year, month + amount, 1, 12);
      if (next.getFullYear() >= firstYear && next.getFullYear() <= lastYear) setCursor(next);
    }
  }
  function dayKeys(event: KeyboardEvent<HTMLButtonElement>) {
    const offsets: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    let offset = offsets[event.key];
    if (event.key === "Home") offset = -cursor.getDay();
    if (event.key === "End") offset = 6 - cursor.getDay();
    if (offset === undefined) return;
    event.preventDefault();
    const next = new Date(year, month, cursor.getDate() + offset, 12);
    if (next.getFullYear() < firstYear || next.getFullYear() > lastYear) return;
    focusDay.current = true;
    setCursor(next);
  }
  return <div ref={root} className={styles.root} onKeyDown={event => {
    if (event.key === "Escape" && open) {
      event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus();
    }
  }} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
  }}>
      <label htmlFor={id} className={hideLabel ? `${styles.label} ${styles.visuallyHidden}` : styles.label}>{label}</label>
    <button ref={trigger} id={id} type="button" data-date-field={name} className={styles.trigger} aria-expanded={open}
      aria-label={label + ", " + (value ? display(fromIso(value)) : "Choose a date")}
      aria-controls={open ? id + "-calendar" : undefined} data-invalid={error ? "true" : undefined}
      aria-describedby={error ? id + "-error" : undefined} onClick={toggle}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>
      <span className={value ? "" : styles.placeholder}>{value ? display(fromIso(value)) : "Choose a date"}</span>
      <span className={styles.chevron}><Chevron direction="down"/></span>
    </button>
    <input type="hidden" name={name} value={value}/>
    {error && <span id={id + "-error"} className={styles.error} role="alert">{error}</span>}
    {open && <section ref={calendar} id={id + "-calendar"} popover="manual" className={styles.calendar} aria-label="Choose a date">
      <div className={styles.calendarHeader}>
        <button type="button" className={styles.arrow} aria-label="Previous" onClick={() => move(-1)}><Chevron direction="left"/></button>
        <div className={styles.period}>
          <button type="button" aria-label="Choose month" onClick={() => setView(view === "months" ? "days" : "months")}>{months[month]}</button>
          <button type="button" aria-label="Choose year" onClick={() => setView(view === "years" ? "days" : "years")}>{year}</button>
        </div>
        <button type="button" className={styles.arrow} aria-label="Next" onClick={() => move(1)}><Chevron direction="right"/></button>
      </div>
      {view === "days" ? <>
        <div className={styles.days}>
          {weekdays.map(day => <span className={styles.weekday} key={day}>{day}</span>)}
          {Array.from({ length: first }, (_, i) => <span key={"blank" + i}/>)}
          {Array.from({ length: count }, (_, i) => {
            const date = new Date(year, month, i + 1, 12);
            const key = iso(date);
            return <button type="button" key={key} data-day={key} tabIndex={key === iso(cursor) ? 0 : -1}
              className={styles.day + (key === value ? " " + styles.selected : "") + (key === iso(today()) ? " " + styles.today : "")}
              aria-label={display(date)} aria-pressed={key === value}
              onFocus={() => { if (key !== iso(cursor)) setCursor(date); }}
              onKeyDown={dayKeys} onClick={() => select(date)}>{i + 1}</button>;
          })}
        </div>
        <div className={styles.calendarFooter}><button type="button" onClick={() => select(today())}>Today</button></div>
      </> : <div className={styles.choices}>
        {view === "months" ? months.map((label, index) => <button type="button" key={label}
          className={index === month ? styles.selected : ""} onClick={() => {
            focusDay.current = true; setCursor(new Date(year, index, 1, 12)); setView("days");
          }}>{label.slice(0, 3)}</button>) :
          Array.from({ length: 12 }, (_, i) => yearStart + i).filter(y => y >= firstYear && y <= lastYear).map(y =>
            <button type="button" key={y} className={y === year ? styles.selected : ""} onClick={() => {
              focusDay.current = true; setCursor(new Date(y, month, 1, 12)); setView("days");
            }}>{y}</button>)}
      </div>}
    </section>}
  </div>;
}
