# Exedra capstone requirements audit

This audit compares the current web prototype with `Exedra_Use_Case_Web_Mobile.drawio` and `Exedra_System_Flowchart_Web_Mobile.drawio`. The use-case IDs below keep the source wording recognizable while describing what the current code actually does. A working web page is not counted as a completed native mobile app, email integration, hardware integration, or approved LTO procedure.

## Status meanings

- **Implemented** — the prototype performs the named staff or employee action in the web app.
- **Partial / manual** — some related record or step exists, but the source use case needs a real integration, an explicit staff decision, source-file automation, or a mobile/device behavior that is not present.
- **Not implemented** — no corresponding workflow is present.
- **Pending in source** — the use-case diagram itself labels the requirement as pending or open for extension.

## Web use cases

| ID | Source use case | Status | Current evidence and limit |
| --- | --- | --- | --- |
| WEB-01 | Log in (restricted) | Implemented | Account sign-in, role-based navigation, employee-only personal endpoint, and staff-only aggregate workspace. See `workspace-gate.tsx`, `/api/session`, `/api/workspace`, `/api/employee`. |
| WEB-02 | Encrypt data | Partial / manual | Passwords are salted and hashed and session cookies use secure attributes over HTTPS. Workspace data is stored in SQLite without application-level encryption at rest. |
| WEB-03 | Send unauthorized-access alert | Partial / manual | Unauthorized requests are denied. There is no email or push alert service. |
| WEB-04 | Upload TNA | Partial / manual | Staff can store an Annex A file and enter its employee ratings in Training needs. The file is not automatically read into the form. |
| WEB-05 | Upload ATIP | Partial / manual | Staff can upload the signed ATIP and generate a Word copy from the template. The generated file still needs staff review and physical signing. |
| WEB-06 | Compare with Competency Catalogue | Implemented | TNA competency entries use the LTO catalogue included in `assessment.ts`. |
| WEB-07 | Identify gaps + priority | Implemented | The app calculates supervisor-to-target gaps and records staff priorities in Training needs. |
| WEB-08 | Read file context | Partial / manual | Staff enter and review TNA content in structured fields. Automatic reading of uploaded documents and other file types is absent. |
| WEB-09 | Check feasibility | Implemented | Annual-plan allocations, profile budgets, recorded funding, schedule overlaps, and venue/time conflicts are checked in planning and scheduling. Human approval remains required. |
| WEB-10 | Categorize by funding category | Implemented | ATIP interventions carry a plan group and separate in-house and ATIP estimates; funding records distinguish allocation from actual expense. |
| WEB-11 | Nominate employees | Implemented | Calendar proposals can carry a staff-reviewed list of TNA assessment IDs through project profile and scheduled session into attendance. |
| WEB-12 | Assign date range in L&D Calendar | Implemented | Calendar proposals accept optional start and end dates and check overlapping dates/resources. |
| WEB-13 | View L&D Calendar | Implemented | Staff can review calendar proposals, statuses, dates, and agency activity conflicts. |
| WEB-14 | Upload reservation form | Partial / manual | General planning documents can be uploaded. Reservation forms do not have a dedicated status or workflow. |
| WEB-15 | Send nomination notification | Not implemented | RSVP is available only after staff have linked the participant; the app does not send an alert. |
| WEB-16 | Manage SME directory | Implemented | Staff can maintain a reusable speaker directory. |
| WEB-17 | Track RSVP + participant count | Partial / manual | Employee accounts can respond Going/Unable and staff see responses and pending-reply counts. Staff link records manually and send invitations through their current channel. |
| WEB-18 | Send invitations (email + app) | Partial / manual | There is no email or push delivery. Staff must contact participants through their current channel. |
| WEB-19 | Compile presentation materials | Implemented | Staff can keep presentation files against the selected training record in the shared session materials area. Files are stored in the prototype workspace and are not sent to employees. |
| WEB-20 | Manage alerts | Partial / manual | The staff work queue surfaces outstanding items and pending RSVP counts. It is not a notification/alert management service. |
| WEB-21 | Record SME profile (int/ext) | Implemented | Speaker records include name, organization, expertise, and contact information. |
| WEB-22 | Send SME email invitation | Not implemented | No email service or invitation workflow is connected. |
| WEB-23 | Upload confirmation letter | Implemented | A speaker confirmation file can be stored with the selected session. This is a staff record; it does not send a letter or confirm a speaker automatically. |
| WEB-24 | Assign SME to seminar | Implemented | A project profile links selected speakers; the scheduled training derives from that profile. |
| WEB-25 | Release test to mobile app | Not implemented | There is no test authoring or release workflow. |
| WEB-26 | Collect attendance data | Partial / manual | Staff register participants and mark attendance manually. Biometric/mobile check-in is absent. |
| WEB-27 | Control equipment remotely | Not implemented | Room controls are readiness records, not connected equipment commands. |
| WEB-28 | Detect cheating (anti-cheating) | Not implemented | No online examination or anti-cheating controls exist. |
| WEB-29 | Post scores + update milestones | Partial / manual | Staff can enter pre/post values and evaluations. Scores do not create milestones or update a reviewed competency record. |
| WEB-30 | Control slideshow | Not implemented | No presentation-control device integration exists. |
| WEB-31 | Alert conductor of cheating | Not implemented | There is no cheating detection or alert source. |
| WEB-32 | Summarize + assess learning | Partial / manual | Session records and printable completion reports summarize staff-entered attendance, results, and tasks. Learning effectiveness remains staff judgment. |
| WEB-33 | Generate certificates + reports | Implemented | Staff can print an LTO-styled training report and certificate and mark a certificate as issued after printing/signing. |
| WEB-34 | Update competency gap records | Partial / manual | Staff can record a dated supervisor review against an attended session and competency. The original TNA remains unchanged; no competency gap is automatically recalculated from seminar scores. |
| WEB-35 | Send follow-up exam | Not implemented | Learning application plans support scheduled three-month follow-up and an outcome, but no follow-up exam or delivery channel exists. |
| WEB-36 | Push certificate + badge to app | Partial / manual | An employee can open a certificate from the responsive web learning page. There is no native app push or completion badge. |
| WEB-37 | View descriptive analytics | Partial / manual | The Activity report summarizes approved sessions, recorded attendance, issued certificates, overdue follow-ups, and repeated gaps from reviewed TNA records. Counts depend on linked, staff-entered data; it does not measure training effectiveness or provide validated longitudinal comparisons. |
| WEB-38 | View prescriptive analytics | Partial / manual | Calendar proposals can be suggested from recorded TNA gaps. These are staff-facing starting points, not predictive or prescriptive analytics. |

## Employee app use cases

| ID | Source use case | Status | Current evidence and limit |
| --- | --- | --- | --- |
| APP-01 | Receive nomination alert | Partial / manual | Nominated employees can see linked sessions after sign-in. No alert is sent; the app is a responsive web page, not a native app. |
| APP-02 | RSVP (Attend / Cannot attend) | Partial / manual | The responsive web page saves Going/Unable responses for linked sessions. No invitation delivery or native app integration exists. |
| APP-03 | Take pre/post-test in app | Not implemented | No employee test-taking workflow exists. |
| APP-04 | Anti-cheating check | Not implemented | No tests or anti-cheating features exist. |
| APP-05 | Receive cheating notice | Not implemented | No cheating detector or notice channel exists. |
| APP-06 | View competencies + gaps | Implemented | Employees can see their own reviewed TNA competency summary through the employee-only endpoint. |
| APP-07 | View milestones + seminars attended | Partial / manual | Employees can see linked attendance history, recorded test results, and staff-reviewed post-training competency reviews. There is no milestone model. |
| APP-08 | View employee profile | Partial / manual | The employee page combines account details with a linked reviewed TNA profile. Staff must link the correct work email. |
| APP-09 | View completion badges | Not implemented | No badge model or award workflow exists. |
| APP-10 | View digital certificates | Partial / manual | The responsive web page can print an LTO-styled certificate after staff mark it issued. There is no native app or stored certificate file delivery. |

## Items marked pending in the source use-case diagram

These labels are retained as client/project open items, not silently treated as implementation requirements:

- PND-01: ATIP proposal classification (8.3)
- PND-02: Other file types to read (10.4.5)
- PND-03: Reservation form handling (10.4.3)
- PND-04: Add use case here (8.x)
- PND-05: Other alert triggers (10.4.10)
- PND-06: Mobile app attendance check-in (8.9)
- PND-07: Attendance device (10.4.1)
- PND-08: Additional IoT equipment (10.4.12)
- PND-09: Slide clicker / pointer (10.4.4)
- PND-10: Email integration for app alerts (8.8)
- PND-11: RSVP approach (proposed) (10.4.14)
- PND-12: Add use case here (8.x)

## Highest-value remaining prototype work

1. Improve TNA/ATIP intake and document generation so staff can reuse entered information, while keeping every extracted field reviewable against the actual LTO forms and competency catalogue.
2. Provide employee test-taking only after the team settles test content, scoring, retakes, and privacy rules from the PRD.
3. Build descriptive analytics from verified records and label incomplete data clearly; defer recommendations until the underlying measures and review process are agreed.
4. Add learning milestones only after L&D defines what counts as a milestone and who records it.
5. Keep native mobile, email/push, attendance devices, smart-room commands, slideshow control, and cheating detection separate until their integrations and open decisions are resolved.

## IT operations boundary

- An Admin can create an IT account. IT has a separate control room for health checks, account inventory, account creation, password resets, and audit history.
- Password reset creates a new salted password hash, revokes the target account’s active sessions, and records the actor and target in the audit log. Passwords are never returned or logged.
- The audit log records sign-ins, sign-outs, account creation, password resets, RSVP replies, and saved workspace changes. It is read in pages, newest first.
- Health checks report application-process uptime and memory, saved workspace readability, workflow consistency, and aggregate record counts. They do not include employee names or assessment details.
- IT accounts cannot read or update `/api/workspace`. Other staff roles cannot call the IT account or health endpoints.
- Hosting, network, database disk capacity, backup completion, email delivery, and room-device status need actual infrastructure integrations; Exedra does not claim to monitor them yet.

## Evidence map

- Roles, page access, and personal data separation: `src/components/workspace-gate.tsx`, `src/app/api/workspace/route.ts`, `src/app/api/employee/route.ts`, and `src/lib/workspace-db.ts`.
- IT health, account controls and audit history: `src/app/api/health/route.ts`, `src/app/api/it/route.ts`, `src/lib/workspace-db.ts`, and `src/components/it-dashboard.tsx`.
- TNA catalogue and gap calculation: `src/lib/assessment.ts` and `src/components/training-needs.tsx`.
- Proposal/ATIP workflow, funding, and document export: `src/components/planning-calendar.tsx`, `src/components/annual-plans.tsx`, `src/components/project-profiles.tsx`, `src/lib/annual-plan.ts`, and `src/lib/atip-export.ts`.
- Nomination handoff and session work: `src/lib/workspace.ts`, `src/components/operations.tsx`, and `src/app/page.tsx`.
- Employee learning, RSVP, certificate, post-training reviews, and session report: `src/components/employee-portal.tsx`, `src/app/api/employee/route.ts`, `src/components/training-needs.tsx`, and `src/components/operations.tsx`.
- Scope/render/API checks: `scripts/verify-ui.mjs` and `scripts/verify-workspace.mjs`.
