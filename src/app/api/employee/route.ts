import { gap } from "../../../lib/assessment";
import type { EmployeePortalData } from "../../../lib/employee";
import { getStaff, readWorkspace, sameOrigin, saveEmployeeRsvp, tokenFrom } from "../../../lib/workspace-db";

export const runtime = "nodejs";
export async function GET(request: Request) {
  const staff = await getStaff(tokenFrom(request));
  if (!staff) return Response.json({ error: "Sign in required." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  if (staff.role !== "Employee") return Response.json({ error: "This service is for employee accounts." }, { status: 403, headers: { "Cache-Control": "no-store" } });

  const email = staff.email.trim().toLowerCase();
  const data = (await readWorkspace()).data;
  const assessment = data.assessments
    .filter(item => item.email?.trim().toLowerCase() === email && item.status === "Reviewed")
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const reviews = data.assessments.filter(item => item.email?.trim().toLowerCase() === email && item.status === "Reviewed")
    .flatMap(item => item.reassessments ?? []).map(item => ({ name: item.competency, rating: item.rating, date: item.date,
      training: data.trainings.find(training => training.id === item.trainingId)?.title ?? "Training session" }))
    .sort((a, b) => b.date.localeCompare(a.date));
  const trainings = new Map(data.trainings.map(item => [item.id, item]));
  const sessions: EmployeePortalData["sessions"] = [];
  for (const record of data.seminars) {
    const training = trainings.get(record.trainingId);
    if (!training) continue;
    for (const participant of record.participants) {
      if (participant.email?.trim().toLowerCase() !== email) continue;
      sessions.push({ id: training.id, title: training.title, date: training.date, time: training.time, venue: training.venue,
        attended: participant.attended, certificate: participant.certificate, rsvp: participant.rsvp ?? "Pending", pre: participant.pre, post: participant.post, evaluation: participant.evaluation });
    }
  }
  sessions.sort((a, b) => b.date.localeCompare(a.date));
  const profile = assessment ? { name: assessment.name, position: assessment.position, office: assessment.office, grade: assessment.grade } : null;
  const competencies = assessment?.competencies.map(item => ({ name: item.name, category: item.category, target: item.target,
    gap: gap(item), training: item.training })) ?? [];
  const result: EmployeePortalData = { email, profile, competencies, sessions, reviews };
  return Response.json(result, { headers: { "Cache-Control": "no-store", "Vary": "Cookie" } });
}
export async function POST(request: Request) {
  const staff = await getStaff(tokenFrom(request));
  if (!staff) return Response.json({ error: "Sign in required." }, { status: 401 });
  if (staff.role !== "Employee" || !sameOrigin(request)) return Response.json({ error: "Request not allowed." }, { status: 403 });
  try {
    const body = await request.json();
    if (!Number.isSafeInteger(body.trainingId) || !["Going", "Unable"].includes(body.response)) {
      return Response.json({ error: "Choose a response for a training session." }, { status: 400 });
    }
    const result = await saveEmployeeRsvp(staff, body.trainingId, body.response);
    if ("error" in result) return Response.json({ error: result.error }, { status: result.error === "not-found" ? 404 : 400 });
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch { return Response.json({ error: "The response could not be saved." }, { status: 400 }); }
}
