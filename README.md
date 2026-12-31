# Scoopy Clear

> **Know what is agreed before you build.**

Scoopy Clear turns vague client project requests into structured, editable project briefs, deliverables checklists, and prioritized client discovery questions—grounded with exact verbatim source quotations from the client's original message.

**Live URL:** https://scoopy-clear.vercel.app

## Features

- **Main Workspace Home (`/`):** Paste a client message (up to 5,000 characters), load a sample raw client message, keep local drafts before signing in, and view honest loading/error/insufficient-info states.
- **Project Brief Analysis (`/analysis`, `/projects/[id]/analysis`):** Side-by-side sticky verbatim client message with overlapping-aware quote highlighting, overview KPI cards, accessible `Confirmed` / `Unclear` / `Missing` tabs, and inline editing. Missing items never carry invented quotes.
- **Editable Project Brief (`/brief`, `/projects/[id]/brief`):** 10-section editable brief with `To be confirmed` badges, distinct **Markdown** (`Copy Full Brief`) and **Plain Text** (`Copy as Plain Text`) copy actions, and `Reset Changes` back to the immutable baseline snapshot.
- **Deliverables Checklist (`/deliverables`, `/projects/[id]/deliverables`):** Confirmed vs. To Be Confirmed deliverable groups, live readiness progress bar, add/edit/check/remove controls, and Markdown / Plain Text export.
- **Client Questions (`/questions`, `/projects/[id]/questions`):** High / Medium / Low priority editable questions with rationales, single copy, and grouped Markdown / Plain Text export.
- **Analysis Interaction States (`/states`):** Reusable state cards for empty input, analysing/loading, success, API failure, insufficient information, and empty category.
- **Multi-User SaaS Ready (Phase 3):**
  - Email/password registration, email verification, login, logout, and password reset via `@supabase/ssr` (PKCE cookies + server-verified `auth.getUser()`).
  - Project history dashboard (`/projects`) with search, status filtering, rename, delete confirmation, and one-click local draft import.
  - PostgreSQL **Row Level Security (RLS)** on all 10 tables and a private `client-attachments` storage bucket.
  - Database-backed quota & rate limiting (default Free plan: **50 analyses/month, 5 requests/minute**; Pro tier configurable).

## Tech Stack

- **Framework:** Next.js 15 (App Router), React 19, TypeScript (strict)
- **Styling:** Tailwind CSS v3.4 + `@tailwindcss/forms` (Stitch design tokens, light & dark mode)
- **AI:** Google Gemini API (`@google/genai`, default `gemini-3.5-flash-lite`, server-only)
- **Validation:** Zod
- **Auth / Database / Storage:** Supabase (`@supabase/supabase-js`, `@supabase/ssr`)
- **Deployment:** Vercel

## Getting Started

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env.local` (UTF-8 without BOM) and fill in your credentials:

   ```dotenv
   NEXT_PUBLIC_APP_URL=http://localhost:3000
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   GEMINI_API_KEY=
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```

   Never commit `.env.local` or prefix `GEMINI_API_KEY` / `SUPABASE_SERVICE_ROLE_KEY` with `NEXT_PUBLIC_`.

3. **Apply Supabase SQL migrations**

   Run the files under `supabase/migrations/` in strict order in the Supabase SQL Editor (or via `supabase db push`):

   1. `20261230000001_initial_schema.sql`
   2. `20261230000002_rls_policies.sql`
   3. `20261230000003_analysis_functions.sql`

   Configure Supabase **Authentication → URL Configuration**:
   - Site URL: `http://localhost:3000` (or your production URL)
   - Redirect URLs: `/auth/callback` and `/reset-password`

4. **Run checks & start locally**

   ```bash
   npm run typecheck
   npm run lint
   npm run build
   npm run dev
   ```

## Security Notes

- `GEMINI_API_KEY` is only read inside server-side `src/lib/gemini/client.ts` (`import "server-only"`).
- Client input is wrapped in `<client_request>` tags with prompt-injection resistance; every `confirmed` and `unclear` quote and deliverable `evidence` string is deterministically verified against the original client message.
- Missing requirements enforce `source_quote IS NULL` via a PostgreSQL `CHECK` constraint.
- HTTP security headers (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`) are configured in `next.config.ts`.

## Project Structure

```text
scoopy-clear/
├── supabase/
│   ├── config.toml
│   └── migrations/        # 0001 schema, 0002 RLS & storage, 0003 RPCs
└── src/
    ├── app/               # App Router pages & API route handlers
    ├── components/        # Stitch UI components (auth, projects, workspace, brief, etc.)
    ├── context/           # AuthContext, AnalysisContext, ThemeContext
    ├── lib/               # gemini, supabase, repositories, schemas, security, analysis
    └── middleware.ts      # Supabase SSR session refresh & route protection
```
