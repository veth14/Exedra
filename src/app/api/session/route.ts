import { addStaff, endSession, getStaff, login, needsSetup, recordAudit, sameOrigin, sessionCookie, startSession, tokenFrom } from "../../../lib/workspace-db";

export const runtime = "nodejs";
export async function GET(request: Request) {
  return Response.json({ setup: needsSetup(), staff: getStaff(tokenFrom(request)) }, { headers: { "Cache-Control": "no-store" } });
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "Request not allowed." }, { status: 403 });
  try {
    const body = await request.json();
    if (body.action === "logout") {
      const staff = getStaff(tokenFrom(request));
      if (staff) recordAudit(staff.id, "Signed out");
      endSession(tokenFrom(request));
      return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie("", request, true) } });
    }
    const staff = body.action === "setup"
      ? addStaff(String(body.name ?? ""), String(body.email ?? "").trim(), String(body.password ?? ""), "Admin")
      : body.action === "login" ? login(String(body.email ?? "").trim(), String(body.password ?? "")) : null;
    if (!staff) return Response.json({ error: "Sign in failed. Check your details or try again later." }, { status: 401 });
    return Response.json({ staff }, { headers: { "Set-Cookie": sessionCookie(startSession(staff), request) } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Request failed." }, { status: 400 });
  }
}
