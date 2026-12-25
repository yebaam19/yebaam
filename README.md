# Yebaam

A social platform for connecting people through posts, stories, chat, cities, communities, blogs, businesses, professional services, live streaming, and more.

## Tech Stack

- **Framework:** Next.js 16 (App Router and Turbopack)
- **Language:** TypeScript and React 19
- **Styling:** Tailwind CSS 4
- **Backend:** Supabase (Postgres, Auth, RLS, Realtime, and Edge Functions)
- **Media:** Cloudflare Images, Stream, and R2
- **Monitoring:** Sentry and Vercel Analytics
- **Tests:** Vitest and Testing Library
- **Package manager:** pnpm

## Getting Started

### Prerequisites

- Node.js 26 (see `.nvmrc`)
- pnpm 12.30.1 (pinned in `package.json`)

Check `pnpm --version` from the project root. If pnpm 10 fails to switch versions with `ENOEXEC`, [install pnpm 12](https://pnpm.io/installation) before running the commands below.

### Installation

```bash
pnpm install --frozen-lockfile
pnpm peers check
```

### Environment Setup

Copy the example env file and fill in your values:

```bash
cp .env.example .env.local
```

### Development

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build

Run the full test suite against a disposable Supabase project. It includes integration tests that write data. The [timeline SQL tests](supabase/tests/timeline/README.md) use a separate local installation and in-memory databases.

```bash
pnpm test
pnpm lint
pnpm typecheck
pnpm music-cache:check
pnpm build
node scripts/verify-certificate-pdf-trace.mjs
pnpm start
```

### Type checks

Run `pnpm install` from the repository root. TypeScript 7.1.2 checks the app, its tests and the music-cache Worker. Next.js uses the same compiler during production builds.

- `pnpm typecheck` regenerates Next.js route types, then runs both TypeScript projects. Use it on a fresh checkout and after route changes.
- `pnpm typecheck:fast` checks both projects using existing route definitions. For just the app, run `pnpm exec tsc --noEmit`.
- `pnpm typecheck:preview` checks proposals in memory against the working tree, including uncommitted changes. It never applies the proposal.

Pipe the complete new source of one file, or send several changes as a JSON object. Use project-relative paths and `null` for deletions.

```bash
printf '%s\n' 'export const count: number = 1' | pnpm typecheck:preview src/count.ts

pnpm typecheck:preview <<'JSON'
{
  "src/count.ts": "export const count = 1",
  "src/summary.ts": "import { count } from './count'; export const total: number = count"
}
JSON
```

The default checks each affected project, including callers. Use `--files-only` for quick feedback on proposed files, then run the default before applying shared changes. Deletions need the default check. Exit codes are `0` for success, `1` for diagnostics and `2` for invalid input or a checker failure.

Preview uses existing route definitions. Supabase Edge Functions have a separate runtime and fall outside both TypeScript projects.

ESLint's Next.js configuration and Prettier's import organizer still use the TypeScript 6 JavaScript API. [The pnpm workspace configuration](pnpm-workspace.yaml) gives those two packages a private copy. When upgrading either, run `pnpm peers check`, lint a TypeScript file and verify that Prettier removes an unused import before dropping its compatibility rule.

The same configuration scopes ESLint 10 compatibility to three plugin versions and pins a patched selector parser for Tailwind Typography. Recheck these overrides with `pnpm lint`, `pnpm build` and `pnpm audit` when the affected packages change.

## Features

- Authentication (register, email verification, login)
- User profiles with media galleries
- Posts & feed with images and videos
- Stories (24h ephemeral content)
- Comments & reactions
- Friends & follow system
- Real-time chat with optional encryption
- Blogs & long-form content
- Business directory
- Brand pages
- Community groups & clubs
- Professional profiles & services
- Live streaming
- Full-text search
- Notifications (in-app + real-time)

## Project Structure

```
src/
├── app/                 # App Router pages and API route handlers
├── features/            # Feature modules
├── components/          # Shared UI components
├── lib/                 # Cross-cutting helpers and services
└── utils/supabase/      # Approved Supabase client wrappers
supabase/
├── functions/           # Supabase Edge Functions
└── migrations/          # Database migrations
```

## Project Instructions

See [AGENTS.md](AGENTS.md) for the authoritative architecture, security, media, governance, and contribution rules.

## License

Private — All rights reserved.
