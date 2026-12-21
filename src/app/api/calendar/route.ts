import { exportCalendar } from "../../../lib/atip-export";
import type { CalendarProposal } from "../../../lib/annual-plan";

export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const input = await request.json();
    if (!Number.isInteger(input?.year) || input.year < 1900 || input.year > 2100 ||
      !Array.isArray(input.proposals) || input.proposals.length > 500 ||
      !input.proposals.every((p: Record<string, unknown>) => p &&
        ["priority", "title", "objectives", "participants", "schedule", "duration", "mode", "provider"]
          .every(k => typeof p[k] === "string" && (p[k] as string).length <= 1000) &&
        [p.count, p.budget].every(n => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1e12))) {
      return Response.json({ error: "Invalid calendar details." }, { status: 400 });
    }
    const document = await exportCalendar(input.year, input.proposals as CalendarProposal[]);
    return new Response(new Uint8Array(document), { headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": 'attachment; filename="LD-Calendar-CY-' + input.year + '.docx"',
      "Cache-Control": "no-store",
    } });
  } catch {
    return Response.json({ error: "Could not prepare the Word document." }, { status: 500 });
  }
}
