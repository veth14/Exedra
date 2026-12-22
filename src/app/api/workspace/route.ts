import { getStaff, readWorkspace, sameOrigin, saveWorkspace, tokenFrom } from "../../../lib/workspace-db";

export const runtime = "nodejs";
export async function GET(request: Request) {
  const staff = await getStaff(tokenFrom(request));
  if (!staff) return Response.json({ error: "Sign in required." }, { status: 401 });
  if (staff.role === "Employee" || staff.role === "IT") return Response.json({ error: "This account does not have access to staff workspace records." }, { status: 403 });
  return Response.json(await readWorkspace(), { headers: { "Cache-Control": "no-store" } });
}
export async function PUT(request: Request) {
  const staff = await getStaff(tokenFrom(request));
  if (!staff || !sameOrigin(request)) return Response.json({ error: "Request not allowed." }, { status: 403 });
  if (staff.role === "Employee" || staff.role === "IT") return Response.json({ error: "This account cannot change staff workspace records." }, { status: 403 });
  if (Number(request.headers.get("content-length") || 0) > 50 * 1024 * 1024) return Response.json({ error: "Workspace is too large." }, { status: 413 });
  try {
    const body = await request.json();
    const result = await saveWorkspace(staff, body.version, body.data);
    if ("error" in result) return Response.json({ error: result.error }, { status: result.error === "conflict" ? 409 : result.error === "forbidden" ? 403 : 400 });
    return Response.json(result);
  } catch { return Response.json({ error: "Invalid workspace." }, { status: 400 }); }
}
