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

## Project structure

- `src/app/` contains the layout, dashboard and global styles.
- `public/` contains the supplied LTO seal.
- `postcss.config.mjs` enables Tailwind CSS.
- `next.config.mjs` contains Next.js configuration.

Next.js uses its built-in SWC compiler by default. No Babel configuration is needed. Next.js 16 uses Turbopack for the default build and development bundling.

The dashboard is a static design starting point with sample data. The earlier standalone preview remains in `exedra-ui-preview/`.
