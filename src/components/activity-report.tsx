import { gap, type Assessment } from "../lib/assessment";
import type { ApplicationPlan, SeminarRecord } from "../lib/workspace";
import type { Training } from "../lib/training";
import styles from "./activity-report.module.css";

function dateLabel(value: string) {
  const date = new Date(value + "T12:00:00");
  return Number.isNaN(date.valueOf()) ? "Date not recorded" : date.toLocaleDateString("en-PH", { day: "numeric", month: "short", year: "numeric" });
}

export function ActivityReport({ year, trainings, seminars, assessments, applications }: {
  year: number; trainings: Training[]; seminars: SeminarRecord[]; assessments: Assessment[]; applications: ApplicationPlan[];
}) {
  const sessions = trainings.filter(training => training.status === "Approved" && training.date.startsWith(String(year))).sort((a, b) => a.date.localeCompare(b.date));
  const records = new Map(seminars.map(seminar => [seminar.trainingId, seminar]));
  const participants = sessions.flatMap(session => records.get(session.id)?.participants ?? []);
  const attended = participants.filter(person => person.attended).length;
  const certificates = participants.filter(person => person.certificate && person.attended).length;
  const followUps = applications.filter(plan => plan.followUp.startsWith(String(year)));
  const dueToday = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Manila" });
  const overdue = followUps.filter(plan => plan.status !== "Followed up" && plan.followUp < dueToday);
  const gaps = new Map<string, { category: string; count: number; maxGap: number }>();
  assessments.filter(item => item.status === "Reviewed").forEach(assessment => assessment.competencies.forEach(competency => {
    const amount = gap(competency);
    if (amount === null || amount === 0) return;
    const current = gaps.get(competency.name) ?? { category: competency.category, count: 0, maxGap: 0 };
    current.count += 1; current.maxGap = Math.max(current.maxGap, amount); gaps.set(competency.name, current);
  }));
  const priorities = [...gaps.entries()].sort((a, b) => b[1].count - a[1].count || b[1].maxGap - a[1].maxGap).slice(0, 5);
  const months = Array.from({ length: 12 }, (_, index) => {
    const key = String(index + 1).padStart(2, "0");
    const monthSessions = sessions.filter(session => session.date.slice(5, 7) === key);
    const monthAttendees = monthSessions.flatMap(session => records.get(session.id)?.participants ?? []);
    return { key, name: new Date(year, index, 1).toLocaleDateString("en-PH", { month: "long" }), count: monthSessions.length,
      registered: monthAttendees.length, attended: monthAttendees.filter(person => person.attended).length };
  }).filter(month => month.count > 0);
  const assessedCount = assessments.filter(item => item.status === "Reviewed").length;

  return <div className={styles.page}>
    <header className={styles.header}><div><p className={styles.kicker}>LEARNING &amp; DEVELOPMENT · ACTIVITY REPORT</p>
      <h1>Training activity</h1><p className={styles.subtitle}>A working summary of sessions, attendance and follow-up recorded for CY {year}.</p></div>
      <div className={styles.year}><small>REPORTING YEAR</small><strong>{year}</strong></div></header>
    <p className={styles.note}>Use this to check the records entered in Exedra. It does not rate training effectiveness or replace the approved L&amp;D report.</p>
    <section className={styles.summary} aria-label="Training activity summary">
      <article><small>APPROVED SESSIONS</small><strong>{sessions.length}</strong><span>scheduled in {year}</span></article>
      <article><small>ATTENDANCE RECORDED</small><strong>{attended}<i> / {participants.length}</i></strong><span>marked present / linked participants</span></article>
      <article><small>CERTIFICATES ISSUED</small><strong>{certificates}</strong><span>among attendees marked present</span></article>
      <article><small>FOLLOW-UPS OVERDUE</small><strong>{overdue.length}</strong><span>application plans past their due date</span></article>
    </section>
    <div className={styles.columns}>
      <section className={styles.panel}>
        <div className={styles.panelHeading}><div><h2>Sessions by month</h2><p>Approved sessions and attendance entries saved by staff.</p></div><span>{sessions.length} sessions</span></div>
        {months.length ? <div className={styles.monthTable}><div className={styles.tableHead}><span>MONTH</span><span>SESSIONS</span><span>ATTENDANCE</span></div>
          {months.map(month => <div className={styles.monthRow} key={month.key}><strong>{month.name}</strong><span>{month.count}</span>
            <span>{month.attended} of {month.registered}{month.registered === 0 ? " · not recorded" : ""}</span></div>)}</div> :
          <p className={styles.empty}>No approved sessions are scheduled for CY {year} yet.</p>}
      </section>
      <section className={styles.panel}>
        <div className={styles.panelHeading}><div><h2>Common competency gaps</h2><p>From reviewed TNA records with both ratings entered.</p></div><span>{assessedCount} reviewed</span></div>
        {priorities.length ? <ol className={styles.gapList}>{priorities.map(([name, item]) => <li key={name}>
          <span><strong>{name}</strong><small>{item.category} · gap in {item.count} reviewed {item.count === 1 ? "assessment" : "assessments"}</small></span><b>Up to {item.maxGap}</b>
        </li>)}</ol> : <p className={styles.empty}>No complete competency gaps are available in reviewed assessments.</p>}
      </section>
    </div>
    <section className={styles.panel + " " + styles.followups}>
      <div className={styles.panelHeading}><div><h2>Follow-up work</h2><p>Learning application plans with a follow-up date in CY {year}.</p></div><span>{overdue.length} overdue</span></div>
      {followUps.length ? <div className={styles.followupRows}>{followUps.sort((a, b) => a.followUp.localeCompare(b.followUp)).map(plan => {
        const title = trainings.find(training => training.id === plan.trainingId)?.title ?? "Training session";
        return <article key={plan.id}><span><strong>{plan.learner}</strong><small>{title} · due {dateLabel(plan.followUp)}</small></span>
          <b className={plan.status === "Followed up" ? styles.complete : plan.followUp < dueToday ? styles.overdue : ""}>{plan.status === "Followed up" ? "Recorded" : plan.followUp < dueToday ? "Overdue" : "Upcoming"}</b></article>;
      })}</div> : <p className={styles.empty}>No learning application follow-ups are recorded for CY {year}.</p>}
    </section>
    <p className={styles.footnote}>Figures reflect records currently linked in Exedra. Blank attendance, unlinked employees and incomplete TNA ratings are excluded from the related counts.</p>
  </div>;
}
