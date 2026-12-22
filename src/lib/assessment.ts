export const categories = ["Core", "Leadership", "Functional", "Organizational"] as const;
export type Category = typeof categories[number];
export const catalog: Record<Category, string[]> = {
  Core: ["Delivering Service Excellence", "Exemplifying Integrity", "Solving Problems and Making Decisions"],
  Leadership: ["Building Collaborative, Inclusive Working Relationships", "Creating and Nurturing a High Performing Organization", "Leading Change", "Managing Performance and Coaching for Results", "Thinking Strategically and Creatively"],
  Functional: ["Audit Management", "Equipment and Supplies Management", "Facilities and Resources Management", "Financial Acumen", "Government Accounting and Budgeting", "Human Resources Management", "Implementing Transportation Policies and Regulations", "Investigation", "Legal Management", "Operations Planning and Management", "Plate Making Operations", "Procurement Planning and Management", "Records Management", "Strategic Planning and Performance Management", "Systems and Programming", "Traffic Adjudication and Case Management", "Vehicle Inspection and Safety Compliance"],
  Organizational: ["Championing and Applying Innovation", "Demonstrating Personal Effectiveness", "Managing Information", "Planning and delivering", "Speaking Effectively", "Writing Effectively"],
};
export type Rating = "" | "1" | "2" | "3" | "4" | "N/A";
export type Competency = {
  name: string; category: Category; self: Rating; supervisor: Rating; target: Rating;
  training: "" | "Yes" | "No"; remarks: string;
};
export type Priority = { id: number; competency: string; intervention: string; timeframe: string };
export type CompetencyReassessment = { id: number; trainingId: number; competency: string; date: string; rating: Rating; reviewer: string; remarks: string };
export type Assessment = {
  id: number; name: string; email?: string; position: string; grade: string; office: string; supervisor: string;
  date: string; years: string; employment: string; status: "Draft" | "For review" | "Reviewed";
  competencies: Competency[]; priorities: Priority[]; reassessments?: CompetencyReassessment[];
};
export function blankCompetency(category: Category, name: string): Competency {
  return { category, name, self: "", supervisor: "", target: "", training: "", remarks: "" };
}
export function baseCompetencies(leadership: boolean) {
  return (["Core", ...(leadership ? ["Leadership" as const] : []), "Organizational"] as Category[])
    .flatMap(category => catalog[category].map(name => blankCompetency(category, name)));
}
export function gap(c: Competency): number | null {
  if (!/^[1-4]$/.test(c.supervisor) || !/^[1-4]$/.test(c.target)) return null;
  return Math.max(0, Number(c.target) - Number(c.supervisor));
}
function rated(category: Category, name: string, self: Rating, supervisor: Rating, target: Rating): Competency {
  return { ...blankCompetency(category, name), self, supervisor, target, training: Number(target) > Number(supervisor) ? "Yes" : "No" };
}
export const initialAssessments: Assessment[] = [
  {
    id: 1, name: "Maria Santos", position: "Administrative Officer", grade: "11", office: "Records Division",
    supervisor: "Andrea Reyes", date: "2027-01-06", years: "3", employment: "Permanent", status: "Reviewed",
    competencies: [
      rated("Core", catalog.Core[0], "3", "2", "3"),
      rated("Core", catalog.Core[1], "3", "3", "3"),
      rated("Core", catalog.Core[2], "2", "2", "3"),
      rated("Functional", "Records Management", "2", "2", "4"),
      rated("Organizational", "Managing Information", "3", "3", "3"),
      rated("Organizational", "Writing Effectively", "3", "2", "3"),
    ],
    priorities: [{ id: 1, competency: "Records Management", intervention: "Records management workshop", timeframe: "First quarter" }],
  },
  {
    id: 2, name: "Daniel Reyes", position: "Supervising Officer", grade: "18", office: "Operations Division",
    supervisor: "Patricia Cruz", date: "2027-01-08", years: "5", employment: "Permanent", status: "Draft",
    competencies: [
      rated("Core", catalog.Core[0], "3", "3", "4"),
      rated("Leadership", "Managing Performance and Coaching for Results", "2", "2", "4"),
      rated("Functional", "Operations Planning and Management", "3", "3", "4"),
    ], priorities: [],
  },
  {
    id: 3, name: "Ana Cruz", position: "Transportation Officer", grade: "15", office: "Field Operations",
    supervisor: "Daniel Reyes", date: "2027-01-10", years: "2", employment: "Permanent", status: "For review",
    competencies: [
      rated("Core", catalog.Core[0], "3", "3", "3"),
      rated("Functional", "Vehicle Inspection and Safety Compliance", "2", "2", "4"),
      rated("Organizational", "Speaking Effectively", "3", "2", "3"),
    ], priorities: [],
  },
];
