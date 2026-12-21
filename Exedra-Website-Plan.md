# Exedra Website Implementation Plan

## Scope and sources

The website supports the LTO Learning and Development (L&D) Unit through pre-seminar, in-seminar and post-seminar activities. This plan uses the compilation of organizational processes (1), website PRD (2), LTO L&D as-is flowchart and seven-page Exedra website flowchart. Treat proposed flowchart steps as design inputs pending validation.

## Users and access

- L&D/Admin Division staff manage seminars, documents, nominations and reporting.
- Host Office prepares proposals and logistics. HR, Admin, Budget, Finance and Chairperson review proposals where authorized.
- Employees and SMEs receive scoped invitations and links for registration, tests or documents. Confirm whether reviewers need direct accounts and which actions each office may perform.

## Build phases

| Phase | Deliverables | Exit check |
| --- | --- | --- |
| 0. Discovery | Obtain approved templates and sample files, role matrix, budget categories, approval rules and equipment inventory. Confirm data retention and hosting. | L&D and reviewers validate scope and sample workflows. |
| 1. Foundation | Secure login, role permissions, audit log, dashboard, employee and position records, competency catalogue, seminar records, protected file storage. | Unauthorized users cannot access records; authorized users can manage reference data. |
| 2. Planning | TNA upload and reviewed extraction, gap calculations, nominations, ATIP upload and editing, category and running-balance checks, approval and revision history, L&D calendar. | A proposal passes through review and appears on the calendar only after approval. |
| 3. Preparation | Venue reservation uploads, SME directory and confirmation letters, office orders and logistics checklist, registration links, invitation emails, presentation library and reminders. | A scheduled seminar has confirmed participants, documents and tracked invitations. |
| 4. Delivery | Attendance with manual entry/import, pre/post-test links and results, review flags for suspicious activity, presentation view. Pilot supported equipment controls separately. | Staff can run a seminar and reconcile attendance and test results without connected devices. |
| 5. Closure | Evaluations, optional follow-up tests, certificates, Post Activity Report (PAR), document delivery, descriptive dashboards and updated gap records. | Reports match source records and certificates are issued only to eligible recipients. |
| 6. Pilot and release | End-to-end user acceptance testing, security review, accessibility and performance checks, backup/restore rehearsal, staff training and phased rollout. | L&D accepts pilot results and support ownership is assigned. |

## Workflow and rules

- TNA ratings use 1–4 or N/A. The as-is diagram specifies target minus supervisor rating. The compilation asks for confirmation of the subtraction order. Confirm with L&D before implementation. Handle N/A separately. Validate how gaps above 2 should be classified. The diagram maps 0 or below to no immediate gap, 1 to minor/moderate and 2 to significant, with suggested actions in TNA Table B.
- Check ATIP category and available balance against Finance/Budget data. Capture reviewer decisions and reasons. Revision and resubmission are assumed paths in the as-is diagram and need confirmation. Confirm approval order, delegation, and whether budgets are reserved on approval.
- Calendar date ranges may be provisional before approval. Confirm whether provisional bookings are visible and how conflicts are handled.
- Separate invitations, registration and attendance. Keep a delivery log and support retries without duplicate emails.
- Route flagged exam activity for human review. Confirm exam rules, follow-up triggers and certificate eligibility with L&D.
- Keep external honoraria, bank details, tax identifiers and payment processing outside the initial scope. Track relevant logistics or reminders without collecting sensitive payment documents.

## Data and architecture

Use a responsive web application with a relational database, protected file storage and a background job service for email and document generation. Suggested records include users and roles, employees and positions, competencies and targets, TNA ratings, nominations, seminars, ATIPs and approvals, budget categories, reservations, SMEs, invitations, registrations, attendance, assessments, evaluations, certificates, reports and audit events.

Validate uploads by type and size, scan files, restrict access by role, encrypt data in transit and at rest, and keep sensitive values out of logs. Agree on retention, backups and recovery with LTO. Require human confirmation of extracted document fields before saving decisions. Start with agreed PDF and spreadsheet templates and flag unsupported layouts.

## Smart room

Inventory projectors, lights, screens, printers and attendance devices. Confirm interfaces, network access and safe manual controls with the equipment owner. Build a small adapter for each verified device and show connection status and command failures. Keep core seminar workflows usable when hardware is offline. Slide clickers, additional IoT devices and automated attendance remain open items.

## Validation

Test role boundaries, gap calculations including N/A and high gaps, insufficient budget, rejected and revised proposals, duplicate invitations, attendance correction, exam flags, certificate eligibility, report totals and device outages. Run a pilot seminar with L&D, Host Office and reviewers using anonymized or approved sample data.

## Decisions needed

1. Confirm gap formula, priority mapping and access to TNA Table B and the Competency Catalogue.
2. Obtain actual document templates and the Running Balance format or an approved way to maintain balances.
3. Confirm approval sequence, ownership and calendar booking rules.
4. Decide how to handle venue forms, document formats, email delivery and alert triggers.
5. Confirm supported devices, equipment owner and budget for integration.
6. Define certificate rules, retention, hosting and analytics expectations. Start with descriptive reporting; assess prescriptive analytics after data quality is established.

## Scheduling

Estimate effort after discovery and device checks. Deliver the planning workflow first, then preparation and delivery, then closure. Run equipment discovery in parallel so hardware dependencies do not delay the core website.
