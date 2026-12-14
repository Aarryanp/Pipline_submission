# Pipline

**Your AI career agent, powered by Olostep.** Pip reads your resume once, then finds the internships, jobs, hackathons and paying local clients that fit you, checks hackathon rules for you, and drafts the outreach email. Nothing is sent until you press Approve.

Built for **Homingo Hack Days, Edition 01** · Track: LLM apps · Team: Applied Intelligence (Aarryan and Aditi)

## Try it

| | |
| --- | --- |
| **On a laptop** | Open **https://pitch-proof.vercel.app** in any browser |
| **On a phone** | Install it as an app (steps below). It's laid out for phones and opens full screen, like a native app |
| **Demo video** | **https://drive.google.com/file/d/14S8YXVtavgI3JOcu_NCcjb9U484e1CIG/view** (about 10 minutes) |
| **Pitch deck (live)** | **https://pitch-proof.vercel.app/deck/index.html** (open it and scroll, it plays like a short website). |
| **Source code** | The full app is in the [`code/`](code/) folder of this repo (see [The code](#the-code) below) |

### On a phone

<img src="phone-qr.png" alt="QR code for pitch-proof.vercel.app" width="180" align="right">

Scan the code or open **pitch-proof.vercel.app** on your phone, then:

- **iPhone (Safari):** tap Share, then **Add to Home Screen**.
- **Android (Chrome):** tap the ⋮ menu, then **Install app** (or **Add to home screen**).

Open Pipline from the new icon on your home screen. It opens full screen like a normal app.

<br clear="right">

The link opens on a short welcome page. Press **Get started** and sign in with Google to use Pipline with your own resume.

## What it does and for whom

Pipline is for students and early-career developers whose next step is scattered across a dozen sites. It does four jobs:

1. **Resume.** Upload your resume once. Pip reads it in about 5 seconds, points out what hiring software would trip on, and fills in your profile so you never type it again.
2. **Opportunities.** No more checking Unstop, Internshala, Devfolio, Wellfound and NCS every morning. Pip reads them, puts the ones that suit you at the top, and says why each fits and how many days are left.
3. **Brief2Proof.** Hackathon rules are long and easy to miss. Join one and Pip turns them into a short team checklist, then checks your entry against it before you submit (for example: "Demo video under 3 minutes. Yours is 4:20."). Every rule shows the exact line it came from. Teammates open one link without signing in.
4. **Clients.** Pick what you offer, a kind of business and a city. Olostep finds local businesses on Google Maps and reads their websites; PageSpeed measures the problem. Or pick Startups to reach young companies anywhere in India. A business gets an email only if there is hard evidence (a number or a clear yes/no). Pip drafts a short email in your voice, and Gmail sends it from your account after you press Approve.

Pip, the assistant, talks, gives tips and gives a tour of every screen. The app installs on a phone like a native app.

## The little things

- **Close to home.** The server (Vercel) and the database (Supabase) both run in Mumbai, near the students using it.
- **Startups and government jobs.** Find businesses can also look for startups across India, from Startup India and Y Combinator's list, and the email asks if they need help, with one project from your resume. Opportunities also reads NCS (ncs.gov.in), the government's National Career Service. Both come through Olostep.
- **Follow-ups and replies.** After 4 days with no reply, a short follow-up waits for your OK (at most 2, never after a reply or a no). When a business writes back, paste it in and Pip drafts your answer.
- **Undo, and nothing lost.** Email drafts save as you type. Approve and Skip wait 5 seconds with an Undo button.
- **An honest match %.** The number is the share of asked skills you really have. Each listing shows what's missing, can write a short application note, and can go to your calendar. "Not for me" hides a listing and moves similar ones down.
- **What customers see.** The business page shows the website loading frame by frame on a phone, from Google's own speed test.
- **Pip can do things.** Pip knows your best matches, the listing on screen and the emails waiting, and offers one action on a card. New tips wait on Pip's button until you tap it.
- **Feels like a phone app.** Phone alerts (at most 2 a day, about drafts waiting, deadlines and strong matches), the back gesture closes what's open, a light buzz on real buttons only, and a sharp Pip that floats on the launch screen.
- **A backup for every outside call.** AI goes Gemini, then Groq, then OpenRouter. If Olostep can't read a page, Jina Reader tries. If both fail, you see the last saved result.
- **Fair limits and sign-in.** Each student gets 60 chats with Pip and 5 Find businesses runs a day. Only the welcome page is public; app screens ask you to sign in first.

## Olostep at the core

Olostep does the reading: the job sites, the business websites and the hackathon rules all come through it. Google Maps and Places add where a business is, and PageSpeed adds how fast its site opens.

**In the code:** [`code/OLOSTEP.md`](code/OLOSTEP.md) maps every Olostep feature to the exact file and line that calls it, and every call is marked with an `[Olostep]` comment (search the code for it).

| Olostep feature | Used for |
| --- | --- |
| Scrapes | Unstop's public feed, Internshala, Devfolio, Wellfound and NCS listings; Startup India and Y Combinator startup lists; business websites; hackathon briefs for Brief2Proof |
| Google Maps parser | Finding local businesses in a city |
| `@olostep/extract-emails`, `@olostep/extract-socials` parsers | Finding the right contact for a business |
| `llm_extract` | A short profile of each business |
| Maps | The list of pages on a business website, so the right ones get checked |
| Searches | Finding more local businesses on the web |
| Answers | "Is this company real?" checks before you apply |

Every page is cached, so each one costs credits only once.

## Evidence

We wrote 12 practice project reports and hid mistakes in them on purpose (a missing repo, no licence, a video that runs too long), with the right answers written down first. Then Brief2Proof and plain Gemini, on the same model (Gemini 3.5 Flash), checked each one against 8 rules.

In plain words: Brief2Proof caught all 13 hidden mistakes and never flagged something that was fine. Plain Gemini missed 4 of 15.

| Method | Checks right | Real defects missed | False alarms |
| --- | --- | --- | --- |
| Brief2Proof | 79 of 80 (99%) | 0 of 13 | 0 of 67 |
| Plain Gemini | 83 of 88 (94%) | 4 of 15 | 1 of 73 |

## AI tools, models and libraries used

| Name | What it was used for |
| --- | --- |
| Olostep API | Scraping listings, Google Maps parser, email and social parsers, llm_extract, Search |
| Gemini Flash-Lite, Gemini Flash (2.5 and 3.5), Gemini 2.5 Flash TTS (Google AI Studio) | Reading resumes, ATS checks, matching reasons, Brief2Proof, email drafts, Pip's replies and voice |
| Groq, OpenRouter | Backups when Gemini is busy (Groq Whisper also backs up Pip's voice input) |
| Jina Reader | Reads a page when Olostep can't |
| Google PageSpeed Insights API | Real phone speed scores for business websites |
| Gmail API | Sending approved emails from the student's own Gmail |
| Google Maps JavaScript API | The Clients map |
| Next.js 16, React 19, TypeScript | The app |
| Tailwind CSS, shadcn/ui, Lucide icons, Manrope | Look and feel |
| Supabase | Postgres database, sign-in, row-level security (Mumbai) |
| Vercel | Hosting (Mumbai) |
| Claude Code (Anthropic) | AI pair programmer used to write and explain the code |

## The code

Everything that runs the live app is in [`code/`](code/). It is the same code that is deployed at pitch-proof.vercel.app.

**Start here:** [`code/ARCHITECTURE.md`](code/ARCHITECTURE.md) is a short code tour (the three flows, each agent step with its file, and where every safety rule is enforced). [`code/OLOSTEP.md`](code/OLOSTEP.md) maps every Olostep call. Each file explains itself in a plain-words comment.

| Where | What's inside |
| --- | --- |
| [`code/app/`](code/app/) | Next.js screens and server routes (`api/`). The private page each business gets is `p/[slug]` |
| [`code/lib/`](code/lib/) | The agent steps and the clients for outside services: Olostep, Gemini (with Groq and OpenRouter backups), PageSpeed, Gmail, Supabase, Brief2Proof, the pitch rules |
| [`code/components/`](code/components/) | Screen parts (Opportunities, Clients, Pip, the tour) |
| [`code/public/deck/`](code/public/deck/) | The live pitch deck |
| [`code/supabase/schema.sql`](code/supabase/schema.sql) | The whole database, with row-level security on every table |
| [`code/tests/`](code/tests/) | Small tests, including the three core ones: the quality gate turns down a site with no hard evidence, every email draft passes the banned-phrase and length check, and nothing sends without Approve |
| [`code/scripts/`](code/scripts/) | Stand-alone scripts used to try each agent step before it got a screen |
| [`code/mobile/`](code/mobile/) | An early Flutter version of the phone app (the live phone app is the installable web app) |
| [`code/OLOSTEP.md`](code/OLOSTEP.md) | Every Olostep endpoint we use, what it does in the app, and the file and line that calls it |
| [`code/HOW-IT-WORKS.md`](code/HOW-IT-WORKS.md) | A plain-words diary of every feature: what it does, which files, how to test it |

### Run it yourself

You need Node.js 22 or newer and a free Supabase project.

```bash
cd code
npm install
cp .env.example .env.local   # then fill in the keys you have
npm test                     # runs the tests, no keys needed
npm run dev                  # open http://localhost:3000
```

Run `supabase/schema.sql` in your Supabase project's SQL editor first. `.env.example` lists every key with a note on what it's for; only the Supabase and Gemini keys are needed to sign in and try the screens, the rest switch on the matching feature. No real keys are in this repo.

## What we'd add next

- Skill packs beyond web work: design, video, data, writing
- Olostep monitors to catch new listings the hour they open
- Google app verification so every student can connect Gmail
- Read business replies inside the app, with no pasting

## License

MIT, see [LICENSE](LICENSE).
