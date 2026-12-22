import { initialAnnualPlans, initialProposals, type AnnualPlan, type CalendarProposal, type CriticalActivity } from "./annual-plan";
import { initialAssessments, type Assessment } from "./assessment";
import type { Training } from "./training";

export type StoredFile = { name: string; type: string; content: string };
export type PlanningDocument = { id: number; name: string; short: string; period: string; status: string; description: string; file?: StoredFile };
export type ProjectProfile = {
  id: number; reference: string; planId: number; interventionId: number; proposalId: number;
  title: string; date: string; venue: string; mode: string; host: string; rationale: string; objectives: string;
  participants: number; budget: { category: string; amount: number }[];
  nomineeAssessmentIds?: number[];
  speakerIds?: number[];
  status: "Draft" | "Approved"; signedCopy?: StoredFile;
};
export type Task = { id: string; phase: "Preparation" | "Delivery" | "Closure"; title: string; done: boolean; owner: string; due: string; evidence?: StoredFile };
export const implementationChecklist: [Task["phase"], string][] = [
  ["Preparation", "Confirm approved training details"], ["Preparation", "Confirm speaker and venue"],
  ["Preparation", "Prepare invitations and materials"], ["Delivery", "Record attendance"],
  ["Delivery", "Collect assessments and evaluations"], ["Closure", "Prepare training report"],
  ["Closure", "Verify certificates and follow-up plans"],
];
export type Participant = { id: number; name: string; email?: string; rsvp?: "Pending" | "Going" | "Unable"; office: string; position: string; attended: boolean; pre: string; post: string; evaluation: string; certificate: boolean };
export type SessionMaterial = { id: number; category: "Presentation material" | "Speaker confirmation"; file: StoredFile };
export type SeminarRecord = { trainingId: number; tasks: Task[]; participants: Participant[]; report: string; materials?: SessionMaterial[] };
export function seminarForTraining(training: Training, assessments: Assessment[]): SeminarRecord {
  const nominees = new Map(assessments.filter(person => training.nomineeAssessmentIds?.includes(person.id)).map(person => [person.id, person]));
  return { trainingId: training.id,
    tasks: implementationChecklist.map(([phase, title], index) => ({ id: String(index), phase, title, done: false, owner: "", due: "" })),
    participants: [...nominees.values()].map(person => ({ id: person.id, name: person.name, email: person.email,
      rsvp: person.email ? "Pending" : undefined, office: person.office, position: person.position,
      attended: false, pre: "", post: "", evaluation: "", certificate: false })),
    report: "" };
}
export type ApplicationPlan = { id: number; trainingId: number; learner: string; objective: string; activities: string; indicators: string; resources: string; followUp: string; status: "Draft" | "Agreed" | "Followed up"; outcome: string };
export type Speaker = { id: number; name: string; organization: string; expertise: string; contact: string };
export type RoomReadiness = { id: string; label: string; ready: boolean };
export type Room = {
  id: number; name: string; capacity: number; equipment: string; checked: boolean;
  readiness?: RoomReadiness[]; checkedAt?: string; checkedBy?: string; issue?: string;
};
export type WorkspaceData = {
  trainings: Training[]; assessments: Assessment[]; annualPlans: AnnualPlan[]; proposals: CalendarProposal[];
  activities: CriticalActivity[]; documents: PlanningDocument[]; profiles: ProjectProfile[];
  seminars: SeminarRecord[]; applications: ApplicationPlan[]; speakers: Speaker[]; rooms: Room[];
};
export type StaffRole = "Admin" | "L&D" | "HR" | "Employee" | "IT";
export type Staff = { id: number; name: string; email: string; role: StaffRole };
export function newRecordId() {
  const random = new Uint32Array(1);
  crypto.getRandomValues(random);
  return Date.now() * 1000 + random[0] % 1000;
}

export const initialTrainings: Training[] = [
  { id: 1, title: "Records Management Workshop", date: "2027-01-14", venue: "LTO Bulwagan", time: "9:00 AM – 12:00 PM", status: "Approved", participants: 28 },
  { id: 2, title: "Public Service Ethics", date: "2027-01-21", venue: "LTO Conference Room", time: "1:00 PM – 4:00 PM", status: "Pending", participants: 32 },
  { id: 3, title: "Digital Records Orientation", date: "2027-02-04", venue: "LTO Bulwagan", time: "9:00 AM – 12:00 PM", status: "Approved", participants: 26 },
];
const initialDocuments: PlanningDocument[] = [
  { id: 1, name: "Training Needs Assessment", short: "TNA · Annex A", period: "CY 2027", status: "For review", description: "Employee and supervisor ratings and recommended interventions." },
  { id: 2, name: "Indicative L&D Calendar", short: "Training proposals", period: "CY 2027", status: "Draft", description: "Proposed programs, schedules and estimated budgets." },
  { id: 3, name: "Annual Training Interventions Plan", short: "ATIP · Annex B", period: "CY 2027", status: "Draft", description: "Annual interventions, costs and signatories." },
];
export function initialWorkspace(): WorkspaceData {
  return { trainings: initialTrainings, assessments: initialAssessments, annualPlans: initialAnnualPlans,
    proposals: initialProposals, activities: [], documents: initialDocuments, profiles: [], seminars: [],
    applications: [], speakers: [], rooms: [{ id: 1, name: "LTO Bulwagan", capacity: 200, equipment: "Projector, screen, Wi-Fi", checked: false,
      readiness: defaultRoomReadiness() }] };
}
export function defaultRoomReadiness(): RoomReadiness[] {
  return ["Seating and room layout", "Projector and screen", "Audio and microphones", "Power outlets", "Internet access", "Accessibility and safety"]
    .map((label, index) => ({ id: String(index), label, ready: false }));
}
export async function storeFile(file: File): Promise<StoredFile> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return { name: file.name, type: file.type || "application/octet-stream", content: btoa(binary) };
}
export function downloadFile(file: StoredFile) {
  const bytes = Uint8Array.from(atob(file.content), c => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: file.type }));
  const link = document.createElement("a"); link.href = url; link.download = file.name; link.click(); URL.revokeObjectURL(url);
}
