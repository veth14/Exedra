import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createServer } from "node:net";
import assert from "node:assert/strict";

const directory = await mkdtemp(path.join(tmpdir(), "exedra-ui-"));
async function port() {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => { const address = server.address(); server.close(() => resolve(address.port)); });
  });
}
const appPort = await port(), debugPort = await port();
const base = "http://127.0.0.1:" + appPort;
const edgePath = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const browserPath = existsSync(edgePath) ? edgePath : "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(appPort)],
  { env: { ...process.env, EXEDRA_DATA_DIR: path.join(directory, "db") }, stdio: "pipe", windowsHide: true });
let browser, socket, browserLog = "";
async function waitFor(url) {
  for (let i = 0; i < 80; i++) {
    try { const response = await fetch(url); if (response.ok) return response; } catch {}
    await new Promise(resolve => setTimeout(resolve, 250));
  }
  throw new Error("Timeout waiting for " + url + " " + browserLog);
}
try {
  await waitFor(base + "/api/session");
  browser = spawn(browserPath, ["--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--remote-debugging-port=" + debugPort, "--user-data-dir=" + path.join(directory, "browser"), "about:blank"],
    { windowsHide: true, stdio: "pipe" });
  browser.stderr.on("data", chunk => { browserLog += chunk; });
  browser.on("error", error => { browserLog += error.message; });
  await waitFor("http://127.0.0.1:" + debugPort + "/json/version");
  const targets = await (await fetch("http://127.0.0.1:" + debugPort + "/json/list")).json();
  socket = new WebSocket(targets.find(target => target.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  let next = 0;
  const pending = new Map();
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id); pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
    }
  };
  function send(method, params = {}) {
    return new Promise((resolve, reject) => { const id = ++next; pending.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })); });
  }
  async function evaluate(expression) {
    const result = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
    return result.result.value;
  }
  async function waitText(text) {
    for (let i = 0; i < 100; i++) {
      if (await evaluate("Boolean(document.body?.innerText.includes(" + JSON.stringify(text) + "))")) return;
      await new Promise(resolve => setTimeout(resolve, 120));
    }
    throw new Error("Missing page text " + text + ". Current screen: " + (await evaluate("document.body?.innerText.slice(0,900)")));
  }
  async function capture(name) {
    await writeFile(path.join(tmpdir(), "exedra-" + name + "-verified.png"),
      Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"));
  }
  async function fill(selector, value) {
    await evaluate("(()=>{const e=document.querySelector(" + JSON.stringify(selector) + ");if(!e)throw new Error('Missing field '+" + JSON.stringify(selector) + ");const setter=Object.getOwnPropertyDescriptor(e.constructor.prototype,'value').set;setter.call(e," + JSON.stringify(value) + ");e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()");
  }
  async function submitDialog() {
    await evaluate("document.querySelector('.dialog-form').requestSubmit()");
  }
  async function page(name) {
    const direct = await evaluate("[...document.querySelectorAll('nav button')].find(b => b.innerText.trim()===" + JSON.stringify(name) + ")!=null");
    if (direct) await evaluate("[...document.querySelectorAll('nav button')].find(b => b.innerText.trim()===" + JSON.stringify(name) + ").click()");
    else {
      await evaluate("[...document.querySelectorAll('nav button')].find(b => b.innerText.trim().includes('More')).click()");
      await new Promise(resolve => setTimeout(resolve, 150));
      await evaluate("[...document.querySelectorAll('[role=menuitem]')].find(b => b.innerText.trim()===" + JSON.stringify(name) + ").click()");
    }
    await waitText(name === "Learning application plans" ? "FOLLOW-UP QUEUE" : name === "Activity report" ? "Training activity" : name);
  }
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: base });
  await waitText("Set up Exedra");
  const authDesktop = await evaluate("({scroll:document.documentElement.scrollWidth,viewport:innerWidth,card:document.querySelector('.auth-shell')?.getBoundingClientRect().width})");
  assert(authDesktop.scroll <= authDesktop.viewport, "Sign-in screen overflows on desktop"); await capture("auth-setup");
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  await new Promise(resolve => setTimeout(resolve, 150));
  const authPhone = await evaluate("({scroll:document.documentElement.scrollWidth,viewport:innerWidth})");
  assert(authPhone.scroll <= authPhone.viewport, "Sign-in screen overflows on mobile"); await capture("auth-setup-mobile");
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate("document.querySelector('[name=name]').value='Pilot Admin'; document.querySelector('[name=email]').value='admin@example.test'; document.querySelector('[name=password]').value='test-password-1234'; document.querySelector('form').requestSubmit()");
  await waitText("Today’s work");
  const itAccount = await evaluate("(async()=>{const created=await fetch('/api/staff',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Pilot IT',email:'it@example.test',password:'test-password-1234',role:'IT'})});if(!created.ok)return created.status;await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})});const login=await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'login',email:'it@example.test',password:'test-password-1234'})});return login.status})()");
    assert.equal(itAccount, 200, "Could not sign in as the IT role"); await evaluate("location.reload()"); await waitText("Technology services");
  assert(await evaluate("document.body.innerText.includes('Workspace database')&&!document.body.innerText.includes('Maria Santos')"), "IT dashboard showed the wrong scope or employee records");
  await capture("it-health");
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  const itPhone = await evaluate("({scroll:document.documentElement.scrollWidth,viewport:innerWidth})");
  assert(itPhone.scroll <= itPhone.viewport, "IT health page overflows on mobile"); await capture("it-health-mobile");
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await evaluate("document.querySelectorAll('.it-nav button')[1].click()"); await waitText("it@example.test");
  assert(await evaluate("document.body.innerText.includes('Pilot Admin')&&document.body.innerText.includes('it@example.test')"), "IT account inventory did not show current database accounts");
  await evaluate("document.querySelectorAll('.it-nav button')[2].click()"); await waitText("Audit log");
  assert(await evaluate("document.body.innerText.includes('Signed in')"), "IT audit log did not show recorded sign-ins");
  await evaluate("(async()=>{await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'logout'})});await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'login',email:'admin@example.test',password:'test-password-1234'})});location.reload()})()");
  await waitText("Today’s work");
  const employeeCreated = await evaluate("(async()=>{const r=await fetch('/api/staff',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'Pilot Learner',email:'learner@example.test',password:'test-password-1234',role:'Employee'})});return r.status})()");
  assert.equal(employeeCreated, 200, "Could not create an employee account for the UI check");
  await page("Calendar");
  await evaluate("document.querySelector('[class*=candidateToggle]').click()");
  await waitText("Create proposal");
  await evaluate("[...document.querySelectorAll('[class*=candidateList] button')].find(b=>b.innerText.trim()==='Create proposal').click()");
  await waitText("Employees with this recorded gap");
  assert(await evaluate("document.querySelector('[class*=nominationPicker] input[type=checkbox]')?.checked"), "TNA candidate was not selected for staff review");
  await fill('[name=provider]', "LTO Office"); await fill('[name=schedule]', "First quarter"); await fill('[name=duration]', "Half day");
  await submitDialog(); await waitText("1 TNA nominee");
  const nominated = await evaluate("(async()=>{for(let i=0;i<50;i++){const d=await(await fetch('/api/workspace')).json();const p=d.data.proposals.find(x=>x.sourceCompetency);if(p?.nomineeAssessmentIds?.length)return p.nomineeAssessmentIds[0];await new Promise(r=>setTimeout(r,100));}return -1})()");
  assert.equal(nominated, 1, "Calendar proposal did not retain the selected TNA nominee");
  const awaiting = await evaluate("(async()=>{const state=await(await fetch('/api/workspace')).json();state.data.annualPlans[0].ready=true;return(await fetch('/api/workspace',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(state)})).status})()");
  assert.equal(awaiting, 200, "Could not prepare a plan for the signature status screen");
  await evaluate("location.reload()"); await waitText("Today’s work"); await page("Project profiles"); await waitText("waiting for signatures"); await capture("profiles");
  const seeded = await evaluate("(async()=>{const state=await(await fetch('/api/workspace')).json();const plan=state.data.annualPlans[0];const roles=['Prepared by · L&D Interventions Unit','Certified correct · HR Management Section','Noted by · GAD-TWG','Noted by · Administrative Division','Allotment confirmed · Budget Section and Financial Division','Approved by · Regional Director / Assistant Secretary'];plan.ready=true;plan.signatures=Object.fromEntries(roles.map(role=>[role,{name:'Pilot signatory',date:'2027-01-01'}]));plan.interventions.push({...plan.interventions[0],id:8991,title:'Foundation training by other agencies',atip:32000,proposalIds:[2]});const profile={id:8901,reference:'PP-2027-UI',planId:plan.id,interventionId:plan.interventions[0].id,proposalId:1,title:'Records Management Workshop',date:'2027-01-16',venue:'LTO Bulwagan',mode:'Face-to-face',host:'Land Transportation Office',rationale:'Strengthen records handling across the office.',objectives:'Apply the approved records process.',participants:28,nomineeAssessmentIds:[1],speakerIds:[8902],budget:[{category:'Training costs',amount:28000}],status:'Approved',signedCopy:{name:'signed-profile.pdf',type:'application/pdf',content:'JVBERi0xLjQ='}};state.data.speakers.push({id:8902,name:'Pilot Speaker',organization:'LTO',expertise:'Records management',contact:'speaker@example.test'});state.data.profiles.push(profile);plan.funding=[{id:8903,interventionId:profile.interventionId,reference:profile.reference,amount:28000,date:'2027-01-02',status:'Allocated'}];state.data.assessments[0].email='learner@example.test';state.data.trainings.find(t=>t.id===3).nomineeAssessmentIds=[1];state.data.seminars.push({trainingId:1,tasks:[],participants:[{id:8904,name:'Maria Santos',email:'learner@example.test',office:'Records Division',position:'Administrative Officer',attended:true,pre:'2',post:'4',evaluation:'Completed',certificate:true}],report:''});return (await fetch('/api/workspace',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(state)})).status})()");
  assert.equal(seeded, 200, "Could not seed a signed, funded profile for the UI check");
  await evaluate("location.reload()"); await waitText("Today’s work"); await page("Training needs"); await waitText("Post-training reviews");
  assert(await evaluate("[...document.querySelectorAll('button')].some(button=>button.innerText.includes('Record review'))"), "Attended employee could not start a post-training competency review");
  await evaluate("[...document.querySelectorAll('button')].find(button=>button.innerText.includes('Record review')).click()");
  await waitText("Post-training competency review");
  await evaluate("document.querySelectorAll('.dialog-form [role=combobox]')[0].click()"); await new Promise(resolve => setTimeout(resolve, 80));
  await evaluate("[...document.querySelectorAll('[role=option]')].find(option=>option.innerText.includes('Records Management Workshop')).click()");
  await evaluate("document.querySelectorAll('.dialog-form [role=combobox]')[1].click()"); await new Promise(resolve => setTimeout(resolve, 80));
  await evaluate("[...document.querySelectorAll('[role=option]')].find(option=>option.innerText.trim()==='Records Management').click()");
  const ratingCombo = await evaluate("[...document.querySelectorAll('.dialog-form [role=combobox]')].at(-1).innerText");
  await evaluate("document.querySelectorAll('.dialog-form [role=combobox]')[document.querySelectorAll('.dialog-form [role=combobox]').length-1].click()"); await new Promise(resolve => setTimeout(resolve, 80));
  await evaluate("[...document.querySelectorAll('[role=option]')].find(option=>option.innerText.includes('3 · Advanced')).click()");
  await fill('[name=remarks]', "Applied the filing checklist at work."); await submitDialog(); await waitText("Applied the filing checklist at work.");
  assert(ratingCombo.length > 0, "Supervisor rating selector was not available");
  await capture("training-needs-reassessment");
  const linkedNomination = await evaluate("(async()=>{const state=await(await fetch('/api/workspace')).json();const nominee=state.data.proposals.find(p=>p.sourceCompetency);const intervention=state.data.annualPlans[0].interventions.find(i=>i.id===8991);if(!nominee||!intervention)return 400;nominee.status='Consolidated';intervention.proposalIds.push(nominee.id);return(await fetch('/api/workspace',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(state)})).status})()");
  assert.equal(linkedNomination, 200, "Could not carry the TNA nomination into an approved annual plan");
  await evaluate("location.reload()"); await waitText("Today’s work"); await page("Project profiles"); await waitText("Ready to prepare"); await capture("profiles-ready");
  assert(await evaluate("document.body.innerText.includes('will carry into attendance')"), "Project profile source did not show the carried TNA nomination");
  await evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText.trim().startsWith('Prepare profile')).click()");
  await waitText("Save draft"); await evaluate("document.querySelector('.dialog-footer button.secondary').click()");
  await page("Implementation plans");
  await evaluate("[...document.querySelectorAll('.ops-local-nav button')].find(b=>b.innerText.trim()==='Training work').click()");
  await waitText("Approved sessions");
  assert(await evaluate("document.querySelector('.ops-page-title h2')?.innerText==='Training work'"), "Training work link did not open the session work overview");
  assert(await evaluate("document.body.innerText.includes('28 planned')"), "Training work overview did not show the planned participant count");
  await capture("training-work");
  await evaluate("document.querySelectorAll('.training-work-card button.primary')[1].click()");
  await waitText("Session checklist");
  await evaluate("(()=>{const input=document.querySelector('.session-file-input');const transfer=new DataTransfer();transfer.items.add(new File(['verified session material'],'pilot-slides.pdf',{type:'application/pdf'}));input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}))})()");
  await waitText("pilot-slides.pdf");
  assert(await evaluate("document.body.innerText.includes('Presentation material')"), "Session materials did not retain the file category");
  assert(await evaluate("document.querySelector('.ops-page-title h2')?.innerText==='Implementation plans'&&document.querySelector('.ops-session-picker [role=combobox]')?.innerText.includes('Digital Records Orientation')"), "Session work action did not open the right training checklist");
  await capture("implementation");
  await evaluate("document.querySelector('.ops-session-picker [role=combobox]').click()");
  await new Promise(resolve => setTimeout(resolve, 120));
  const selectedTraining = await evaluate("(()=>{const option=[...document.querySelectorAll('[role=option]')].find(o=>o.getAttribute('aria-selected')==='false');if(!option)throw new Error('UI check needs more than one approved training');const label=option.innerText;option.click();return label})()");
  await waitText(selectedTraining.split(" · ")[0]);
  await page("Learning application plans"); await capture("applications");
  assert(await evaluate("document.querySelector('.ops-session-picker [role=combobox]')?.innerText.includes(" + JSON.stringify(selectedTraining) + ")"), "Selected training did not carry into Learning application plans");
  await evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Add learner plan').click()");
  await fill('[name=learner]', "Pilot Learner");
  await fill('[name=objective]', "Apply the training at work");
  await fill('[name=activities]', "Update the team procedure");
  await fill('[name=indicators]', "Updated procedure is in use");
  await submitDialog(); await waitText("Pilot Learner");
  await capture("applications-ready");
  await page("Speakers"); await capture("speakers");
  await evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Add speaker').click()");
  await fill('[name=name]', "Second Pilot Speaker"); await fill('[name=organization]', "LTO"); await fill('[name=expertise]', "Public service");
  await submitDialog(); await waitText("Second Pilot Speaker");
  await page("Attendance");
  await evaluate("document.querySelector('.ops-session-picker [role=combobox]').click()");
  await new Promise(resolve => setTimeout(resolve, 100));
  await evaluate("[...document.querySelectorAll('[role=option]')].find(o=>o.innerText.includes('Digital Records Orientation')).click()");
  await waitText("Digital Records Orientation"); await capture("attendance");
  assert(await evaluate("document.body.innerText.includes('Maria Santos')&&document.body.innerText.includes('TNA nominees are listed below')"), "Training attendance did not carry the employee selected from the TNA");
  await evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Add participant').click()");
  await fill('[name=name]', "Pilot Learner"); await fill('[name=office]', "Central Office"); await fill('[name=position]', "Officer");
  await evaluate("(()=>{const e=document.querySelector('[name=attended]');e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}))})()");
  await submitDialog(); await waitText("Pilot Learner");
  await page("Assessments"); await capture("assessments");
  await page("Certificates & reports"); await capture("certificates");
  await page("Room controls"); await capture("rooms");
  await evaluate("[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Check room readiness').click()");
  await evaluate("document.querySelectorAll('.dialog-form input[type=checkbox]').forEach(e=>{e.checked=true;e.dispatchEvent(new Event('change',{bubbles:true}))})");
  await submitDialog(); await waitText("Ready");
  await page("Activity report"); await waitText("Training activity");
  const activityDesktop = await evaluate("({scroll:document.documentElement.scrollWidth,viewport:innerWidth})");
  assert(activityDesktop.scroll <= activityDesktop.viewport, "Activity report overflows on desktop");
  await capture("activity-report");
  const layout = await evaluate("({scroll:document.documentElement.scrollWidth, viewport:innerWidth, menuOpen:document.querySelector('[role=menu][popover]:popover-open')!==null})");
  assert(layout.scroll <= layout.viewport, "Wide page overflows at desktop size");
  await send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: false });
  await new Promise(resolve => setTimeout(resolve, 250));
  await page("Project profiles");
  const phone = await evaluate("({scroll:document.documentElement.scrollWidth, viewport:innerWidth, header:(()=>{const h=document.querySelector('.header-inner').getBoundingClientRect(),a=document.querySelector('.header-actions').getBoundingClientRect(),c=document.querySelector('.account').getBoundingClientRect(),b=document.querySelector('.header-actions .secondary').getBoundingClientRect();return {y:h.y,height:h.height,actions:{x:a.x,y:a.y,width:a.width,height:a.height,display:getComputedStyle(document.querySelector('.header-actions')).display,direction:getComputedStyle(document.querySelector('.header-actions')).flexDirection,wrap:getComputedStyle(document.querySelector('.header-actions')).flexWrap},account:{x:c.x,y:c.y,width:c.width,height:c.height},button:{x:b.x,y:b.y,width:b.width,height:b.height}}})()})");
  assert(phone.scroll <= phone.viewport, "Project profiles page overflows on mobile");
  assert(phone.header.account.y >= phone.header.y && phone.header.button.y >= phone.header.y &&
    phone.header.account.y + phone.header.account.height <= phone.header.y + phone.header.height &&
    phone.header.button.y + phone.header.button.height <= phone.header.y + phone.header.height,
    "Mobile account controls are clipped by the header");
  await capture("profiles-mobile");
  await page("Room controls");
  const roomPhone = await evaluate("({scroll:document.documentElement.scrollWidth, viewport:innerWidth})");
  assert(roomPhone.scroll <= roomPhone.viewport, "Room controls page overflows on mobile");
  await capture("rooms-mobile");
  await page("Implementation plans");
  const implementationPhone = await evaluate("({scroll:document.documentElement.scrollWidth, viewport:innerWidth})");
  assert(implementationPhone.scroll <= implementationPhone.viewport, "Implementation plans page overflows on mobile");
  await page("Activity report");
  const activityPhone = await evaluate("({scroll:document.documentElement.scrollWidth,viewport:innerWidth})");
  assert(activityPhone.scroll <= activityPhone.viewport, "Activity report overflows on mobile");
  await capture("activity-report-mobile");
  await capture("implementation-mobile");
  const employeeLogin = await evaluate("(async()=>{const r=await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'login',email:'learner@example.test',password:'test-password-1234'})});return r.status})()");
  assert.equal(employeeLogin, 200, "Employee could not sign in");
  await evaluate("location.reload()"); await waitText("My learning"); await waitText("Records Management Workshop");
  await waitText("Digital Records Orientation");
  await evaluate("[...document.querySelectorAll('.employee-rsvp-actions button')].find(b=>b.innerText==='I can attend').click()");
  await waitText("You’re going");
  const rsvpSaved = await evaluate("(async()=>{const d=await(await fetch('/api/employee')).json();return d.sessions.find(x=>x.id===3)?.rsvp})()");
  assert.equal(rsvpSaved, "Going", "Employee RSVP did not persist");
  await capture("employee-mobile");
  const employeePhone = await evaluate("({scroll:document.documentElement.scrollWidth, viewport:innerWidth, personalRecord:document.body.innerText.includes('Maria Santos'), certificate:document.body.innerText.includes('Open certificate')})");
  assert(employeePhone.scroll <= employeePhone.viewport, "Employee learning page overflows on mobile");
  assert(employeePhone.personalRecord && employeePhone.certificate, "Employee learning page did not show the linked personal record");
  console.log("Screen checks passed for project and session workflows, activity report and employee learning at desktop and mobile sizes. " +
    JSON.stringify({ desktop: layout, activityDesktop, mobile: phone, roomMobile: roomPhone, implementationMobile: implementationPhone, activityMobile: activityPhone, employeeMobile: employeePhone }));
} catch (error) {
  console.error(error);
  throw error;
} finally {
  socket?.close();
  const browserName = path.basename(directory);
  const stopBrowser = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
    "$p=Get-CimInstance Win32_Process | Where-Object {$_.Name -eq 'msedge.exe' -and $_.CommandLine -match '--remote-debugging-port=" + debugPort + "' -and $_.CommandLine -match '" + browserName + "'}; foreach($x in $p){taskkill.exe /PID $x.ProcessId /T /F | Out-Null}",
  ], { stdio: "ignore", windowsHide: true });
  await new Promise(resolve => stopBrowser.once("close", resolve));
  browser?.kill(); server.kill();
  await new Promise(resolve => setTimeout(resolve, 400));
  await rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
}

