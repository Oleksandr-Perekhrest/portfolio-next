// Text of the English CV (public/cv/CV-Perekhrest-Oleksandr-Full-Stack-Developer-EN.pdf) for the chat system prompt.
// Phone and email are left out on purpose: the chat sends visitors to the contact form instead.
// Keep in sync with the PDF when the CV changes.
export const cvText = `
# Oleksandr Perekhrest — Full-Stack Developer
React · Next.js · Node.js · TypeScript · PostgreSQL. Kyiv, Ukraine.

## Profile
Full-stack developer with a strong frontend focus and 3+ years of experience in React, TypeScript and React Native. Building and modernizing a multi-portal healthcare platform: role-based portals, complex form workflows, legacy refactoring and toolchain upgrades, with Protected Health Information (PHI) under HIPAA. Backend work with Node.js, Express, Prisma and PostgreSQL, including migrations and integration tests, plus public full-stack projects with automated tests, CI and deployment. AI-assisted development with Claude Code is part of my daily workflow.

## Commercial experience
Full-Stack Developer, Intelliceed, Feb 2024 – present.
Joined as Front-End Engineer, grew into full-stack work.

Project 1: Healthcare Platform — 4 web portals and a mobile app; PHI under HIPAA.
Tech stack: React, Redux, redux-saga, TypeScript, Vite, Tailwind CSS, SCSS, React Native.
- Built end-to-end support for 4 new clinical staff roles across the admin and provider portals: role-based layouts, 50+ routed pages, 40+ redux-saga controllers.
- Developed new feature modules from scratch: physical activity plans (aerobic, resistance, stretching), feedback management, rewards configuration, patient eligibility, email address change workflow.
- Multi-step wizards (patient onboarding, meal and exercise plans) with dynamic fields and multi-level validation; recursive catalog trees with drag-and-drop.
- Refactored 70+ class components into function components with hooks; migrated 25 feature modules to an in-house state-controller library.
- Modernized the build toolchain of production apps: CRA 3 → 5, Node 12 → 20 (Docker), node-sass → Dart Sass, axios 0.19 → 1.x, addressing critical dependency vulnerabilities.
- Migrated drag-and-drop from react-dnd 7 to 14 (HOC → hooks) across 79 files.
- New portal features: Vite, React 19, TypeScript, Tailwind CSS, React Hook Form.
- React Native: native features (biometrics, camera and video, voice messages, step counter), App Store and Google Play releases; upgraded React Native from 0.68 to 0.88 (JavaScript → TypeScript, RTK Query).

Project 2: HRM System.
Tech stack: Node.js, Express, TypeScript, Prisma, PostgreSQL, Jest, Testcontainers, Next.js.
- Refactored a legacy posts module into a new REST controller and service layer: 3 Prisma migrations (new table, data copy, legacy table removal) with rollback scripts; phased deprecation of legacy endpoints (HTTP 410).
- Wrote 97 Jest integration tests against a real PostgreSQL database via Testcontainers.
- Moved the Next.js blog and admin pages to the new paginated API, with pagination state in URL search params.
- Browser extension (vanilla JavaScript): LinkedIn profile parser and candidate-creation form for the HRM system.

AI-assisted development — Claude Code CLI, daily:
- AI across the development lifecycle: legacy codebase analysis, planning, implementation, refactoring, debugging and documentation, with manual review and validation of all generated code.
- Custom Claude Code skills and MCP integrations (Slack, Trello, GitHub, Jira).

## Personal projects (open source on GitHub, with tests, CI/CD and deployment)
- authkit-next-express: full-stack auth app (Next.js + Express + PostgreSQL, Google OAuth).
- Warehouse Manager: inventory admin SPA, 664 unit + 16 e2e tests.
- Cookalong: React Native app with background timers and OS notifications, 517 tests, Maestro E2E.
- portfolio-next: bilingual site with its own design system.

## Skills
- Core: TypeScript, JavaScript (ES6+), React 19, Next.js (App Router).
- Backend: Node.js, Express, REST API, Prisma, PostgreSQL.
- Frontend: Redux Toolkit, RTK Query, redux-saga, React Hook Form, zod, TanStack Router / Table / Form.
- Mobile: React Native (New Architecture), native modules, App Store / Google Play releases.
- UI: Tailwind CSS, SCSS Modules, shadcn/ui, Radix Primitives.
- Testing: Jest, Vitest, React Testing Library, Playwright, Testcontainers.
- Tools: Git, GitHub Actions, Docker, Vite, Vercel.
- AI: Claude Code (custom skills, MCP).

## Languages
- Ukrainian — native.
- English — B2+.
- Czech — C1.

## Training
- 2022–2024: JavaScript course, then a year of mentored learning with senior developers.
- Udemy (M. Schwarzmüller): React – The Complete Guide, NodeJS – The Complete Guide, React Native – The Practical Guide, Understanding TypeScript.
`.trim();
