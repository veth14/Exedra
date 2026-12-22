import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer } from "node:net";
import assert from "node:assert/strict";

const directory = await mkdtemp(path.join(tmpdir(), "exedra-verify-"));
const port = await new Promise((resolve, reject) => {
  const server = createServer();
  server.on("error", reject);
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    server.close(() => resolve(address.port));
  });
});
const base = "http://127.0.0.1:" + port;
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)], {
  env: { ...process.env, EXEDRA_DATA_DIR: directory }, stdio: "pipe", windowsHide: true,
});
let output = "";
child.stdout.on("data", b => { output += b; });
child.stderr.on("data", b => { output += b; });
async function request(route, method = "GET", body, cookie) {
  return fetch(base + route, { method, headers: { Origin: base, ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}) });
}
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try { if ((await request("/api/session")).ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  assert(ready, "Server did not start: " + output);
  assert.equal((await request("/api/workspace")).status, 401);
  assert.equal((await request("/api/employee")).status, 401);
  assert.equal((await request("/api/health")).status, 401);
  const setup = await request("/api/session", "POST", { action: "setup", name: "Pilot Admin", email: "admin@example.test", password: "test-password-1234" });
  assert.equal(setup.status, 200);
  const admin = setup.headers.get("set-cookie").split(";")[0];
  assert.equal((await request("/api/session", "POST", { action: "setup", name: "Other", email: "other@example.test", password: "test-password-1234" })).status, 400);
  assert.equal((await request("/api/staff", "POST", { name: "Pilot Learner", email: "learner@example.test", password: "test-password-1234", role: "Employee" }, admin)).status, 200);
  assert.equal((await request("/api/staff", "POST", { name: "Pilot HR", email: "hr@example.test", password: "test-password-1234", role: "HR" }, admin)).status, 200);
  assert.equal((await request("/api/staff", "POST", { name: "Pilot IT", email: "it@example.test", password: "test-password-1234", role: "IT" }, admin)).status, 200);
  const itLogin = await request("/api/session", "POST", { action: "login", email: "it@example.test", password: "test-password-1234" });
  assert.equal(itLogin.status, 200);
  const itCookie = itLogin.headers.get("set-cookie").split(";")[0];
  const health = await request("/api/health", "GET", undefined, itCookie);
  assert.equal(health.status, 200, "IT account could not read the system health checks");
  const healthData = await health.json();
  assert.equal(healthData.checks.find(check => check.id === "workspace-db").status, "Healthy");
  assert.equal(JSON.stringify(healthData).includes("Maria Santos"), false, "Health checks exposed employee records");
  assert.equal((await request("/api/workspace", "GET", undefined, itCookie)).status, 403, "IT account received staff workspace data");
  const itRecords = await (await request("/api/it", "GET", undefined, itCookie)).json();
  assert(itRecords.staff.some(account => account.email === "learner@example.test"), "IT account could not see the account inventory");
  assert.equal((await request("/api/it", "POST", { action: "create-account", name: "Pilot Support", email: "support@example.test", password: "support-password-1234", role: "L&D" }, itCookie)).status, 200,
    "IT account could not create a staff account");
  const itAccount = itRecords.staff.find(account => account.email === "it@example.test");
  assert.equal((await request("/api/it", "POST", { action: "reset-password", staffId: itAccount.id, password: "it-new-password-1234" }, itCookie)).status, 200,
    "IT user could not change their own password");
  assert.equal((await request("/api/it", "GET", undefined, itCookie)).status, 200, "Changing own password signed out the active IT session");
  const accountRecords = await (await request("/api/it", "GET", undefined, itCookie)).json();
  const supportAccount = accountRecords.staff.find(account => account.email === "support@example.test");
  const supportLogin = await request("/api/session", "POST", { action: "login", email: "support@example.test", password: "support-password-1234" });
  const supportCookie = supportLogin.headers.get("set-cookie").split(";")[0];
  assert.equal((await request("/api/it", "POST", { action: "reset-password", staffId: supportAccount.id, password: "new-test-password-1234" }, itCookie)).status, 200);
  const revokedSession = await (await request("/api/session", "GET", undefined, supportCookie)).json();
  assert.equal(revokedSession.staff, null, "Active session remained valid after a password reset");
  assert.equal((await request("/api/session", "POST", { action: "login", email: "support@example.test", password: "support-password-1234" })).status, 401,
    "Old password remained valid after reset");
  assert.equal((await request("/api/session", "POST", { action: "login", email: "support@example.test", password: "new-test-password-1234" })).status, 200,
    "New password did not work after reset");
  const refreshedItRecords = await (await request("/api/it", "GET", undefined, itCookie)).json();
  assert(refreshedItRecords.audit.some(entry => entry.action.includes("Reset password for staff account")), "Password reset was not recorded in the audit log");
  assert(refreshedItRecords.audit.some(entry => entry.action.includes("Created staff account")), "Account creation was not recorded in the audit log");
  const login = await request("/api/session", "POST", { action: "login", email: "hr@example.test", password: "test-password-1234" });
  assert.equal(login.status, 200);
  const hr = login.headers.get("set-cookie").split(";")[0];
  assert.equal((await request("/api/health", "GET", undefined, hr)).status, 403, "Non-IT staff received IT health details");
  const workspace = await (await request("/api/workspace", "GET", undefined, admin)).json();
  workspace.data.assessments[0].office = "Pilot office";
  assert.equal((await request("/api/workspace", "PUT", workspace, hr)).status, 200);
  assert.equal((await request("/api/workspace", "PUT", workspace, admin)).status, 409);

  let state = await (await request("/api/workspace", "GET", undefined, admin)).json();
  async function save(expected = 200) {
    const response = await request("/api/workspace", "PUT", state, admin);
    assert.equal(response.status, expected);
    if (response.ok) state.version = (await response.json()).version;
  }
  state.data.assessments[0].office = "Pilot office";
  const plan = state.data.annualPlans[0];
  const roles = ["Prepared by · L&D Interventions Unit", "Certified correct · HR Management Section",
    "Noted by · GAD-TWG", "Noted by · Administrative Division", "Allotment confirmed · Budget Section and Financial Division",
    "Approved by · Regional Director / Assistant Secretary"];
  plan.ready = true;
  plan.signatures = Object.fromEntries(roles.map(role => [role, { name: "Pilot signatory", date: "2027-01-01" }]));
  await save();

  state.data.speakers.push({ id: 900, name: "Pilot Speaker", organization: "LTO", expertise: "Records", contact: "speaker@example.test" });
  const profile = { id: 901, reference: "PP-PILOT", planId: plan.id, interventionId: plan.interventions[0].id,
    proposalId: 1, title: "Records Management Workshop", date: "2027-01-15", venue: "LTO Bulwagan",
    mode: "Face-to-face", host: "LTO", rationale: "Records training", objectives: "Improve records practice",
    participants: 28, speakerIds: [900], budget: [{ category: "Training costs", amount: 1000 }], status: "Approved",
    signedCopy: { name: "signed.pdf", type: "application/pdf", content: Buffer.from("%PDF-1.4 pilot").toString("base64") } };
  state.data.profiles.push(profile);
  await save();

  const training = { id: 902, profileId: profile.id, title: profile.title, date: profile.date, venue: profile.venue,
    time: "9:00 AM – 12:00 PM", status: "Approved", participants: 28 };
  state.data.trainings.push(training);
  await save(400);
  state.data.trainings.pop();

  plan.funding = [{ id: 1, interventionId: profile.interventionId, reference: profile.reference, amount: 1000, date: "2027-01-02", status: "Allocated" }];
  await save();
  state.data.trainings.push(training);
  await save();

  const task = { id: "pilot-task", phase: "Preparation", title: "Confirm venue", done: true, owner: "Pilot Admin", due: "2027-01-10" };
  state.data.assessments[0].email = "learner@example.test";
  state.data.seminars.push({ trainingId: training.id, tasks: [task], participants: [
    { id: 1, name: "Pilot Learner", email: "learner@example.test", office: "LTO", position: "Officer", attended: true, pre: "2", post: "4", evaluation: "Good", certificate: true },
    { id: 2, name: "Other Learner", email: "other-learner@example.test", office: "LTO", position: "Officer", attended: true, pre: "1", post: "2", evaluation: "Good", certificate: true },
  ], report: "Pilot report" });
  state.data.seminars.push({ trainingId: 3, tasks: [], participants: [
    { id: 3, name: "Pilot Learner", email: "learner@example.test", office: "LTO", position: "Officer", attended: false, pre: "", post: "", evaluation: "", certificate: false },
  ], report: "" });
  state.data.assessments[0].reassessments = [{ id: 990, trainingId: training.id, competency: "Records Management", date: "2027-01-20", rating: "3", reviewer: "Pilot Admin", remarks: "Applied the filing checklist at work." }];
  state.data.applications.push({ id: 903, trainingId: training.id, learner: "Pilot Learner", objective: "Apply records standards", activities: "Update filing workflow",
    indicators: "Fewer missing records", resources: "Supervisor support", followUp: "2027-04-15", status: "Agreed", outcome: "" });
  state.data.rooms[0].readiness = ["Seating and room layout", "Projector and screen", "Audio and microphones", "Power outlets", "Internet access", "Accessibility and safety"]
    .map((label, index) => ({ id: String(index), label, ready: true }));
  state.data.rooms[0].checked = true;
  state.data.rooms[0].checkedAt = "2027-01-10T09:00:00.000Z";
  state.data.rooms[0].checkedBy = "Pilot Admin";
  await save();
  state.data.assessments[0].reassessments[0].trainingId = 3;
  await save(400);
  state.data.assessments[0].reassessments[0].trainingId = training.id;
  await save();

  const employeeLogin = await request("/api/session", "POST", { action: "login", email: "learner@example.test", password: "test-password-1234" });
  assert.equal(employeeLogin.status, 200);
  const employeeCookie = employeeLogin.headers.get("set-cookie").split(";")[0];
  assert.equal((await request("/api/workspace", "GET", undefined, employeeCookie)).status, 403);
  assert.equal((await request("/api/workspace", "PUT", state, employeeCookie)).status, 403);
  const employeeResponse = await request("/api/employee", "GET", undefined, employeeCookie);
  assert.equal(employeeResponse.status, 200);
  const employeeData = await employeeResponse.json();
  assert.equal(employeeData.sessions.length, 2, "Employee should receive each session linked to their own email");
  assert.equal(employeeData.sessions.find(session => session.id === training.id).certificate, true);
  assert.equal(employeeData.profile.name, "Maria Santos");
  assert.equal(employeeData.competencies.length, state.data.assessments[0].competencies.length);
  assert.deepEqual(employeeData.reviews, [{ name: "Records Management", rating: "3", date: "2027-01-20", training: training.title }]);
  assert.equal(JSON.stringify(employeeData).includes("Other Learner"), false, "Employee response exposed another participant");
  const rsvp = await request("/api/employee", "POST", { trainingId: 3, response: "Going" }, employeeCookie);
  assert.equal(rsvp.status, 200);
  const updatedEmployee = await (await request("/api/employee", "GET", undefined, employeeCookie)).json();
  assert.equal(updatedEmployee.sessions.find(session => session.id === 3).rsvp, "Going", "Employee RSVP was not saved");
  state = await (await request("/api/workspace", "GET", undefined, admin)).json();
  assert.equal((await request("/api/staff", "GET", undefined, employeeCookie)).status, 403);

  state.data.trainings.push({ ...training, id: 904, title: "Duplicate project profile booking" });
  await save(400);
  assert.equal((await request("/api/session", "POST", { action: "logout" }, hr)).status, 200);
  assert.equal((await request("/api/workspace", "GET", undefined, hr)).status, 401);
  console.log("Workspace checks passed for sign-in, role permissions, personal employee data isolation, approval and funding gates, session scheduling, seminar attendance, supervisor reassessment, employee review history, learner plans, and room checks.");
} finally {
  child.kill();
  await new Promise(resolve => { if (child.exitCode !== null) resolve(); else child.once("exit", resolve); });
  await rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

