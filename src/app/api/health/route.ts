import { getStaff, readWorkspace, tokenFrom } from "../../../lib/workspace-db";
import { validWorkflow } from "../../../lib/workspace-validation";

export const runtime = "nodejs";
export async function GET(request: Request) {
  const staff = await getStaff(tokenFrom(request));
  if (!staff) return Response.json({ error: "Sign in required." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  if (staff.role !== "IT" && staff.role !== "Admin") return Response.json({ error: "IT access required." }, { status: 403, headers: { "Cache-Control": "no-store" } });

  const checkedAt = new Date().toISOString();
  const checks: { id: string; label: string; status: "Healthy" | "Needs attention"; detail: string }[] = [];
  let version = 0;
  let records = { trainings: 0, assessments: 0, sessions: 0, files: 0 };
  try {
    const workspace = await readWorkspace();
    version = workspace.version;
    const data = workspace.data;
    const valid = validWorkflow(data, data);
    records = { trainings: data.trainings.length, assessments: data.assessments.length, sessions: data.seminars.length,
      files: data.documents.length + data.seminars.reduce((sum, seminar) => sum + (seminar.materials?.length ?? 0) + seminar.tasks.filter(task => task.evidence).length, 0) };
    checks.push({ id: "workspace-db", label: "Workspace database", status: "Healthy", detail: `Saved workspace is readable · version ${version}` });
    checks.push({ id: "workspace-data", label: "Workspace records", status: valid ? "Healthy" : "Needs attention",
      detail: valid ? "Core record links and approval rules are consistent." : "Some records do not pass workflow checks. Review the data before making changes." });
  } catch {
    checks.push({ id: "workspace-db", label: "Workspace database", status: "Needs attention", detail: "The saved workspace could not be read." });
    checks.push({ id: "workspace-data", label: "Workspace records", status: "Needs attention", detail: "Record checks could not run until the workspace database is available." });
  }
  const memory = process.memoryUsage();
  checks.push({ id: "app-process", label: "Application process", status: "Healthy", detail: `Running · ${Math.round(process.uptime())} seconds · ${Math.round(memory.rss / 1024 / 1024)} MB memory` });
  const healthy = checks.every(check => check.status === "Healthy");
  return Response.json({ status: healthy ? "Healthy" : "Needs attention", checkedAt, version, records, checks,
    limits: ["This page checks Exedra and its saved workspace only.", "Hosting, network, email delivery, backups, and room devices are not connected to this prototype."] },
    { headers: { "Cache-Control": "no-store" } });
}
