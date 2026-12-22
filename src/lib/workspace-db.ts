import "server-only";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { initialWorkspace, type Staff, type StaffRole, type WorkspaceData } from "./workspace";
import { validWorkflow } from "./workspace-validation";

const globalDb = globalThis as typeof globalThis & { exedraDb?: DatabaseSync };
function database() {
  if (globalDb.exedraDb) return globalDb.exedraDb;
  const directory = path.resolve(/* turbopackIgnore: true */ process.env.EXEDRA_DATA_DIR || ".exedra-data");
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(path.join(directory, "workspace.sqlite"));
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS staff (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, role TEXT NOT NULL, salt TEXT NOT NULL, password TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, staff_id INTEGER NOT NULL, expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY CHECK(id=1), version INTEGER NOT NULL, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS attempts (email TEXT PRIMARY KEY, count INTEGER NOT NULL, until INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS audit (id INTEGER PRIMARY KEY, staff_id INTEGER NOT NULL, action TEXT NOT NULL, date TEXT NOT NULL);`);
  db.prepare("INSERT OR IGNORE INTO workspace (id, version, data) VALUES (1, 0, ?)").run(JSON.stringify(initialWorkspace()));
  globalDb.exedraDb = db;
  return db;
}
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
function passwordHash(password: string, salt: string) { return scryptSync(password, salt, 64).toString("hex"); }
function audit(id: number, action: string) {
  database().prepare("INSERT INTO audit (staff_id, action, date) VALUES (?, ?, ?)").run(id, action, new Date().toISOString());
}
export function recordAudit(id: number, action: string) { audit(id, action); }
export function needsSetup() { return !database().prepare("SELECT id FROM staff LIMIT 1").get(); }
export function addStaff(name: string, email: string, password: string, role: StaffRole, actor?: Staff) {
  if (!name.trim() || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 ||
    password.length < 12 || password.length > 128 || !["Admin", "L&D", "HR", "Employee", "IT"].includes(role)) throw new Error("Enter a name, valid email and password of 12 to 128 characters.");
  const db = database();
  const salt = randomBytes(16).toString("hex");
  const hash = passwordHash(password, salt);
  db.exec("BEGIN IMMEDIATE");
  try {
    if ((!actor && !needsSetup()) || (actor && actor.role !== "Admin" && actor.role !== "IT")) throw new Error("Account creation is not allowed.");
    const result = db.prepare("INSERT INTO staff (name,email,role,salt,password) VALUES (?,?,?,?,?)").run(name.trim(), email.toLowerCase(), role, salt, hash);
    const staff: Staff = { id: Number(result.lastInsertRowid), name: name.trim(), email: email.toLowerCase(), role };
    audit(actor?.id ?? staff.id, "Created staff account " + staff.id);
    db.exec("COMMIT");
    return staff;
  } catch { db.exec("ROLLBACK"); throw new Error("Account could not be created. The email may already be in use."); }
}
export function listStaff(): Staff[] {
  return database().prepare("SELECT id,name,email,role FROM staff ORDER BY name").all() as unknown as Staff[];
}
export type AuditEntry = { id: number; staffId: number; name: string; email: string; action: string; date: string };
export function listAudit(limit = 100, before?: number): AuditEntry[] {
  const bounded = Math.max(1, Math.min(200, limit));
  const query = "SELECT a.id,a.staff_id AS staffId,s.name,s.email,a.action,a.date FROM audit a LEFT JOIN staff s ON s.id=a.staff_id " +
    (Number.isSafeInteger(before) && (before ?? 0) > 0 ? "WHERE a.id<? " : "") + "ORDER BY a.id DESC LIMIT ?";
  return (Number.isSafeInteger(before) && (before ?? 0) > 0 ? database().prepare(query).all(before as number, bounded) : database().prepare(query).all(bounded)) as unknown as AuditEntry[];
}
export function resetStaffPassword(actor: Staff, targetId: number, password: string, sessionToken?: string) {
  if (actor.role !== "Admin" && actor.role !== "IT") throw new Error("Account management is not allowed.");
  if (targetId === actor.id && !sessionToken) throw new Error("Sign in again before changing this password.");
  if (!Number.isSafeInteger(targetId) || targetId <= 0 || password.length < 12 || password.length > 128) throw new Error("Use a password between 12 and 128 characters.");
  const db = database();
  const staff = db.prepare("SELECT id,name FROM staff WHERE id=?").get(targetId) as { id: number; name: string } | undefined;
  if (!staff) throw new Error("Account not found.");
  const salt = randomBytes(16).toString("hex");
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("UPDATE staff SET salt=?,password=? WHERE id=?").run(salt, passwordHash(password, salt), targetId);
    if (targetId === actor.id && sessionToken) db.prepare("DELETE FROM sessions WHERE staff_id=? AND token<>?").run(targetId, hashToken(sessionToken));
    else db.prepare("DELETE FROM sessions WHERE staff_id=?").run(targetId);
    audit(actor.id, "Reset password for staff account " + targetId + " (" + staff.name + ")");
    db.exec("COMMIT");
  } catch { db.exec("ROLLBACK"); throw new Error("Password reset could not be completed."); }
}
export function login(email: string, password: string): Staff | null {
  const db = database();
  const key = email.toLowerCase().slice(0, 254);
  const now = Date.now();
  const attempt = db.prepare("SELECT count,until FROM attempts WHERE email=?").get(key) as { count: number; until: number } | undefined;
  if (attempt && attempt.until > now && attempt.count >= 8) return null;
  const row = db.prepare("SELECT * FROM staff WHERE email=?").get(key) as (Staff & { salt: string; password: string }) | undefined;
  const candidate = Buffer.from(passwordHash(password.slice(0, 128), row?.salt ?? "00000000000000000000000000000000"), "hex");
  if (!row || password.length > 128 || !timingSafeEqual(candidate, Buffer.from(row.password, "hex"))) {
    db.prepare("INSERT INTO attempts (email,count,until) VALUES (?,1,?) ON CONFLICT(email) DO UPDATE SET count=CASE WHEN until < ? THEN 1 ELSE count+1 END, until=CASE WHEN until < ? THEN excluded.until ELSE until END")
      .run(key, now + 900000, now, now);
    return null;
  }
  db.prepare("DELETE FROM attempts WHERE email=?").run(key);
  const staff = { id: row.id, name: row.name, email: row.email, role: row.role };
  audit(staff.id, "Signed in");
  return staff;
}
export function startSession(staff: Staff) {
  const token = randomBytes(32).toString("hex");
  database().prepare("INSERT INTO sessions (token,staff_id,expires) VALUES (?,?,?)").run(hashToken(token), staff.id, Date.now() + 86400000);
  return token;
}
export function getStaff(token?: string): Staff | null {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return (database().prepare("SELECT s.id,s.name,s.email,s.role FROM staff s JOIN sessions x ON x.staff_id=s.id WHERE x.token=? AND x.expires>?")
    .get(hashToken(token), Date.now()) as unknown as Staff | undefined) ?? null;
}
export function endSession(token?: string) {
  if (token) database().prepare("DELETE FROM sessions WHERE token=?").run(hashToken(token));
}
export function readWorkspace() {
  const row = database().prepare("SELECT version,data FROM workspace WHERE id=1").get() as { version: number; data: string };
  return { version: row.version, data: JSON.parse(row.data) as WorkspaceData };
}
const allowed: Record<StaffRole, (keyof WorkspaceData)[]> = {
  Admin: ["trainings","assessments","annualPlans","proposals","activities","documents","profiles","seminars","applications","speakers","rooms"],
  "L&D": ["trainings","annualPlans","proposals","activities","documents","profiles","seminars","speakers","rooms"],
  HR: ["assessments","applications","seminars","documents"],
  Employee: [],
  IT: [],
};
export function saveWorkspace(staff: Staff, version: number, data: WorkspaceData) {
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const current = readWorkspace();
    if (version !== current.version) { db.exec("ROLLBACK"); return { error: "conflict" }; }
    if (!data || Object.keys(current.data).some(k => !Array.isArray(data[k as keyof WorkspaceData]))) {
      db.exec("ROLLBACK"); return { error: "invalid" };
    }
    const changed = (Object.keys(current.data) as (keyof WorkspaceData)[])
      .filter(key => JSON.stringify(current.data[key]) !== JSON.stringify(data[key]));
    if (changed.some(key => !allowed[staff.role].includes(key))) { db.exec("ROLLBACK"); return { error: "forbidden" }; }
    if (changed.includes("documents") && staff.role !== "Admin") {
      const permitted = staff.role === "HR" ? ["Training Needs Assessment"] : ["Indicative L&D Calendar", "Annual Training Interventions Plan"];
      const unchanged = current.data.documents.every(old => data.documents.some(doc => doc.id === old.id && JSON.stringify(doc) === JSON.stringify(old)));
      const additions = data.documents.filter(doc => !current.data.documents.some(old => old.id === doc.id));
      if (!unchanged || additions.some(doc => !permitted.includes(doc.name))) { db.exec("ROLLBACK"); return { error: "forbidden" }; }
    }
    if (!validWorkflow(current.data, data)) { db.exec("ROLLBACK"); return { error: "invalid" }; }
    const next = current.version + 1;
    const clean = Object.fromEntries((Object.keys(current.data) as (keyof WorkspaceData)[]).map(key => [key, data[key]]));
    db.prepare("UPDATE workspace SET version=?,data=? WHERE id=1").run(next, JSON.stringify(clean));
    audit(staff.id, "Updated " + changed.join(", "));
    db.exec("COMMIT");
    return { version: next };
  } catch { db.exec("ROLLBACK"); return { error: "invalid" }; }
}
export function saveEmployeeRsvp(staff: Staff, trainingId: number, response: "Going" | "Unable") {
  if (staff.role !== "Employee") return { error: "forbidden" } as const;
  const db = database();
  db.exec("BEGIN IMMEDIATE");
  try {
    const current = readWorkspace();
    const training = current.data.trainings.find(item => item.id === trainingId);
    const record = current.data.seminars.find(item => item.trainingId === trainingId);
    if (!training || !record) { db.exec("ROLLBACK"); return { error: "not-found" } as const; }
    const matches = record.participants.filter(person => person.email?.trim().toLowerCase() === staff.email.toLowerCase());
    if (!matches.length) { db.exec("ROLLBACK"); return { error: "not-found" } as const; }
    record.participants = record.participants.map(person => person.email?.trim().toLowerCase() === staff.email.toLowerCase()
      ? { ...person, rsvp: response } : person);
    const next = current.version + 1;
    db.prepare("UPDATE workspace SET version=?,data=? WHERE id=1").run(next, JSON.stringify(current.data));
    audit(staff.id, "Responded to training invitation " + trainingId + ": " + response);
    db.exec("COMMIT");
    return { version: next } as const;
  } catch { db.exec("ROLLBACK"); return { error: "invalid" } as const; }
}
export function tokenFrom(request: Request) {
  return request.headers.get("cookie")?.split(";").map(v => v.trim()).find(v => v.startsWith("exedra_session="))?.slice(15);
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try { return new URL(origin).host === request.headers.get("host"); } catch { return false; }
}
export function sessionCookie(token: string, request: Request, clear = false) {
  const secure = new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  return "exedra_session=" + token + "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + (clear ? "0" : "86400") + (secure ? "; Secure" : "");
}
