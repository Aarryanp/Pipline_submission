# Pipline

Pip, a small AI helper for students, reads your resume once and then does the job hunting legwork: it finds internships, jobs, hackathons and paying local clients that fit you, checks hackathon rules, and drafts the outreach email. Nothing is sent until you press Approve.

Built for Homingo Hack Days, Edition 01 (LLM apps track) by Team Applied Intelligence: Aarryan and Aditi. This repo used to be called Pitchproof, which is why some files and the live address still say so.

- **Live app:** https://pitch-proof.vercel.app
- **Live deck:** https://pitch-proof.vercel.app/deck/index.html
- **Submission page:** [the README one folder up](../README.md)

## What it does

| Part | What happens |
| --- | --- |
| **Resume** | Upload once. Pip reads it, flags what hiring software would trip on, and fills in your profile. |
| **Opportunities** | Reads Unstop, Internshala, Devfolio, Wellfound and NCS (ncs.gov.in) through Olostep. The match % is the share of asked skills you have; each listing shows what's missing, can write a short application note, and can go to your calendar. "Not for me" hides it and moves similar ones down. |
| **Joined (Brief2Proof)** | Turns hackathon rules into a team checklist with the exact line each rule came from, then checks your entry against it. |
| **Clients** | Finds local businesses (Olostep, Google Maps and Places) or startups across India (Startup India and Y Combinator's list). Business sites are timed on a phone with PageSpeed, and only a site with a measured problem gets an email. You approve every email; Gmail sends it from your account. Follow-ups after 4 days with no reply (at most 2), and Pip drafts your answer when a business writes back. |
| **Pip** | Talks and types, knows your matches and waiting emails, and offers one action at a time on a card. Phone alerts at most 2 a day. |

## How it runs

- **Next.js 16 (App Router), React 19, TypeScript, Tailwind, shadcn/ui** on **Vercel**, server in Mumbai (`bom1`).
- **Supabase** (Postgres, sign-in, storage, row-level security on), also in Mumbai. Schema: `supabase/schema.sql`.
- **Outside services, called only from the server:** Olostep (page reads, Maps parser, search, answers), Gemini (all AI), PageSpeed Insights, Google Maps and Places, Gmail API.
- **Backups:** AI goes Gemini, then Groq, then Cerebras (skipped without a key), then OpenRouter. If Olostep can't read a page, Jina Reader does. If everything fails, the last saved result shows.
- **Fair use:** 60 Pip chats and 5 Find businesses runs per student per day (`PIP_DAILY_LIMIT`, `FIND_DAILY_LIMIT`). Every page read is cached, so it costs credits once.
- **Sign-in wall:** only the welcome page, business pages (`/p/...`), team links, the deck and privacy are public. Every app screen asks you to sign in and brings you back.

## Run it locally

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the values (never commit `.env.local`).
3. Run `supabase/schema.sql` in your Supabase project.
4. `npm run dev`, then open http://localhost:3000

## Tests

`npm test` runs the small tests in `tests/`, including the three core ones: the quality gate turns down a site with no hard evidence, every email draft passes the banned-phrase and length check, and nothing sends without Approve.

## Where to read more

- `ARCHITECTURE.md`: a code tour for reviewers: the three flows, the agent steps file by file, and where each rule is enforced.
- `OLOSTEP.md`: every Olostep feature we use and the exact file and line that calls it.
- `HOW-IT-WORKS.md`: every part in plain words, with its files and how to test it.
- `scripts/`: small scripts that run single steps on their own.

## Built with

Olostep, Gemini (backups: Groq, Cerebras, OpenRouter), Jina Reader, PageSpeed Insights, Google Maps and Places, Gmail API, Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, Lucide, Supabase, Vercel, and Claude Code as the AI coding assistant.
