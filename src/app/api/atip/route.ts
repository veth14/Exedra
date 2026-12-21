import { exportAtip } from "../../../lib/atip-export";
import { type AnnualPlan, planGroups } from "../../../lib/annual-plan";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const input = await request.json();
    const validText = (value: unknown) => typeof value === "string" && value.length <= 1000;
    if (!Number.isInteger(input?.year) || input.year < 1900 || input.year > 2100 ||
      !Array.isArray(input.interventions) || input.interventions.length > 500 ||
      !input.interventions.every((i: Record<string, unknown>) =>
        i && planGroups.some(g => g === i.group) &&
        ["title", "type", "provider", "participants", "schedule"].every(k => validText(i[k])) &&
        [i.inHouse, i.atip].every(n => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1e12))) {
      return Response.json({ error: "Invalid plan details." }, { status: 400 });
    }
    const document = await exportAtip(input as AnnualPlan);
    return new Response(new Uint8Array(document), { headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": 'attachment; filename="ATIP-CY-' + input.year + '.docx"',
      "Cache-Control": "no-store",
    } });
  } catch {
    return Response.json({ error: "Could not prepare the Word document." }, { status: 500 });
  }
}
