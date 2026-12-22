import { addStaff, getStaff, listStaff, sameOrigin, tokenFrom } from "../../../lib/workspace-db";
import type { StaffRole } from "../../../lib/workspace";

export const runtime = "nodejs";
export async function GET(request: Request) {
  if ((await getStaff(tokenFrom(request)))?.role !== "Admin") return Response.json({ error: "Access denied." }, { status: 403 });
  return Response.json({ staff: await listStaff() });
}
export async function POST(request: Request) {
  const actor = await getStaff(tokenFrom(request));
  if (actor?.role !== "Admin" || !sameOrigin(request)) return Response.json({ error: "Access denied." }, { status: 403 });
  try {
    const body = await request.json();
    const staff = await addStaff(String(body.name ?? ""), String(body.email ?? "").trim(), String(body.password ?? ""), body.role as StaffRole, actor);
    return Response.json({ staff });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not create account." }, { status: 400 });
  }
}
