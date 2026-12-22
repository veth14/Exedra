export const planGroups = ["External agencies", "Office policies", "Other interventions"] as const;
export const interventionTypes = ["Foundation Training", "Technical Training", "Managerial, Leadership and Supervisory"] as const;
export type PlanGroup = typeof planGroups[number];
export const signatureRoles = [
  "Prepared by · L&D Interventions Unit",
  "Certified correct · HR Management Section",
  "Noted by · GAD-TWG",
  "Noted by · Administrative Division",
  "Allotment confirmed · Budget Section and Financial Division",
  "Approved by · Regional Director / Assistant Secretary",
] as const;
export type SignatureRole = typeof signatureRoles[number];
export type CalendarProposal = {
  id: number; year: number; title: string; group: PlanGroup; type: string; provider: string;
  participants: string; count: number; schedule: string; duration: string; mode: "Online" | "Face-to-face";
  priority: "High" | "Medium" | "Low"; objectives: string; budget: number;
  status: "Proposed" | "Consolidated";
  sourceCompetency?: string;
  nomineeAssessmentIds?: number[];
  startDate?: string; endDate?: string; facilitator?: string; venueZone?: string;
};
export type CriticalActivity = { id: number; title: string; startDate: string; endDate: string };
export function planningConflicts(proposal: CalendarProposal, proposals: CalendarProposal[], activities: CriticalActivity[]) {
  if (!proposal.startDate) return [];
  const end = proposal.endDate || proposal.startDate;
  const overlaps = (start: string, finish: string) => start <= end && finish >= proposal.startDate!;
  const same = (a?: string, b?: string) => Boolean(a?.trim() && b?.trim() && a.trim().toLowerCase() === b.trim().toLowerCase());
  const warnings: string[] = [];
  for (const other of proposals) {
    if (other.id === proposal.id || !other.startDate || !overlaps(other.startDate, other.endDate || other.startDate)) continue;
    const shared = [same(proposal.facilitator, other.facilitator) && "facilitator",
      same(proposal.venueZone, other.venueZone) && "venue zone",
      same(proposal.participants, other.participants) && "target participants"].filter(Boolean);
    if (shared.length) warnings.push(other.title + " shares " + shared.join(", ") + ".");
  }
  for (const activity of activities) {
    if (overlaps(activity.startDate, activity.endDate || activity.startDate)) warnings.push("Overlaps agency activity: " + activity.title + ".");
  }
  return warnings;
}
export const initialProposals: CalendarProposal[] = [
  { id: 1, year: 2027, title: "Records Management Workshop", group: "External agencies", type: "Technical Training", provider: "National Archives of the Philippines", participants: "Records personnel", count: 28, schedule: "First quarter", duration: "3 hours", mode: "Face-to-face", priority: "High", objectives: "Strengthen records management practices.", budget: 28000, status: "Consolidated" },
  { id: 2, year: 2027, title: "Public Service Ethics", group: "External agencies", type: "Foundation Training", provider: "Civil Service Commission", participants: "LTO personnel", count: 32, schedule: "First quarter", duration: "3 hours", mode: "Online", priority: "High", objectives: "Review ethical standards in public service.", budget: 32000, status: "Consolidated" },
  { id: 3, year: 2027, title: "Digital Records Orientation", group: "Office policies", type: "Technical Training", provider: "Records Division", participants: "Administrative staff", count: 26, schedule: "February", duration: "3 hours", mode: "Face-to-face", priority: "Medium", objectives: "Introduce digital records procedures.", budget: 12000, status: "Consolidated" },
  { id: 4, year: 2027, title: "Customer Service Workshop", group: "Other interventions", type: "Foundation Training", provider: "L&D Office", participants: "Frontline personnel", count: 30, schedule: "Second quarter", duration: "1 day", mode: "Face-to-face", priority: "Medium", objectives: "Improve frontline service delivery.", budget: 18000, status: "Consolidated" },
  { id: 5, year: 2027, title: "Data Privacy Refresher", group: "Office policies", type: "Technical Training", provider: "L&D Office", participants: "All personnel", count: 25, schedule: "Third quarter", duration: "2 hours", mode: "Online", priority: "High", objectives: "Refresh staff on handling personal information.", budget: 8000, status: "Proposed" },
];
export type Intervention = {
  id: number; group: PlanGroup; title: string; type: string; provider: string;
  participants: string; schedule: string; inHouse: number; atip: number;
  proposalId?: number;
  proposalIds?: number[]; duration?: string; mode?: string;
};
export function linkedProposals(item: Intervention) {
  return item.proposalIds ?? (item.proposalId === undefined ? [] : [item.proposalId]);
}
export type FundingEntry = {
  id: number; interventionId: number; amount: number; date: string;
  reference: string; status: "Allocated" | "Actual"; voucher?: string; actualDate?: string;
};
export type AnnualPlan = {
  id: number; year: number; ready: boolean; interventions: Intervention[];
  signatures: Partial<Record<SignatureRole, { name: string; date: string }>>;
  allotment?: number;
  funding?: FundingEntry[];
  history?: { action: string; date: string }[];
};
export const initialAnnualPlans: AnnualPlan[] = [{
  id: 1, year: 2027, ready: false, allotment: 20000000,
  interventions: [
    { id: 1, group: "External agencies", title: "Technical training by other agencies", type: "Technical Training", provider: "External agencies", participants: "LTO personnel", schedule: "CY 2027", inHouse: 0, atip: 28000 },
  ].map(item => ({ ...item, group: item.group as PlanGroup, proposalIds: [1] })),
  signatures: {},
}];
export function nextSignature(plan: AnnualPlan, index: number) {
  if (!plan.ready) return false;
  if (index <= 1) return index === 0 || Boolean(plan.signatures[signatureRoles[0]]);
  if (index === 2 || index === 3) return Boolean(plan.signatures[signatureRoles[1]]);
  if (index === 4) return Boolean(plan.signatures[signatureRoles[2]] && plan.signatures[signatureRoles[3]]);
  return Boolean(plan.signatures[signatureRoles[4]]);
}
export function recordEvent(plan: AnnualPlan, action: string): AnnualPlan {
  return { ...plan, history: [...(plan.history ?? []), { action, date: new Date().toISOString() }] };
}
export function planStatus(plan: AnnualPlan) {
  return plan.signatures[signatureRoles[5]] ? "Approval recorded" : plan.ready ? "Awaiting signature" : "Draft";
}
export function peso(value: number) {
  return new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 }).format(value);
}
