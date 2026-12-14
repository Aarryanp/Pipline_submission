# Code tour

A short guide for anyone (or any AI) reviewing this code. Read this first, then [`OLOSTEP.md`](OLOSTEP.md) for the Olostep side and [`HOW-IT-WORKS.md`](HOW-IT-WORKS.md) for the full feature-by-feature notes.

## In one paragraph

Pipline is a Next.js 16 app (App Router, TypeScript) on Vercel with a Supabase database. A student uploads a resume once. **Pip**, the assistant, then finds opportunities that fit them (Opportunities), turns hackathon rules into a checklist and checks their entry against it (Brief2Proof, the "Joined" tab), and finds local businesses whose websites have a measurable problem and drafts a short email offering to fix it (Clients). **Olostep** does all the web reading, **Gemini** does the language work, and **Google PageSpeed** supplies the real speed numbers. Nothing is sent until the student presses Approve.

## How to read the code

- **Each file explains itself in a plain-words comment** (at the top, or above its main function) saying what it does and why. Comments with a date ("6 Dec") record when and why something was changed during the build.
- **`[Olostep]` comments** mark every place the code calls Olostep (see [`OLOSTEP.md`](OLOSTEP.md)).
- **Script first, screen second.** Each agent step was first made to work as a script in [`scripts/`](scripts/), and only then given a screen. The scripts still run on their own.
- **Pure logic is kept apart from server code**, so the tests can run it directly with Node and no keys (for example [`lib/agent/gate.ts`](lib/agent/gate.ts), [`lib/pitch-rules.ts`](lib/pitch-rules.ts), [`lib/maps-parse.ts`](lib/maps-parse.ts)).

## Folder map

| Folder | What's in it |
| --- | --- |
| `app/(app)/` | Signed-in screens: `home`, `opportunities`, `joined` (Brief2Proof), `pipeline` (Clients inbox), `pitch/[id]` (one email), `search` (Find businesses), `map`, `results`, `tracker`, `profile`, `settings` |
| `app/api/` | Server routes: `agent/` (find, check, redraft, status), `pip/` (assistant), `gmail/` (connect), `push/` (phone alerts and the daily cron), `resume/`, `onboarding/` |
| `app/p/[slug]/` | The private page each business gets: unlisted, `noindex`, no sign-in, fast on phones, deletable when they say no (`/p/[slug]/no`) |
| `app/welcome`, `app/sign-in`, `app/onboarding` | Public welcome page, Google sign-in, first-run setup |
| `lib/agent/` | The agent steps for Clients (find, audit, gate, fix, email) |
| `lib/` | Clients for outside services and feature logic (one file per job; see below) |
| `lib/skill-packs/` | One file per skill (web, design, SEO, chatbot): which problems matter, the fix, the pitch style |
| `components/` | Screen parts; `components/pip/` is the assistant, `components/ui/` is shadcn/ui |
| `supabase/schema.sql` | The whole database, row-level security on every student table |
| `tests/` | 94 small tests, run with `npm test` (no keys or network needed) |
| `public/deck/` | The live pitch deck |
| `mobile/` | An early Flutter version of the phone app (the live phone app is the installable web app) |

## The three flows

### 1. Opportunities

[`lib/agent/opportunities.ts`](lib/agent/opportunities.ts) reads five sources through Olostep at once: [`lib/unstop.ts`](lib/unstop.ts) and [`lib/more-sources.ts`](lib/more-sources.ts) (Internshala, Devfolio, Wellfound, NCS). [`lib/match.ts`](lib/match.ts) ranks them against the student's resume skills ([`lib/resume.ts`](lib/resume.ts)). The match % is the share of asked skills the student really has, worked out in code, not guessed by a model. "Check this company" uses Olostep Answers ([`lib/company-check.ts`](lib/company-check.ts)).

### 2. Brief2Proof (Joined)

[`lib/brief2proof.ts`](lib/brief2proof.ts) holds the prompts and JSON shapes; [`lib/brief2proof-server.ts`](lib/brief2proof-server.ts) reads the brief (Olostep, or a PDF) and asks Gemini to pull out every requirement **with the exact quote it came from**. Later it checks the team's entry against each requirement. Teammates open one link without signing in (`app/team`).

### 3. Clients (find a business, prove the problem, draft the email)

| Step | What happens | File |
| --- | --- | --- |
| 1. Find | Google Maps parser via Olostep, then Olostep Search, or startup lists. Gemini drops anything that isn't a real local business. One student per business (`companies.claimed_by`). | [`lib/agent/find.ts`](lib/agent/find.ts), [`lib/maps-find.ts`](lib/maps-find.ts), [`lib/olostep-find.ts`](lib/olostep-find.ts), [`lib/agent/vet.ts`](lib/agent/vet.ts) |
| 2. Read the site | The 5-step Olostep audit: map, home page, key pages, contact parsers, structured profile | [`lib/site-audit.ts`](lib/site-audit.ts) |
| 3. Measure | Real phone speed score and load frames from PageSpeed Insights | [`lib/pagespeed.ts`](lib/pagespeed.ts) |
| 4. List problems | The skill pack decides which findings matter for this student's skill | [`lib/skill-packs/`](lib/skill-packs/) |
| 5. Quality gate | No email unless at least one problem has **hard evidence** (a number or a clear yes/no from a tool) | [`lib/agent/gate.ts`](lib/agent/gate.ts) |
| 6. Small fix | A preview of the improved page, shown on the business's private page | [`lib/agent/fix.ts`](lib/agent/fix.ts), `app/p/[slug]/preview` |
| 7. Draft the email | Gemini writes it in the student's voice; code then checks it against the pitch rules | [`lib/agent/email.ts`](lib/agent/email.ts), [`lib/pitch-rules.ts`](lib/pitch-rules.ts) |
| 8. Wait for Approve | The draft waits in "Needs you" | [`app/(app)/pitch/[id]/actions.ts`](app/(app)/pitch/%5Bid%5D/actions.ts) |

Steps 2 to 8 run for one business per server call ([`lib/agent/process.ts`](lib/agent/process.ts)), so no call runs too long, and the screen shows each step live.

## The rules the code enforces

| Rule | Where it is enforced |
| --- | --- |
| **Nothing is sent without Approve.** Sending only picks up pitches whose status is `approved`, and only Approve sets that. | `approvePitch` and `sendApproved` in [`app/(app)/pitch/[id]/actions.ts`](app/(app)/pitch/%5Bid%5D/actions.ts); tested in [`tests/core.test.mjs`](tests/core.test.mjs) |
| **At most 15 new pitches a day** per student (India time) | `sendApproved`, same file |
| **The quality gate**: real numbers come from tools, never from the model | [`lib/agent/gate.ts`](lib/agent/gate.ts); tested in `tests/core.test.mjs` |
| **Pitch rules**: banned phrases ("I hope this email finds you well", "leverage"...), a length limit, at most one link | [`lib/pitch-rules.ts`](lib/pitch-rules.ts); tested in `tests/core.test.mjs` |
| **Follow-ups**: after 4 days with no reply, at most 2, never after a reply or a "no", and each one needs Approve too | [`lib/follow-ups.ts`](lib/follow-ups.ts); tested in `tests/follow-ups.test.mjs` |
| **Secrets stay on the server.** Olostep, Gemini, PageSpeed, Gmail and Supabase's secret key are only used in server code (API routes and server actions) | `lib/*` server files, `app/api/*`; [`.env.example`](.env.example) lists every key with empty values |
| **Students only see their own data** | Row-level security in [`supabase/schema.sql`](supabase/schema.sql) |
| **Fair use**: 5 Find runs and 60 Pip chats per student per day | [`lib/find-limit.ts`](lib/find-limit.ts), [`app/api/pip/route.ts`](app/api/pip/route.ts) |
| **Pay once**: every outside answer is cached | [`lib/agent/cache.ts`](lib/agent/cache.ts) (table `fetch_cache`) |

## AI and backups

All model calls go through [`lib/gemini.ts`](lib/gemini.ts) (`askJson`: a prompt plus a fixed JSON shape, so the code checks the answer instead of parsing free text). If Gemini is busy or over its free limit, the same job moves to Groq, then Cerebras (skipped without a key), then OpenRouter ([`lib/ai-backups.ts`](lib/ai-backups.ts)). If Olostep can't read a page, Jina Reader tries. If everything fails, the last saved result is shown.

## Pip, the assistant

[`lib/pip.ts`](lib/pip.ts) (prompts, what Pip knows), [`lib/pip-server.ts`](lib/pip-server.ts) (the server side), [`app/api/pip/route.ts`](app/api/pip/route.ts) (talk, voice, apply), [`components/pip/`](components/pip/) (the floating helper). Pip never changes anything by itself: every suggestion comes back as a card, and only what the student approves is saved.

## Run and test

```bash
npm install
cp .env.example .env.local   # fill in what you have
npm test                     # 94 tests, no keys needed
npm run dev                  # http://localhost:3000
```

Run [`supabase/schema.sql`](supabase/schema.sql) in a Supabase project first. Without keys, screens fall back to sample data where they can.
