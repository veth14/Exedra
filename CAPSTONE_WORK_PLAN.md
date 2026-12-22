# Exedra capstone work plan

## Product principle

Exedra should reduce the work L&D staff have to repeat, chase, and reconcile. Staff keep control of review, approval, and judgment. A screen is useful when it makes the next action clear or carries trusted information forward to the next step.

## Source scope

- Capstone PRD: website, employee mobile app, training workflow, and a low-cost smart learning space.
- Web/mobile system flowchart: pre-seminar, in-seminar, and post-seminar journeys.
- Web/mobile use cases: the specific employee and L&D actions, including a number explicitly marked pending.
- Prior LTO interview: staff workflow, physical signing, funding records, follow-up, feasibility, and constraints.

## Work list

| Status | Task | What it should make easier |
| --- | --- | --- |
| Done | Map the capstone flow and current prototype | Show what exists, what is partial, and what depends on mobile, email, or physical equipment. |
| Done | Trace the prototype against the numbered web/mobile use cases | Record what is implemented, manual-only, absent, and explicitly pending, with code evidence in [CAPSTONE_REQUIREMENTS_AUDIT.md](CAPSTONE_REQUIREMENTS_AUDIT.md). |
| Done | Keep one selected training session while staff move between operations pages | Prevent staff from repeatedly selecting a session or entering records under the wrong training. |
| Done | Make a session’s outstanding work visible in one place | Show per-session preparation, delivery, closeout, attendance, and follow-up counts with a direct next-step action. |
| Done | Add a participant-facing, mobile-friendly learning page with its own safe account and data access | Let employees see their own learning record, competencies, and certificates without exposing L&D records. This is a responsive web page, not the native mobile application in the PRD. |
| Done | Connect participant records, RSVP, participant counts, and attendance | Staff can link a participant by work email, employees can respond in Exedra, and staff can see responses alongside attendance. Staff still notify people through existing channels; email, push, and check-in hardware need a real service/device before they can be live. |
| Done | Carry reviewed TNA nominations into the calendar, project profile, and seminar roster | Let staff review named employees linked to a competency gap, select nominees, and carry that roster into attendance without retyping it. |
| Done | Give each session one shared place for materials and speaker confirmation records | Keep presentation files and speaker confirmation letters with the selected training record so staff can find and download them alongside its checklist. |
| Done | Record staff-reviewed post-training competency checks | Keep a dated supervisor rating with the attended session and make the review visible to the employee without changing the original TNA or reusing seminar test scores as a competency judgment. |
| Done | Give L&D a readable activity summary from linked records | Show scheduled sessions, attendance entries, issued certificates, overdue follow-ups, and repeated gaps in one place, with the data limits written beside the figures. |
| Done | Add a dedicated IT control room | Let IT check system health, manage accounts and password resets, and review dated audit events without browsing staff workspace or employee learning records. |
| Planned | Improve assessments, learning milestones, and certificate access | Carry results forward into learning records and make completed training easy to prove. |
| Planned | Improve TNA/ATIP intake, document generation, and training feasibility checks | Reduce retyping and help staff find gaps, allocations, and missing information. File reading must be reviewed against the actual LTO forms and competency catalogue. |
| Planned | Connect speakers, materials, venue readiness, and seminar preparation | Keep session details together and remove avoidable coordination. |
| Planned | Define a small, honest equipment-control boundary for the smart space | Make room checks useful now and leave real controls behind a tested device integration. |
| Planned | Review reporting, analytics, accessibility, permissions, and end-to-end workflow | Make sure information flows through the whole process without claiming unavailable integrations. |

## Delivery notes

- The current repository is a web prototype. It does not yet contain an employee mobile application or live email/push or equipment integrations.
- The flowchart and use-case diagram intentionally mark several items as pending. Those stay labeled as open decisions until the project team resolves them.
- Continue in small, verifiable changes. Do not represent sample records or manual steps as live integrations.
