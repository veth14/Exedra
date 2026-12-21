# Exedra

Next.js App Router project with TypeScript and Tailwind CSS.

## Run locally

1. Install Node.js 22 or a compatible newer LTS release.
2. Run `npm install`.
3. Run `npm run dev`.
4. Open http://localhost:3000.

## Checks

- `npm run typecheck` checks TypeScript.
- `npm run lint` checks code quality.
- `npm run build` creates the production build.
- `npm start` runs the production build.
- `node scripts/verify-workspace.mjs` checks the saved-data workflows in an isolated temporary workspace.
- `node scripts/verify-ui.mjs` checks the operational screens and a mobile layout in a temporary browser session.

## Project structure

- `src/app/` contains the layout, dashboard and global styles.
- `public/` contains the supplied LTO seal.
- `postcss.config.mjs` enables Tailwind CSS.
- `next.config.mjs` contains Next.js configuration.

Next.js uses its built-in SWC compiler by default. No Babel configuration is needed. Next.js 16 uses Turbopack for the default build and development bundling.

## Workspace setup

The first visit opens administrator setup. Create an account with a password of at least 12 characters, then use **Staff accounts** on the overview to create L&D and HR accounts. The initial workspace contains sample records for the pilot.

Records and attachments are saved in `.exedra-data/workspace.sqlite` by default. Set `EXEDRA_DATA_DIR` to use another persistent directory. Keep this directory private and back it up using a SQLite-compatible backup procedure. Do not commit it to Git.

## Workflow

1. HR prepares and reviews training needs.
2. L&D consolidates calendar proposals and selects them for the annual plan.
3. Record the annual plan signatures in sequence from the signed copy.
4. Create a project profile from an approved intervention and attach its signed PDF.
5. Record funding against that profile in the annual plan’s running balance.
6. Schedule the funded training from Project profiles.
7. Track implementation tasks and evidence, attendance, assessment results, certificates and learning application follow-ups.
8. Keep speaker contacts on project profiles and record room readiness checks with the staff member and any unresolved issue.

Signature names and dates are manually recorded. The application does not verify signatures or send email. Printable certificates and reports are pilot layouts and require LTO approval before official use.

## Deployment limits

This is a local pilot. Before handling real employee records, confirm LTO access rules and approval authority, configure HTTPS and approved hosting, and establish backup, recovery and retention procedures. The workspace is stored as a shared SQLite snapshot. Signed-in staff can read the shared workspace, with role restrictions on writes. Granular record visibility and production email delivery remain open work.

The earlier standalone preview remains in `exedra-ui-preview/`.
