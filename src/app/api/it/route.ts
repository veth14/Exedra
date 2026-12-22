import { addStaff, getStaff, listAudit, listStaff, resetStaffPassword, sameOrigin, tokenFrom } from "../../../lib/workspace-db";
import type { StaffRole } from "../../../lib/workspace";

export const runtime = "nodejs";
function allowed(role?: string) { return role === "IT" || role === "Admin"; }
export async function GET(request: Request) {
  const actor = await getStaff(tokenFrom(request));
  if (!actor) return Response.json({ error: "Sign in required." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  if (!allowed(actor.role)) return Response.json({ error: "IT access required." }, { status: 403, headers: { "Cache-Control": "no-store" } });
  const before = Number(new URL(request.url).searchParams.get("before"));
  const audit = await listAudit(100, Number.isSafeInteger(before) && before > 0 ? before : undefined);
  return Response.json({ staff: await listStaff(), audit, hasMore: audit.length === 100 }, { headers: { "Cache-Control": "no-store" } });
}
export async function POST(request: Request) {
  const actor = await getStaff(tokenFrom(request));
  if (!actor || !allowed(actor.role) || !sameOrigin(request)) return Response.json({ error: "Request not allowed." }, { status: 403 });
  try {
    const body = await request.json();
    if (body.action === "create-account") {
      const staff = await addStaff(String(body.name ?? ""), String(body.email ?? "").trim(), String(body.password ?? ""), body.role as StaffRole, actor);
      return Response.json({ ok: true, staff });
    }
    if (body.action !== "reset-password") return Response.json({ error: "Choose an account action." }, { status: 400 });
    await resetStaffPassword(actor, Number(body.staffId), String(body.password ?? ""), tokenFrom(request));
    return Response.json({ ok: true });
  } catch (error) { return Response.json({ error: error instanceof Error ? error.message : "Account change failed." }, { status: 400 }); }
}
