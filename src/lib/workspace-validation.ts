import { linkedProposals, planStatus, signatureRoles, nextSignature } from "./annual-plan";
import type { WorkspaceData } from "./workspace";

function timeRange(value: string) {
  const matches = [...value.matchAll(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/gi)];
  if (matches.length < 2) return null;
  return matches.slice(0, 2).map(match => (Number(match[1]) % 12 + (match[3].toUpperCase() === "PM" ? 12 : 0)) * 60 +
    Number(match[2] || "0")) as [number, number];
}

export function validWorkflow(previous: WorkspaceData, next: WorkspaceData) {
  const validNominees = (ids?: number[]) => ids === undefined || (Array.isArray(ids) && new Set(ids).size === ids.length &&
    ids.every(id => Number.isSafeInteger(id) && next.assessments.some(assessment => assessment.id === id)));
  if (next.proposals.some(proposal => !validNominees(proposal.nomineeAssessmentIds)) ||
    next.profiles.some(profile => !validNominees(profile.nomineeAssessmentIds)) ||
    next.trainings.some(training => !validNominees(training.nomineeAssessmentIds))) return false;
  for (const assessment of next.assessments) {
    const reviewIds = new Set<number>();
    if ((assessment.reassessments ?? []).some(review => {
      const seminar = next.seminars.find(item => item.trainingId === review.trainingId);
      const attended = seminar?.participants.some(participant => participant.attended && (assessment.email
        ? participant.email?.trim().toLowerCase() === assessment.email.trim().toLowerCase()
        : participant.name.trim().toLowerCase() === assessment.name.trim().toLowerCase()));
      const invalid = !Number.isSafeInteger(review.id) || review.id <= 0 || reviewIds.has(review.id) || !attended ||
        !assessment.competencies.some(competency => competency.name === review.competency) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(review.date) || !["1", "2", "3", "4", "N/A"].includes(review.rating) ||
        !review.reviewer.trim() || review.remarks.length > 300;
      reviewIds.add(review.id);
      return invalid;
    })) return false;
  }
  for (const plan of next.annualPlans) {
    for (let index = 0; index < signatureRoles.length; index++) {
      const role = signatureRoles[index];
      if (plan.signatures[role] && (!nextSignature(plan, index) || !plan.signatures[role]?.name || !plan.signatures[role]?.date)) return false;
    }
    const entries = plan.funding ?? [];
    if (entries.length && planStatus(plan) !== "Approval recorded") return false;
    if (entries.some(f => !Number.isFinite(f.amount) || f.amount <= 0 || !f.date ||
      !plan.interventions.some(i => i.id === f.interventionId) ||
      !next.profiles.some(p => p.status === "Approved" && p.planId === plan.id &&
        p.interventionId === f.interventionId && p.reference === f.reference))) return false;
    if (entries.reduce((sum, f) => sum + f.amount, 0) > (plan.allotment ?? 0)) return false;
    for (const intervention of plan.interventions) {
      const allocated = entries.filter(f => f.interventionId === intervention.id).reduce((sum, f) => sum + f.amount, 0);
      if (allocated > intervention.inHouse + intervention.atip) return false;
    }
  }
  const refs = new Set<string>();
  for (const p of next.profiles) {
    const plan = next.annualPlans.find(a => a.id === p.planId);
    const intervention = plan?.interventions.find(i => i.id === p.interventionId);
    if (!plan || planStatus(plan) !== "Approval recorded" || !intervention ||
      !linkedProposals(intervention).includes(p.proposalId) || !next.proposals.some(x => x.id === p.proposalId) ||
      !p.reference || refs.has(p.reference) || !Array.isArray(p.budget) ||
      p.budget.some(b => !Number.isFinite(b.amount) || b.amount < 0)) return false;
    if ((p.speakerIds ?? []).some(id => !next.speakers.some(s => s.id === id))) return false;
    refs.add(p.reference);
    if (p.status === "Approved" && (!p.signedCopy?.name.toLowerCase().endsWith(".pdf") ||
      !p.signedCopy.content.startsWith("JVBERi0") || !p.title || !p.date || !p.venue || !p.rationale || !p.objectives || !p.host ||
      p.participants < 1 || !p.budget.some(b => b.amount > 0))) return false;
    const old = previous.profiles.find(x => x.id === p.id);
    if (old?.status === "Approved" && JSON.stringify(old) !== JSON.stringify(p)) return false;
    const profileBudget = p.budget.reduce((sum, item) => sum + item.amount, 0);
    if (profileBudget > intervention.inHouse + intervention.atip) return false;
  }
  for (const plan of next.annualPlans) {
    for (const intervention of plan.interventions) {
      const profileBudget = next.profiles.filter(p => p.planId === plan.id && p.interventionId === intervention.id)
        .reduce((sum, p) => sum + p.budget.reduce((total, item) => total + item.amount, 0), 0);
      if (profileBudget > intervention.inHouse + intervention.atip) return false;
    }
  }
  if (previous.profiles.some(p => p.status === "Approved" && !next.profiles.some(x => x.id === p.id))) return false;
  const scheduled = new Set<number>();
  for (const training of next.trainings) {
    const old = previous.trainings.find(t => t.id === training.id);
    if (!training.profileId) { if (!old || old.profileId) return false; continue; }
    if (scheduled.has(training.profileId)) return false;
    scheduled.add(training.profileId);
    const p = next.profiles.find(x => x.id === training.profileId);
    const plan = next.annualPlans.find(x => x.id === p?.planId);
    const funded = (plan?.funding ?? []).filter(f => f.interventionId === p?.interventionId && f.reference === p?.reference).reduce((n, f) => n + f.amount, 0);
    const cost = p?.budget.reduce((n, b) => n + b.amount, 0) ?? 0;
    if (!p || p.status !== "Approved" || !plan || planStatus(plan) !== "Approval recorded" || cost <= 0 || funded < cost ||
      !training.date || training.title !== p.title || training.venue !== p.venue || training.status !== "Approved") return false;
    for (const other of next.trainings) {
      if (other.id === training.id || other.date !== training.date || other.status === "Draft" ||
        other.venue.trim().toLowerCase() !== training.venue.trim().toLowerCase()) continue;
      const start = timeRange(training.time);
      const occupied = timeRange(other.time);
      if (!start || !occupied || (start[0] < occupied[1] && start[1] > occupied[0])) return false;
    }
  }
  const seminarIds = new Set<number>();
  for (const seminar of next.seminars) {
    const training = next.trainings.find(t => t.id === seminar.trainingId);
    if (!training || training.status !== "Approved" || seminarIds.has(seminar.trainingId) || !Array.isArray(seminar.tasks) || !Array.isArray(seminar.participants)) return false;
    seminarIds.add(seminar.trainingId);
    const taskIds = new Set<string>();
    if (seminar.tasks.some(t => !t.id || taskIds.has(t.id) || !t.title.trim() ||
      !["Preparation", "Delivery", "Closure"].includes(t.phase) || (t.evidence && t.evidence.content.length > 7_000_000))) return false;
    for (const task of seminar.tasks) taskIds.add(task.id);
    const participantIds = new Set<number>();
    if (seminar.participants.some(p => !p.id || participantIds.has(p.id) || !p.name.trim() ||
      (p.certificate && !p.attended))) return false;
    for (const participant of seminar.participants) participantIds.add(participant.id);
    const materials = seminar.materials ?? [];
    const materialIds = new Set<number>();
    if (materials.length > 20 || materials.some(material => !Number.isSafeInteger(material.id) || material.id <= 0 || materialIds.has(material.id) ||
      !["Presentation material", "Speaker confirmation"].includes(material.category) || !material.file.name.trim() || !material.file.content ||
      material.file.content.length > 7_000_000 || !/^[A-Za-z0-9+/]*={0,2}$/.test(material.file.content))) return false;
    for (const material of materials) materialIds.add(material.id);
  }
  const applicationIds = new Set<number>();
  if (next.applications.some(a => !next.trainings.some(t => t.id === a.trainingId && t.status === "Approved") ||
    !a.id || applicationIds.has(a.id) || !a.learner.trim() || !a.objective.trim() || !a.activities.trim() || !a.indicators.trim() ||
    !/^\d{4}-\d{2}-\d{2}$/.test(a.followUp) || !["Draft", "Agreed", "Followed up"].includes(a.status) ||
    (a.status === "Followed up" && !a.outcome.trim()))) return false;
  for (const application of next.applications) applicationIds.add(application.id);
  const roomIds = new Set<number>();
  if (next.rooms.some(room => !room.name.trim() || room.capacity < 1 || roomIds.has(room.id))) return false;
  for (const room of next.rooms) roomIds.add(room.id);
  if (next.rooms.some(room => {
    const checks = room.readiness ?? [];
    const ids = new Set<string>();
    let invalid = false;
    for (const check of checks) {
      if (!check.id || !check.label.trim() || ids.has(check.id)) invalid = true;
      ids.add(check.id);
    }
    return invalid || (room.checked && (!checks.length || checks.some(check => !check.ready) || !room.checkedAt || !room.checkedBy?.trim())) ||
      (Boolean(room.checkedAt) && !room.checked && !room.issue?.trim());
  })) return false;
  return true;
}
