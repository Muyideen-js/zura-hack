# Repository Guidelines

## Project Structure & Module Organization

This repository is a Next.js App Router site for Zura Hack. Route entry points live in `app/` (`page.jsx`, `register/page.jsx`, `tracks/page.jsx`, `sponsors/page.jsx`, and `code-of-conduct/page.jsx`). The route content is organized in `src/site-pages/`; reusable UI belongs in `src/components/`, shadcn primitives in `src/components/ui/`, and shared browser behavior in `src/hooks/`. Global styling is in `src/styles.css`, utility helpers are in `lib/`, and static files such as the logo and favicon are kept in `public/`.

## Build, Test, and Development Commands

Run these commands from the repository root:

- `npm install` — install the locked dependency set.
- `npm run dev` — run the Next.js development server with hot reload.
- `npm run build` — create and validate the production build.
- `npm start` — serve the completed production build locally.

There is currently no test runner or lint script configured. Before submitting UI changes, manually check every affected route in the dev server and run `npm run build`.

## Coding Style & Naming Conventions

Use two-space indentation and the existing ES modules/JSX style. Name React components and page files in PascalCase (`EmailCopy.jsx`); name hooks with the `use` prefix (`useRevealOnScroll.js`). Prefer small functional components, explicit imports, semantic HTML, and accessible labels/focus states. Use `next/link` for internal navigation and the `cn` helper for shadcn class composition. Keep shared visual tokens and responsive rules in `src/styles.css`; use the existing CSS custom properties rather than introducing duplicate colors or spacing values.

## Testing Guidelines

No automated tests or coverage thresholds exist yet. For changes, verify all App Router paths, navigation, anchor scrolling, responsive layouts, keyboard focus, and interactive behavior manually at desktop and mobile widths. Run `npm run build`; it performs Next’s compilation, lint-style checks, and static prerender validation. If adding tests, colocate them with the relevant module or use a clearly named `src/__tests__/` directory and document the command in `package.json`.

## Commit & Pull Request Guidelines

Recent commits are short, imperative descriptions such as `Redesign favicon with a new zigzag-Z monogram` and `Convert static site to a Vite + React app`. Follow that style: state the user-visible change in a concise sentence. Pull requests should explain the change, identify affected routes, include screenshots or a preview URL for visual work, and report the validation performed (at minimum `npm run build` and relevant manual checks).

## Security & Configuration Tips

Do not commit secrets or local environment files. Treat `public/` assets as publicly served, and review external links and user-facing registration content before publishing.
