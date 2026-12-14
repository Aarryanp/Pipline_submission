# How Pipline uses Olostep

Olostep is the engine of Pipline. Every opportunity, every business lead, every website check and every hackathon brief comes in through Olostep. This page maps each Olostep feature to the exact code that calls it.

Search the code for **`[Olostep]`** to find every place it is called. Each one has a comment saying which endpoint it uses and why.

## The five Olostep endpoints we use

| Olostep feature | Endpoint | Credits | What Pipline does with it | Where |
| --- | --- | --- | --- | --- |
| **Scrapes** (plain read) | `POST /v1/scrapes` (markdown / html, `links_on_page`) | 1 | Reads business websites, resume links, hackathon briefs | [`lib/olostep.ts`](lib/olostep.ts#L24), [`lib/site-audit.ts`](lib/site-audit.ts#L190) |
| **Scrapes** (real browser) | `POST /v1/scrapes` with `wait_before_scraping` | 1 | Opens job and startup sites drawn by JavaScript: Internshala, Devfolio, Wellfound, NCS, Startup India, Y Combinator | [`lib/more-sources.ts`](lib/more-sources.ts#L330), [`lib/startup-find.ts`](lib/startup-find.ts#L35) |
| **Parsers** | `POST /v1/scrapes` with `parser` | 5 | `@olostep/google-maps` finds local businesses; `@olostep/extract-emails` and `@olostep/extract-socials` find who to contact | [`lib/maps-find.ts`](lib/maps-find.ts#L19), [`lib/site-audit.ts`](lib/site-audit.ts#L451) |
| **Structured read** | `POST /v1/scrapes` with `llm_extract` (JSON schema) | 10 | A short profile of each business (services, hours, address, people) | [`lib/site-audit.ts`](lib/site-audit.ts#L483) |
| **Maps** | `POST /v1/maps` | 1 | Every page address on a business site, so the right pages get read | [`lib/site-audit.ts`](lib/site-audit.ts#L161) |
| **Searches** | `POST /v1/searches` | 15 | Live web search for local businesses with their own website | [`lib/olostep-find.ts`](lib/olostep-find.ts#L33) |
| **Answers** | `POST /v1/answers` with `json_format` | 20 | "Is this company real?" with sources, before a student applies | [`lib/company-check.ts`](lib/company-check.ts#L88) |

## Olostep in each part of the app

**Opportunities.** Five job and hackathon sites are read through Olostep Scrapes at the same time ([`lib/agent/opportunities.ts`](lib/agent/opportunities.ts#L74)): Unstop's public feed ([`lib/unstop.ts`](lib/unstop.ts#L171)), plus Internshala, Devfolio, Wellfound and NCS in a real browser ([`lib/more-sources.ts`](lib/more-sources.ts#L330)). The "Check this company" button asks Olostep Answers ([`app/(app)/opportunities/actions.ts`](app/(app)/opportunities/actions.ts#L88)).

**Clients: finding businesses.** The Google Maps parser comes first ([`lib/maps-find.ts`](lib/maps-find.ts#L19)), then Olostep Search ([`lib/olostep-find.ts`](lib/olostep-find.ts#L33)). Startups come from the Startup India and Y Combinator lists opened by Olostep ([`lib/startup-find.ts`](lib/startup-find.ts#L35)). The entry point is [`lib/agent/find.ts`](lib/agent/find.ts#L112).

**Clients: checking a business website.** [`lib/site-audit.ts`](lib/site-audit.ts) is a five-step Olostep audit, started from [`lib/agent/process.ts`](lib/agent/process.ts#L205):

1. **Map** the site (`/v1/maps`)
2. **Read the home page** with its links (Scrape, markdown + html)
3. **Read the key pages**: contact, about, services, booking (Scrape)
4. **Pull contacts** with the email and social parsers
5. **Pull a profile** with `llm_extract`

The audit's facts (no contact page, no booking, an old copyright year, broken links), together with Google PageSpeed's phone speed score, feed the quality gate. A business only gets an email if one of its problems has hard evidence, and the numbers come from these tools, never from the model.

**Brief2Proof.** Hackathon rules are fetched through Olostep ([`lib/brief2proof-server.ts`](lib/brief2proof-server.ts#L67) for Unstop, [line 109](lib/brief2proof-server.ts#L109) for any other page), then turned into a checklist with quotes.

**Resume.** A portfolio or GitHub link on the resume is read through Olostep ([`app/(app)/profile/resume/actions.ts`](app/(app)/profile/resume/actions.ts#L95)).

## Spending credits carefully

- **Cache first.** Every Olostep answer is saved in the Supabase table `fetch_cache` ([`lib/agent/cache.ts`](lib/agent/cache.ts)), so the same page, search or check never costs twice. Listing pages stay fresh for 6 hours and are shared by every student; company checks for 30 days.
- **A budget per site.** One business audit may spend at most `OLOSTEP_BUDGET` credits (default 40) ([`lib/agent/olostep-audit.ts`](lib/agent/olostep-audit.ts)).
- **A switch.** New Olostep calls only happen when `OLOSTEP_LIVE=on` ([`lib/agent/settings.ts`](lib/agent/settings.ts)), so tests and local runs reuse saved answers.
- **Kind to Olostep.** A "too many calls" answer (429) waits and tries again twice; one slow step is skipped instead of failing the whole check.
- **A backup.** If Olostep is busy or out of credits, plain page reads fall back to Jina Reader. Parsers, Search, Maps and Answers have no backup: they are Olostep-only.

## Try one step on its own

```bash
npm run audit -- example.com                       # the 5-step Olostep site audit
npm run unstop -- internships "web development"    # Unstop listings through Olostep
npm run check-company -- "Company name" "Role"     # Olostep Answers company check
```

These need `OLOSTEP_API_KEY` in `.env.local`. They save every answer in `.olostep-cache/`, so running them again costs nothing.
