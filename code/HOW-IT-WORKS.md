# How it works

Simple explanations of each part, added as we build. Use this to explain the code to the judges.

For each part, write:
- **What it does** (one or two sentences)
- **Files**
- **How to test it**

---

## Setup
- What it does: the empty Next.js app (the website and its server code) with Tailwind and shadcn/ui for styling, plus three ready-made ways to talk to the Supabase database: from the browser, from the server as the signed-in student, and from the server with full access (for the agent steps).
- Files: `package.json` (the list of libraries), `app/layout.tsx` and `app/page.tsx` (the first page), `app/globals.css` (colours, one deep-blue accent), `components.json` (shadcn/ui settings), `lib/utils.ts`, `lib/supabase/client.ts`, `lib/supabase/server.ts`, `lib/supabase/admin.ts`, `.env.example` (names of every key, no values).
- How to test it: run `npm install`, then `npm run dev` and open http://localhost:3000. You should see "Setup is working". `npm run build` should finish with no errors.

## Screens (built before the agent steps)
- What it does: all seven screens from the blueprint. Sign in (email link, no password), Profile, New search, Pipeline board, Pitch review, Results, Settings, and the public company page `/p/[slug]`. Profile and New search save to Supabase for a signed-in student. The other screens show real rows when they exist and otherwise show made-up sample businesses with a yellow "Sample data" label. The Pitch review screen checks the email against the pitch rules (60–100 words, banned phrases, one link, a way to say no, plain text) on every keystroke, and Approve stays off until they all pass. Approve only marks the pitch approved; nothing is sent until Gmail sending (step 9) is built. Company pages tell search engines not to list them, and the "Not interested" link marks the pitch declined.
- Files: `app/sign-in/`, `app/auth/` (email link landing and sign-out), `app/(app)/` (the student screens and their shared menu), `app/p/[slug]/` (company page), `components/` (buttons, cards and other building blocks), `lib/data.ts` (reads data for the screens), `lib/sample-data.ts` (the made-up businesses), `lib/pitch-rules.ts` (email checks), `lib/types.ts`, `proxy.ts` (keeps the student signed in).
- How to test it: `npm run dev`, then open http://localhost:3000. Without signing in you see every screen with sample data. Open a card in "Needs approval" and type "leverage" into the email: the banned-phrase check turns red and Approve turns off. Open http://localhost:3000/p/sample on your phone size to see the company page. To sign in, use your email on /sign-in and click the link in your inbox.

## App feel: welcome, onboarding, tour, install
- What it does: makes the web app behave like a phone app. New visitors see a welcome screen where the logo draws itself and the three ideas of the app appear one by one. After the first sign-in, the student answers 7 short questions, one per screen (name, city, goal, skills, one line, projects, two sample messages); the answers fill the Profile. Then a 4-card tour explains Search, Leads, approving emails and Results. On phones the menu is a tab bar at the bottom (Leads, Search, Results, Me) and the Leads board shows one stage at a time; on computers the menu sits on the left. The app can be installed to the home screen (a "PWA") and then opens full screen.
- Files: `app/welcome/`, `app/onboarding/`, `app/tour/`, `app/(app)/layout.tsx` and `components/app-nav.tsx` (the frame and menus), `app/(app)/pipeline/phone-leads.tsx`, `components/logo.tsx`, `components/install-app.tsx`, `app/manifest.ts`, `app/icon.svg`, `app/apple-icon.png`, `public/icon-*.png`, the animations at the end of `app/globals.css`, and `proxy.ts` (sends "/" to the welcome screen or the app).
- How to test it: open the site in a private window: you land on the welcome screen. Sign in with a Google account that has no profile yet: you go through the questions, then the tour. On a phone in Chrome, Settings > "Install app" adds it to the home screen.

## The agent (steps 1–8), connected to "Run the agent"
- What it does: when a student taps **Run the agent** in the phone app's Search screen, the app calls the Next.js server twice. First `/api/agent/search` saves the search and picks businesses: it reuses businesses already saved in Supabase for free, and only asks Crustdata for new ones if `CRUSTDATA_LIVE=on`. It claims them so no other student pitches the same one. Then the app calls `/api/agent/company` once per business, three at a time. For each one the server reads the home page (Olostep), measures it on a phone (PageSpeed), turns the results into problems for the student's skill (skill packs), runs the quality gate, asks Gemini to check it's really that kind of business, finds an email on pages we already read, and asks Gemini to write a 60–100 word email in a friendly tone. The email is checked with the same pitch rules as the Pitch review screen, and rewritten up to 3 times if a rule fails. It's saved as a draft, so it shows in Leads under "Needs approval". Nothing is sent.
- Saving credits: every reply from Olostep, Crustdata and PageSpeed is saved in the Supabase table `fetch_cache` and read from there first, so nothing is paid for twice. New Crustdata or Olostep calls are off unless `CRUSTDATA_LIVE=on` or `OLOSTEP_LIVE=on` is set. The numbers in findings always come from the tools; Gemini only judges "is this really a clinic?" and writes the email.
- Files: `app/api/agent/search/route.ts`, `app/api/agent/company/route.ts`, `app/api/agent/status/route.ts` (which keys are missing), `lib/agent/` (find, process, quality gate, email, cache, sign-in check, switches), `lib/crustdata.ts`, `lib/olostep.ts`, `lib/pagespeed.ts`, `lib/gemini.ts`, `lib/skill-packs/` (web, design, SEO, chatbot), `scripts/seed-cache.mjs` (copies our 21 Nov test results into the cache), `mobile/lib/data/repo.dart` (`Agent`), `mobile/lib/screens/search.dart`.
- Keys it needs (in `.env.local` and Vercel): `SUPABASE_SECRET_KEY`, `GEMINI_API_KEY`, `PAGESPEED_API_KEY`. Open `/api/agent/status` to see which are missing.
- How to test it: `npm test` runs the three core tests (quality gate, email rules, no send without approval). Then sign in on the phone app, save a profile, and search "Clinics and hospitals" in "Nagpur". The 19 saved clinics are checked using saved website reads, and the ones with a real problem and an email get a draft in Leads.

## Step 9: Approve and send
- What it does:
- Files:
- How to test it:

## Step 10: Follow-ups (n8n)
- What it does:
- Where it lives:
- How to test it:

## Look and feel: "Soft cards" (22 Nov)

**What it does.** The whole app now uses the "Soft cards" look: a soft blue-grey background, white rounded cards that float, one blue accent, pill-shaped buttons and the Plus Jakarta Sans font. More importantly, it moves like a phone app:
- **Splash:** when you open the app, the logo springs in on a blue screen, the check draws itself, then it fades away. Only once per visit.
- **Press feel:** every button, card, chip and tab shrinks slightly while pressed and springs back.
- **Tab bar:** floats at the bottom; a soft blue pill slides to the tab you pick.
- **Screen changes:** tabs fade up gently; opening a lead slides in from the right; going back slides in from the left. The top bar and tab bar stay still.
- **Loading:** shimmer placeholders shaped like the content, then the real content rises in.
- **Lists:** cards settle in one after another. Switching stage chips replays it.
- **Approve:** a sheet slides up, a green circle pops in and a check draws itself (a small buzz on Android phones).
- Anyone who turns on "reduce motion" on their phone gets the same app without the movement.

**Which files.** `app/globals.css` (colours and all the animations), `app/layout.tsx` (font, splash script), `components/splash.tsx`, `components/screen.tsx` (screen-change wrapper), `components/loading.tsx` (shimmer), `components/avatar.tsx`, `components/app-nav.tsx` (sliding tab bar), `app/(app)/pitch/[id]/approved-sheet.tsx`, plus small style changes on every screen. No new libraries: the screen changes use React's built-in `<ViewTransition>`.

**How to test.** Open the app on your phone in a fresh tab: you should see the splash. Tap between tabs, open a lead and go back, then press "Approve and send" on a sample lead.

## The phone app (Flutter, 22 Nov)

**What it does.** The student side of Pitchproof is now a real phone app built with Flutter, in the `mobile/` folder. It has the same screens as the website: a splash where the logo springs in and the check draws itself, a welcome screen, sign-in (Google or an email link), seven setup questions, a four-slide tour, then four tabs (Leads, Search, Results, Me) with a floating tab bar whose blue pill slides to the open tab. Leads now shows the stages top to bottom in order (1 Found, 2 Audited, 3 Needs approval, 4 Sent, 5 Page opened, 6 Replied), with Skipped folded away at the end. Every button and card shrinks slightly when pressed, with a small vibration. Approving a pitch slides up a sheet with a green check. It reads and writes the same Supabase tables as the website, and shows labelled sample data when there is nothing real yet.

**What stays on the server.** The agent steps (finding businesses, website checks, writing emails) need secret keys, so they stay in the Next.js app on Vercel. So do the company pages, which businesses open in a normal browser.

**Which files.** `mobile/lib/main.dart` (start-up), `mobile/lib/theme.dart` (colours, spacing, motion), `mobile/lib/widgets/` (press feel, settle-in animation, shimmer, buttons, cards), `mobile/lib/screens/` (one file per screen), `mobile/lib/data/` (Supabase reads and writes, sample data, email rules), `mobile/test/pitch_rules_test.dart`, `.github/workflows/mobile.yml` (builds the APK).

**How to test.** See `mobile/README.md`: `flutter run --dart-define-from-file=env.json` with your phone plugged in. `flutter test` runs the email-rule tests.

## Phone app: less clutter (22 Nov)

**What changed:** each tab now shows only what it needs.
- **Leads** is one plain list. The ones waiting for your approval come first, then the furthest along. Each card has a small coloured label with its stage. No sample-data banner, and when you are signed in with no leads yet you see "No leads yet" with a New search button, instead of made-up businesses.
- **Results** is four blocks: Emails sent, Pages opened, Replies, Positive replies. Tap a block to see those companies. Under the blocks, every company you emailed is listed best first: positive replies, other replies, opened, then just sent. The four numbers are counted from that same list, so they always match.
- **Search** shows what happened right under the Run the agent button: the search is saved, and the next steps (find, check websites, draft emails) show as waiting until the agent steps are connected.
- **Me** looks like a profile on a job site: a coloured cover banner, your avatar over its edge, your name and details below, then your projects and settings.

**Files:** `mobile/lib/screens/leads.dart`, `results.dart`, `search.dart`, `me.dart`, `mobile/lib/data/models.dart` (new `Outcome` and `SentPitch`), `mobile/lib/data/repo.dart` (Results now reads each emailed company with its page views and replies), `mobile/lib/data/sample_data.dart`.

**How to test:** run the app, sign in, and open each tab. "Look around with sample data" on the Welcome screen still shows made-up businesses, without the banner.

## Phone app: easier setup, more services, quick loading (22 Nov)

**What changed:**
- **Services:** you can now offer Web development, Design, SEO and marketing, and AI chatbots (the skill packs from the plan; SEO and chatbots reuse the same website scan). In setup you can pick as many as you like. In a search you pick one, because each search runs one skill pack.
- **Type of business** in Search is now a list you tap to choose from. Picking "Other" opens a box where you type your own.
- **Setup is shorter:** the "What are you hoping for" question is gone. "One line about you", "Things you have made" and "How do you write" each have a "Do this later" button. You can fill them in later from Me → Edit profile.
- **Pull to refresh** now uses the iPhone-style spinner and really reloads, on Leads, Results and Me.
- **Quick loading:** the phone keeps a copy of the last leads, results and profile it loaded. A screen shows that copy straight away, then swaps in fresh data from Supabase. It is wiped when you sign out. This is not offline mode: changes still need the internet.

**Files:** `mobile/lib/screens/onboarding.dart`, `search.dart`, `leads.dart`, `results.dart`, `me.dart`, `mobile/lib/widgets/refresh_list.dart` (new), `mobile/lib/data/repo.dart` (the `Cache` class), `mobile/lib/data/models.dart` (`skillOptions`, `businessTypes`), `mobile/pubspec.yaml`.

**Library:** `shared_preferences` (saves small values on the phone). It was already in the app through Supabase, which uses it to keep you signed in. Now it is listed directly.

**How to test:** open Leads, close the app, turn on airplane mode and open it again: your last leads show. Pull down on any list to reload it.

## Longer list of business types (22 Nov)

**What changed:** the business type list in Search now has 22 types in two groups. **Tech and online** covers tech startups, IT services and software agencies, SaaS, e-commerce and D2C brands, edtech, fintech, and marketing and design agencies. **Local businesses** covers clinics, dentists, cafes, salons, gyms, coaching institutes, schools, real estate, CA firms, law firms, hotels, travel agencies, architects, event planners and retail shops. A search box at the top filters the list, and "Other" is at the end.

**How the search will use it:** `lib/business-types.ts` matches each type to the industry names Crustdata uses (LinkedIn's, both old and new names), plus an extra keyword where needed (dentists are filed under "Medical Practices", so we also look for "dental"). "Other" falls back to a web search. Before the find step goes live, each industry name gets checked with Crustdata's free autocomplete, so no credits are spent.

**Files:** `lib/business-types.ts` (new), `mobile/lib/data/models.dart` (`businessGroups`), `mobile/lib/screens/search.dart`.

## Me: photo, notifications, privacy, delete account (22 Nov)

**What changed:**
- **More services:** Content writing, Social media, Video editing and App development join web, design, SEO and chatbots. Until their website checks exist, these are pitched from your own projects. Search now lets you pick more than one; they are saved together in `searches.skill_type` as "web,seo".
- **Profile photo:** tap your picture on Me to choose a photo, take one, or remove it. With no photo, your Google picture shows; with neither, your first letter does. Photos go to the Supabase Storage folder `avatars/<your id>/`, which anyone can view (companies see it) but only you can change.
- **Notifications:** pick which alerts you want (emails to approve, replies, page opened, daily summary). Saved on the phone for now; alerts start once the n8n daily job is connected.
- **Privacy policy:** a plain-words page in the app.
- **Delete account:** at the bottom of Me. After you confirm, the database function `delete_my_account()` deletes your sign-in, which also deletes everything linked to you (profile, projects, searches, leads, drafts, emails, photos). Companies you found become free for other students.
- **Pull to refresh** is fixed on the iPhone. The spinner must be the first thing in the list, and it wasn't. A new test (`mobile/test/refresh_list_test.dart`) pulls the list down and checks that it reloads.
- **Ripple:** buttons, cards and chips now show a soft ripple from where your finger touched, along with the small shrink. The tab bar keeps its own animation.

**Database:** the SQL is at the end of `supabase/schema.sql` (function plus the `avatars` bucket and its rules).

**Library:** `image_picker` (picks or takes a photo). The iPhone asks for permission the first time, with the reason shown in `ios/Runner/Info.plist`.

**Files:** `mobile/lib/screens/me.dart`, `settings.dart` (new: notifications and privacy), `search.dart`, `mobile/lib/widgets/pressable.dart`, `refresh_list.dart`, `ui.dart`, `mobile/lib/data/repo.dart`, `models.dart`.

## Email tone instead of writing samples (25 Nov)

- What it does: setup no longer asks "How do you write?". Instead, the email card on the Pitch screen has tone chips: **Friendly**, **Formal** and **Short**. Tap one and the server writes a fresh version in that tone, using the same facts and link. It appears as a suggestion under your message, with **Use this** or **Dismiss**, so your own edits are never overwritten. **Write my own** clears the message so you can type it yourself, and keeps the AI draft below as a suggestion to copy from. The rule checks still run as you type, and Approve stays off until they pass. First drafts from a search use the friendly tone.
- Also fixed: a business that was already checked but had no email yet hit an error ("studentRow before initialization") before its draft was written. The student's profile is now loaded first.
- Files: `lib/agent/email.ts` (tones, no writing samples), `app/api/agent/redraft/route.ts` (new: rewrite one draft in a tone, nothing saved), `lib/agent/process.ts` (the fix), `mobile/lib/screens/pitch.dart` (tone chips, Write my own, suggestion card), `mobile/lib/data/repo.dart` (`Agent.redraft`), `mobile/lib/screens/onboarding.dart` and the web onboarding and profile (the writing step removed). The `voice_samples` column stays in the database, unused, so no schema change.
- How to test it: open a draft in Leads, tap **Formal**. After a few seconds a formal version appears below. Tap **Use this**, then **Save edits**. Tap **Write my own**: the message empties and the old draft shows as a suggestion.


## Faster, sturdier email drafts (25 Nov)

- What it does: on the free Gemini plan, the main Flash model often answers "busy" or "over quota". The backup thought for a long time, so each email took 20–50 seconds and some failed. Now every Gemini call asks for as little "thinking" as the model allows (about 1–3 seconds per email). If a model is busy it tries the next one (flash-latest, then flash-lite-latest, then 3.5-flash), waits 5 seconds and goes round once more before giving up with a plain message. The email is also tidied so the link is always on its own line, and a draft that couldn't be saved now shows as an error instead of looking done.
- Files: `lib/gemini.ts`, `lib/agent/email.ts`, `lib/agent/process.ts`.
- How to test it: run the Nagpur clinics search again. Z-Edge, Doctors On Click and Varunam should get drafts in Leads within a few seconds each.

## Pitch screen stuck on loading (26 Nov)

- What it does: opening a draft from Leads used to stay on the grey loading shapes forever. The screen filled in the subject and message boxes while it was being drawn, which Flutter refuses, so the draw never finished. Now the boxes are filled as soon as the pitch arrives, before drawing.
- Files: `mobile/lib/screens/pitch.dart`, `mobile/test/pitch_screen_test.dart` (new test: opens a draft and checks the email box and tone chips show).
- How to test it: `cd mobile && flutter test`. On the phone, tap a lead marked "Needs approval": the pitch opens.

## Step 6: the new home page (26 Nov)

- What it does: the email promises "a new version of your home page", and now it exists. When a draft is written, Gemini reads the business's own website text (pages we already saved, so no new credits) and fills a small template: a one-line tagline, a short "about", up to 8 services, up to 3 highlights, the address, opening hours, phone numbers and email. It may only use facts from their site. Phone numbers and the email are kept only if they really appear in the site's text or our saved contacts. Next.js shows it at `/p/<slug>/preview` as a light, phone-first page with Call and WhatsApp buttons, a bar saying it's a preview made by the student, and no images, so it opens fast. The company page (`/p/<slug>`) now lists what the new version fixes and has a "See your new home page" button. If making the page failed when the draft was written, it is made on the first visit and saved.
- Database: new column `pitches.fix` (the page's content). `pitches.fix_url` holds its address. Both go away with the pitch.
- Phone app: the Pitch screen's "Fix preview" card shows the link, with a button to copy it.
- Files: `lib/agent/fix.ts` (new), `app/p/[slug]/preview/page.tsx` (new), `app/p/[slug]/page.tsx`, `lib/data.ts`, `lib/agent/process.ts`, `lib/types.ts`, `lib/sample-data.ts`, `supabase/schema.sql`, `mobile/lib/screens/pitch.dart`.
- How to test it: open `/p/sample/preview` for the made-up clinic, or Kunal Hospital's draft link with `/preview` added.

## Pitch only where it clearly helps (27 Nov)

- Why: Kunal Hospital was pitched for "no WhatsApp button", but their site already has a helpline, a contact page and an appointment form. The generated home page was also worse than their real site. A template can't beat a real, working website.
- What changed:
  - **Tighter check.** A missing WhatsApp button (web) or chat (chatbot) is noted, but no longer counts as hard evidence when people can already call or book. "Hard to contact" (no phone, WhatsApp or form) still counts.
  - **New website only for businesses without one.** Only when the site doesn't open, shows a "domain for sale" page, or isn't listed does the student make a new page (step 6). Working sites never get a redesign.
  - **Slow sites get measured fixes.** PageSpeed now also saves the page's size and Google's own top fixes, with how many seconds each could save (for example "Remove code the page loads but never uses: about 2.4 s sooner"). The company page shows these under "What I can fix", and says the site will look exactly the same. Reports saved before this are measured again once (PageSpeed is free).
  - **Emails match the case.** For a working site, the email talks about Google's measurements and fixes and never claims a new site was built. For a dead site, it offers the new site.
  - **Undrafted leads are re-checked** with the current rules on the next search, using saved reads and measurements.
  - Kunal's draft was moved to Skipped, and Kunal and Z-Edge now show "no real problem to pitch".
- Files: `lib/pagespeed.ts`, `lib/skill-packs/*`, `lib/agent/process.ts`, `lib/agent/email.ts`, `lib/agent/fix.ts`, `lib/data.ts`, `app/p/[slug]/page.tsx`, `app/api/agent/redraft/route.ts`, `mobile/lib/screens/pitch.dart`, `mobile/lib/data/models.dart`, `tests/core.test.mjs` (new 4th test).

## Parked sites are leads, not "wrong business" (27 Nov)

- The check that asks Gemini "is this really a clinic?" read the "domain for sale" page and said no, so parked sites were wrongly skipped. It now runs only on working sites. The three parked clinics from the Nagpur search were moved back to "real problem found".
- Google's "cache lifetimes" fix now has a plain name: "Let phones keep files instead of downloading them every visit".
- Files: `lib/agent/process.ts`, `lib/pagespeed.ts`.

## The email introduces you properly, and slow sites get no link (27 Nov)

**What it does:** Every first email now opens with a real introduction: your full name, year, what you study, your city, why you're writing (from the goal you picked) and how you found them (you were looking at, say, clinics in Nagpur and checked their sites on your phone). For a slow website, the email explains the problem in plain words instead of sending a link: "it took about 15 seconds before the main content showed; Google's research says most people on phones leave after 3 seconds, so some visitors may give up before they see your phone number." No speed scores or megabytes. Only a business with a dead or for-sale site gets a link, to the new website that was made for them.

**Why:** Aarryan's feedback: the "What I can fix" page wasn't convincing, "1.9 seconds sooner" means nothing to an owner, and a cold email needs a proper introduction.

**Rule changes:** emails can now be up to 130 words (was 100) to fit the introduction, and the link rule is "at most one link" (was "exactly one").

**Files:** `lib/agent/email.ts` (intro, `plainFact`, no link for slow sites), `lib/pitch-rules.ts` and `mobile/lib/data/pitch_rules.dart` (130 words, at most one link), `mobile/lib/screens/pitch.dart` (the fixes card is now just for you; no link to copy for slow sites), `tests/core.test.mjs` (new test).

**How to test:** run `npm test`. In the app, open a slow-site draft and press Friendly for a fresh version: it should start with "I'm Aarryan Parakh, a 3rd year…" and have no link.

## Olostep site audit, script first (2 Dec)

**What it does:** Olostep now does most of the website checking, not just reading the home page. For one website it:
1. **Maps the site** (Olostep Maps): lists every page address, so we know how big the site is and where the contact, about and services pages are.
2. **Reads the home page** (Olostep Scrape): its text, a screenshot, and every link on it.
3. **Reads up to 3 key pages** (contact, about, services or appointments), picked from the map.
4. **Pulls contacts** with Olostep's ready-made extractors for emails and social links (Instagram, WhatsApp, Facebook...), plus anything plainly written on the pages.
5. **Pulls their real content** (Olostep structured read): services, hours, address, doctors, photos. This is for a preview built from their own material, not a template.
6. **Checks each link on the home page** still opens (a free plain request, no Olostep credit).

It then lists problems with evidence: dead site, "for sale" page, broken links, hard to contact, no HTTPS, an old © year, no page title. Hard problems are facts from these tools, never guesses from a model.

**Credits:** about 20 to 30 per site (map 1, each page 1, each extractor up to 5, the structured read 10). There's a budget per site (`--budget`, default 40) and every answer is saved in `.olostep-cache/`, so a second run costs nothing.

**Files:** `lib/site-audit.ts` (the engine), `scripts/olostep-audit.mjs` (runs it from the command line), `tests/site-audit.test.mjs` (4 tests with saved answers, no credits spent). `supabase/schema.sql` now also has the 21 Nov columns (phone, address, Google rating, website status) that the live database had.

**How to test:** put `OLOSTEP_API_KEY=...` in `.env.local`, then run `npm run audit -- kunalhospital.com`. Run `npm test` for the tests.

## The agent at work, live on the web (2 Dec)

**What it does:** The web Search screen now runs the agent. Pick a skill, a kind of business and a city, then press **Run the agent**. It picks the businesses and checks three at a time. Each business gets a card that fills in as the work happens: "Mapped 1,194 pages", "Read 3 more pages: contact, about, services", "Found an email and 3 social links", "Phone speed 31/100", along with Google's phone screenshot of their site. Then comes the verdict (Draft ready, Real problem, or Skipped with the reason). Counters at the top tick up for pages mapped, emails found, real problems and drafts ready.

**How:** The server now uses the Olostep audit (`lib/site-audit.ts`) instead of reading only the home page. Olostep's answers are saved in `fetch_cache` (keys start with `olo:`, and the whole audit with `audit:`). New Olostep calls only happen when `OLOSTEP_LIVE=on`, with at most `OLOSTEP_BUDGET` credits per site (default 40). Olostep's own problems (broken links, a certificate warning, no page title) join the skill pack's problems. Emails and phone numbers it finds on any page are saved as contacts. `/api/agent/company` sends one line per step when asked with `stream: true`. The phone app still gets the plain answer. The agent routes also accept the web app's sign-in cookie.

**Files:** `app/(app)/search/search-form.tsx` (the live screen), `lib/agent/olostep-audit.ts` (Olostep audit + cache on the server), `lib/agent/process.ts`, `lib/agent/auth.ts`, `app/api/agent/company/route.ts`, `lib/pagespeed.ts` (keeps Google's phone screenshot), `lib/site-audit.ts` (step events).

**How to test:** sign in on the web, open New search, pick "Clinics and hospitals" in Nagpur with 3 businesses, and press Run the agent.

## Olostep finds the businesses too (2 Dec)

**What it does:** When there aren't enough saved businesses for a search, the agent now asks **Olostep Search**, for example "physiotherapy clinics in Nagpur official website". It keeps only businesses' own websites, dropping directories like Justdial, Practo and IndiaMART and social networks, and it lists each website once. A test search for physiotherapy clinics in Nagpur found 14 real clinic sites for 15 credits. Crustdata is now only a backup (`CRUSTDATA_LIVE=on`). You can type any kind of business on the Search screen, not just pick from the list. The name from the search result is replaced by the name on the business's own site once Olostep has read it.

**Files:** `lib/olostep-find.ts` (new), `lib/agent/find.ts`, `lib/agent/process.ts` (real name), `app/(app)/search/search-form.tsx` (type anything).

**How to test:** with `OLOSTEP_LIVE=on`, search for "Physiotherapy clinics" in Nagpur with 3 businesses.

## "What Olostep read" on the pitch review (2 Dec)

**What it does:** The pitch review screen shows what Olostep learned about the business: how many pages the site has, which pages it read, the emails and social links it found, any broken links, and what they offer (their services as chips). Google's phone screenshot of their home page sits next to it. The old "Fix preview" card with placeholder numbers now only shows when a new website was actually made.

**Files:** `app/(app)/pitch/[id]/site-read.tsx` (new), `app/(app)/pitch/[id]/page.tsx`, `lib/agent/olostep-audit.ts` (`siteRead`).

## Easier setup questions (2 Dec)

**What changed:** Aarryan's feedback was that the setup felt too strict. Now:
- **City** is a dropdown of 30 Indian cities. **Somewhere else** lets you type any city and country.
- **Year** is a dropdown (1st year … Graduate, Working professional), and it's optional.
- **What are you looking for?** lets you pick several (freelance, internship and job together). They're saved as `freelance,internship`.
- **What can you do?** now has 8 skills in a two-column grid, and you can pick several: web, design, SEO, chatbots, content writing, social media, video editing, app development.
- **One line about you** is optional and has a **Say it** button. Speak, and the words appear in the box. It uses the browser's own speech recognition, so it's free and works in Chrome, Edge and Safari.
- **Show your best work** is optional ("Skip for now"). Projects can be added later in Profile.
- The Profile screen uses the same lists.

**Database:** the `goal` column used to allow only one choice. Run `alter table public.students drop constraint if exists students_goal_check;` once in the Supabase SQL Editor. Until then, only the first goal is saved.

**Files:** `lib/profile-options.ts` (new, all the lists), `components/voice-button.tsx` (new), `app/onboarding/onboarding-flow.tsx`, `app/(app)/profile/profile-form.tsx`, `app/(app)/profile/actions.ts`, `lib/agent/email.ts`, `lib/types.ts`, `supabase/schema.sql`.

## New look: "Route map" (2 Dec)

**What it does:** gives the whole app one bold, clear look that works on a laptop and a phone. White screens, near-black text, outlined cards, and one bright blue for buttons. The agent's checks are drawn like stops on a metro line: green when a check went fine, red when it found a problem, and a pulsing blue stop while it's still working. Yellow highlights the number that needs you (pitches to approve).

**Laptop:** a dark menu down the left, screens use the full width, the Leads stages wrap into a grid (no sideways scrolling), and the welcome screen shows a sample agent run on the right. Sign-in, setup and the tour sit in a centred card.
**Phone:** a top bar and a dark tab bar at the bottom, same as before.

**Files:** `app/globals.css` (colours, and the `.route` / `.stop` line styles), `app/layout.tsx` (Figtree font), `app/(app)/layout.tsx` and `components/app-nav.tsx` (menu and tabs), `components/ui/*` (buttons, cards), `app/welcome/page.tsx`, `app/(app)/search/search-form.tsx` (the route line in each business card), and small colour swaps in the other screens.

**How to test:** open the app on a laptop and on a phone. Go to New search and run the agent: each business card fills in as a line of green and red stops.

## Opportunity hub: Home, Opportunities, Tracker (3 Dec)

**What it does:** Pitchproof now has two ways to earn. **Opportunities** shows live internships, jobs, hackathons and competitions from Unstop, ranked for you, and each one says why it fits ("Uses your web development skill", "Online", "Closes in 2 days"). **Clients** is the agent that finds local businesses and pitches them (unchanged). **Home** shows what needs you today, and **Tracker** follows everything you saved or applied to, from Saved to Offer.

**How Unstop works:** Unstop's pages need a real browser, but its public listing feed returns plain data. Olostep fetches that feed for us (1 credit a page). Each page is saved for 6 hours in `fetch_cache` and shared by everyone, so the same page is never paid for twice in that time. If nothing can be fetched, the screens show a real snapshot from 3 Dec, labelled as an example.

**How matching works:** plain rules, no AI call, so it's instant and free (`lib/match.ts`). Your skills count most (in the title or role, then in the skills they ask for), then your interests, then your goals (internship, job, freelance → hackathons and competitions), online or your city, pay, and how many have applied. Closed listings never show.

**Files:** `lib/unstop.ts` (reads the feed), `lib/match.ts` (ranking and reasons), `lib/agent/opportunities.ts` (server: cache + ranking), `app/(app)/home`, `app/(app)/opportunities`, `app/(app)/tracker`, `components/opportunity/*`, `components/interests-field.tsx`, `scripts/unstop.mjs`.
**Database:** `students.interests` and a new `tracked_items` table (run `opportunity-hub.sql` once in Supabase).

**How to test:** `npm run unstop -- internships "web development" --skills web,design` prints the ranked list in the terminal. In the app, open Opportunities, pick a tab, search "react", open one, press Save, then check Tracker. Tests: `npm test` (the Unstop reader, the matching rules and the 6-hour cache).

## Faster screens, easier reading, Clients in one row (4 Dec)

**Faster:** Opportunities now loads every tab (For you, Internships, Jobs, Hackathons, Competitions) in one go, so switching tabs and opening a listing happens in the browser with no wait. When a saved Unstop page is older than 6 hours, the old one shows at once and a fresh copy is fetched in the background for next time (`lib/unstop.ts`, `after()` in `lib/agent/opportunities.ts`). The browser also keeps each screen for 2 minutes (`staleTimes` in `next.config.ts`) and menu links load ahead (`prefetch`).
**Easier to read:** thin grey card edges instead of thick black outlines, darker grey for small text, slightly bigger body text (`app/globals.css`, `components/ui/button.tsx`).
**Clients:** four lanes side by side on a laptop (Checked, Needs approval, Sent, Replied). "Opened" pitches sit in Sent with a tag; skipped businesses fold away underneath with the reason (`app/(app)/pipeline/page.tsx`).

## Check this company (Olostep Answers, 4 Dec)

**What it does:** on any opportunity, "Check this company" asks Olostep Answers to search the web and read pages about the company. It shows what they do, when they started, how big they are, where they're based, any warnings someone has reported (like asking interns for fees), and the pages it read, so you can check them yourself.
**Cost:** 20 Olostep credits a check, so a company is checked once and the answer is shared by everyone for 30 days (`fetch_cache`). A new check needs you signed in and `OLOSTEP_LIVE=on`. Signed-out visitors see a real saved check on the example "Webora" listing.
**Files:** `lib/company-check.ts`, `components/opportunity/company-check.tsx`, `checkCompanyAction` in `app/(app)/opportunities/actions.ts`, `scripts/company-check.mjs`, `lib/sample-company-checks.ts`.
**How to test:** `npm run check-company -- "Webora" "Frontend Web Developer Internship"` (20 credits the first time, free after). In the app, open an opportunity and press Check this company.

## Resume in Profile (4 Dec)

**What it does:** Profile now has a Resume tab. Rank your skills (#1 at the top, each marked Top, Good or Learning), add the roles you want next, then experience, projects, education and achievements. An **ATS check** (the software companies use to read resumes) ticks off 9 rules as you type: contact details, a short summary, 6+ skills, every point starting with an action word, at least one real number, one page. **Download PDF** prints a plain, one-column resume with standard headings, which ATS software reads best.
**Better matching:** once saved, Opportunities use your ranked skills. A listing asking for your #1 skill scores much higher than one asking for your #8, and it says so ("Asks for React, one of your top skills"). Listings with a role you want rank higher too. Your top skill is also used to search Unstop.
**Improve with AI:** Olostep reads your portfolio or GitHub link (1 credit, saved), then Gemini rewrites your points in ATS style and adds skills it found. It never adds a number that wasn't already in your resume or on your pages; any point that does is thrown away.
**Files:** `lib/resume.ts` (the resume shape, ATS rules, skill order), `app/(app)/profile/resume/*`, `components/profile-tabs.tsx`, `lib/match.ts` (skill priority), print styles at the end of `app/globals.css`.
**Database:** one new column, `students.resume` (run `resume.sql` once in Supabase).
**How to test:** `npm test` (ATS rules, skill priority in matching, company-check reading). In the app, open Profile > Resume, move a skill to the top, save, then open Opportunities.

## Handoff-style look (4 Dec)

**What it does:** Pitchproof now looks like Handoff. There's a warm off-white page with a dot grid behind everything, and the dots near your pointer light up. Boxes are see-through white with soft shadows, buttons are black, page titles are big and centred, and the text is the computer's own font. Green, amber and red only mean something: good, waiting or a problem. **Dark mode** follows your computer's setting, or the moon/sun switch in the top corner, and the choice is remembered.
**Menu:** the dark left sidebar is gone. On a laptop, the name sits top left, the light/dark switch, Settings and your account sit top right, and a floating pill menu sits on the right edge: Home, Explore, Clients, Tracker, Profile. On a phone, the same pill floats at the bottom.
**Files:** `app/globals.css` (all colours, light and dark, and the dot grid), `components/dot-field.tsx`, `components/theme-switch.tsx`, `components/app-nav.tsx`, `app/(app)/layout.tsx`, `app/layout.tsx` (picks light or dark before the page shows, so it doesn't flash), `components/page-header.tsx`, `components/ui/button.tsx` and `card.tsx`. The dot grid is new code (CSS dots plus a pointer-following light), not copied from Handoff.
**How to test:** open any screen and move the mouse to see the dots light up. Press the moon in the top corner for dark mode. On a phone, check that the bottom pill doesn't cover anything.

## Screen-by-screen layout (4 Dec)

**What it does:** every screen now follows the screen plan doc. What needs you comes first, each screen has one main button, and long piles of cards became lists.
- **Frame:** every title is left-aligned, with one line under it and the screen's main button on the right. On a laptop, a search box sits in the middle of the top bar (press `/` to jump into it); it opens Explore with your words. On a phone it's a search icon. The menu shows small amber numbers: on Home, how many things need you; on Clients, how many drafts wait for approval.
- **Home:** the greeting, then one plain sentence ("2 pitches to approve and 1 deadline this week. 15 strong matches, 2 saved, 4 applied.") instead of four number tiles. Two small buttons, Explore and Find businesses, replace the big cards at the bottom. Then **Needs you**: drafts to approve and saved listings closing within a week, most urgent first, as small cards with a Review or Apply button (later moved to Clients, see "Needs you as cards, on Clients" below). Top matches come last.
- **Explore:** the list on the left, the open listing on the right (wider now), with the search box in the header. "Check this company" sits right under Apply and Save. On a phone, Save and Apply stay at the bottom of the screen.
- **Clients:** Leads is one list grouped by stage, Needs approval first and Skipped folded away. On a laptop, a List / Board switch brings back the four lanes. On the pitch screen, the email stays in view on the right; on a phone it comes first and its buttons stay above the menu.
- **Tracker:** on a phone, stage chips and a list instead of swiping columns. Client pitches now live only in Clients, with one line pointing there.
- **Profile / Resume / Settings:** the Save bar stays at the bottom while you scroll the profile. Settings is plain grouped rows (App, Sending, Account), with the light/dark switch there too.
**Files:** `lib/needs-you.ts` (builds the Needs you list and the menu numbers), `components/needs-you-list.tsx`, `components/top-search.tsx`, `components/page-header.tsx`, `components/app-nav.tsx`, `app/(app)/layout.tsx`, `app/(app)/home/page.tsx`, `app/(app)/opportunities/page.tsx`, `components/opportunity/opp-browser.tsx` and `opp-detail.tsx`, `app/(app)/pipeline/page.tsx`, `app/(app)/pitch/[id]/*`, `app/(app)/tracker/page.tsx` and `phone-stages.tsx`, `app/(app)/settings/page.tsx`. `getLeads` and `getTracked` in `lib/data.ts` are now shared within one page load, so the menu numbers don't cost extra database calls. No new libraries, no database changes.
**How to test:** `npm test` (includes a Needs you test: drafts first, then deadlines by days left, nothing already closed or applied). In the app, open Home, tap the chips in Needs you, then press `/` on a laptop and search.

## Welcome page rewrite (4 Dec)

**What it does:** the first page for visitors keeps the split screen at the top: plain words on the left (who it's for, what it does, two buttons), and a dark panel on the right with an example of one run for a made-up clinic (what it read, the 9.1 s phone speed, and the draft email waiting for approval). Scroll down and the explanation is made of cards and small pictures instead of plain text:
- **Two ways to find work:** two cards, one for pitching local businesses (with example businesses and their problems) and one for Unstop listings (with fit scores).
- **How a pitch works:** six numbered steps on a line. On a laptop the heading stays still while the steps scroll past. Each step has a small picture: the search, what Olostep found, the speed result, a skipped business, the draft, the Approve button.
- **Limits it keeps to:** a dark strip of big numbers (0 sent without Approve, 15 a day, 2 follow-ups, 130 words).
- **Internships:** three tabs (rank your skills, check the company, track applications). Tapping one changes the picture next to it. The company check picture is the real saved check of Webora.
- **Questions:** fold-open answers, then a last "Try it with example data" box.

Cards fade up as they scroll into view (on browsers that support it; turned off for people who ask for less motion). All of it is built from scratch with Tailwind, no new libraries.
**Files:** `app/welcome/page.tsx`, `app/welcome/feature-tabs.tsx`, `.pp-reveal` in `app/globals.css`.
**How to test:** sign out (or open a private window) and go to the site's main address; scroll to the bottom and tap the three internship tabs. It should fit a phone without sideways scrolling.

## Needs you as cards, on Clients (4 Dec)

**What it does:** "Needs you" is a row of small cards at the top of the Clients screen (it's no longer on Home). Each card says what kind it is (a draft to approve, or how many days are left on a saved listing), the company, the problem or organiser, and one button (Review or Apply). On a laptop they sit three across; on a phone you swipe sideways. The filter chips only appear when there are both drafts and deadlines. The list below no longer repeats "Needs approval", and the number on the Clients menu button counts these cards. Home keeps one sentence ("2 pitches to approve…") that links to Clients.
**Files:** `components/needs-you-list.tsx`, `app/(app)/pipeline/page.tsx`, `app/(app)/home/page.tsx`, `app/(app)/layout.tsx` (menu number).
**How to test:** open Clients with example data; on a phone width, swipe the cards sideways. On Home, tap "2 pitches to approve".

## Clients and Internships side by side (4 Dec)

**What it does:** the app now says clearly that there are two ways to find work, and treats them equally.
- **Home** is two equal halves. Left, **Clients**: what's waiting (drafts to approve, replies), up to three businesses, and a **Find businesses** button. Right, **Internships**: your numbers (strong matches, saved, applied), your top three matches with their fit, and an **Explore internships** button. On a phone they stack, Clients first.
- **Menu:** Home, Clients, Internships, Tracker, Profile. "Explore" is now called **Internships**, and it sits next to Tracker because they belong together.
- **Find businesses for visitors:** if you're not signed in, the button says **Watch an example run** and plays a run with three made-up businesses: the same cards, steps and counters as a real run (two drafts ready, one skipped). On a phone the page scrolls down to the cards when a run starts.
- **Quieter "example" note:** the beige "Sample data" box on every screen is now one small grey line.
- **Pitch review in plain words:** "What we found on their site", "Measured" instead of "Hard evidence", no "Audit pitch" tag, and "Your fix" shows two speed bars (their site, your version) instead of grey placeholder boxes. Approve, Save and Skip sit on one row.
- **Smaller fixes:** the Settings back button says "Profile" (it said "Me"); example answers in Profile start with "e.g."; the made-up profile isn't greyed out; the extra "Find businesses" button on Clients is gone (it's a tab right below).

**Files:** `app/(app)/home/page.tsx`, `components/app-nav.tsx`, `app/(app)/search/page.tsx` and `search-form.tsx` (example run), `components/sample-note.tsx`, `app/(app)/pitch/[id]/page.tsx` and `email-editor.tsx`, `app/(app)/profile/profile-form.tsx`, `app/(app)/settings/page.tsx`, `app/(app)/opportunities/page.tsx`, `app/(app)/tracker/page.tsx`, `app/(app)/pipeline/page.tsx`.
**How to test:** sign out, open Home, then Clients > Find businesses and press **Watch an example run**. No new libraries, no database changes.

## Laptop layout: top tabs and overview (4 Dec)

**What it does:** the laptop look is rebuilt as a normal desktop app (layout "C"). The phone layout comes later.
- **Top bar:** the name on the left, then tabs (Overview, Clients, Internships, Tracker, Profile), then search, light/dark, settings and your account on the right. The floating pill menu is gone on laptops (phones keep it for now). The orange number on Clients counts drafts waiting for you.
- **Overview** (was Home): "Good afternoon" plus one sentence of what needs you, four big numbers (emails to approve, businesses that replied, strong internship matches, deadlines this week), then two boxes side by side: **Clients** (drafts first, each with Review or Open) and **Internships for you** (best fits first, with the fit ring).
- **Clients** is one table: Business, What we found, Status, and one button. Filters along the top (All, Needs you, Replied, Sent, Checked, Skipped). The old Needs you cards and the board are gone; "Needs you" is now a filter.
- **Same style everywhere:** flat white boxes with a thin border (no big shadows), the sub-tabs (Businesses / Find businesses / Results, About you / Resume, For you / Internships / Jobs…) are one rounded switch, and big numbers look the same on Overview, Results and a run.
- **Internships:** the list is rows inside one box; the open one has a dark bar on its left. The tabs sit above both columns so all five fit.
- **Tracker:** four bordered columns with the count on the right. **Profile:** "About you" and "Past projects" side by side. **Find businesses:** a "What the agent does" box (Find, Read, Measure, Draft) under the form until you start a run.

**Files:** `components/app-nav.tsx` (TopTabs), `app/(app)/layout.tsx`, `app/(app)/home/page.tsx`, `app/(app)/pipeline/page.tsx`, `components/clients-tabs.tsx`, `components/profile-tabs.tsx`, `components/opportunity/opp-browser.tsx` and `opp-row.tsx`, `app/(app)/tracker/page.tsx`, `app/(app)/results/page.tsx`, `app/(app)/search/search-form.tsx`, `app/(app)/profile/profile-form.tsx`, `app/globals.css` (flatter boxes), `components/ui/card.tsx`. Removed `components/needs-you-list.tsx`.
**How to test:** open the app on a laptop-width window and click through every tab, in light and dark. No new libraries, no database changes.

## New names, Clients inbox, Profile sections (4 Dec)

**What it does:**
- **Four tabs:** Home, Clients, Opportunities, Profile. "Overview" is called Home again. "Internships" is now **Opportunities**, because it also has jobs, hackathons and competitions. The orange number on Clients counts drafts to approve; the one on Opportunities counts saved listings that close in a few days.
- **Tracker moved inside Opportunities:** a switch under the title, **Browse** (the listings) and **My applications** (the Saved → Applied → Interview → Offer board). The address is still /tracker.
- **Clients is an inbox:** the businesses on the left (filters: Needs you, Replied, Sent, All), and the one you pick on the right: what we found, your fix, their page and the email with Approve, Save and Skip. You can go through every draft without leaving the page. "Full page" still opens the old review page (with what Olostep read). The line under the title shows emails sent, opened and replied, with a link to Results. Find businesses and Results now have a "← Clients" link at the top instead of sub-tabs.
- **Profile, one section at a time:** a menu on the left (About you, Skills and goals, Past projects, Resume, Settings) and the open section on the right with its Save button. The three form sections are one form, so switching between them keeps what you typed. Settings moved here, so the gear button in the top bar is gone.

**Files:** `components/app-nav.tsx`, `app/(app)/layout.tsx`, `components/opportunities-tabs.tsx` (new), `app/(app)/opportunities/page.tsx`, `app/(app)/tracker/page.tsx`, `app/(app)/pipeline/page.tsx` (inbox), `app/(app)/pitch/[id]/review.tsx` (new, shared by the inbox and the full page), `app/(app)/pitch/[id]/page.tsx`, `email-editor.tsx`, `components/clients-back.tsx` (new), `app/(app)/search/page.tsx`, `app/(app)/results/page.tsx`, `components/profile-nav.tsx` (new), `app/(app)/profile/page.tsx`, `profile-form.tsx`, `app/(app)/profile/resume/page.tsx`, `app/(app)/settings/page.tsx`, `app/(app)/home/page.tsx`. Removed `components/clients-tabs.tsx` and `components/profile-tabs.tsx`.
**How to test:** open Clients and click each business on the left; open Profile and click through the menu, type something in About you, switch to Skills and back (it's still there). No new libraries, no database changes.

## New look: "Proof sheet" (5 Dec)

**What it does:** Pitchproof gets its own look instead of sharing Handoff's. The idea: the app is about proof, so it looks like an audit marked with a yellow highlighter.
- **Plain white page.** The beige page and the dot grid behind every screen are gone (the dot grid is switched off with one line in `globals.css`, so it's easy to bring back).
- **Yellow highlighter = proof.** Real numbers that came from a tool (9.1 s, 28/100, 6.4 MB) get a yellow highlighter mark. Yellow is used for nothing else, so it always means "this was measured". The "Measured" label is yellow too.
- **Calmer problem boxes.** Measured problems are white boxes with a thin border instead of red boxes; opinions have a dashed border. Red is kept for real errors and the "their site today" speed bar.
- **New font: Manrope** (friendly but sharp, easy to read on phones). It comes through Next.js's built-in font loader, so it's not a new library.
- **Logo:** the name has a stroke of the highlighter under it.
- **Smaller corners and thin borders** so it feels precise, like a report. Dark mode gets the same look.

**Files:** `app/globals.css` (colours, corners, `--mark` colour, `.pp-mark` style, dot grid off), `app/layout.tsx` (Manrope, white phone status bar), `components/mark.tsx` (new: `Mark` and `Marked`, which puts the mark on every number in a sentence), `components/logo.tsx`, `app/(app)/pitch/[id]/review.tsx`, `app/(app)/pipeline/page.tsx`.
**How to test:** open Clients and pick Sunrise Dental Care: the numbers in "Slow on mobile" and the two speed bars have the yellow mark, "Dated look" (an opinion) does not. Switch to dark mode and check again. No new libraries, no database changes.

**Part 2, the same mark on every screen:** the problem line under each business on Home and in the Clients list is no longer red; its numbers get the yellow mark instead (for example "Takes [9.1 s] to open on a phone"). The Welcome page (the agent card and "It tests the site with real tools"), the live "Find businesses" run and the resume's "ATS check 9 of 9" get the mark too. The middle colour of the match ring is now grey, because the old pale yellow disappeared on white.
**More files:** `app/(app)/home/page.tsx`, `app/welcome/page.tsx`, `app/(app)/search/search-form.tsx`, `app/(app)/profile/resume/resume-editor.tsx`, `components/opportunity/opp-row.tsx`.

## Faster Clients and a new Home dashboard (5 Dec)

**What it does:**
- **Clients is instant.** Before, every click on Needs you, Replied, Sent or All (and on a business) asked the server again and showed a loading shimmer, which took 2–3 seconds. Now the page loads every business and every pitch once (all pitches in one trip to the database), and the filters and the business you pick switch in the browser straight away. The address bar still updates, so a refresh keeps your place.
- **Home is a dashboard.** After the greeting:
  - **To do today:** everything waiting on you (drafts to approve, saved opportunities closing soon), each with one button. If there's little to do, it shows two next steps: Find more businesses and Browse opportunities.
  - **Your pitches:** sent → opened their page → replied, as bars, with "See results".
  - **Profile % done:** a ring and the one next step (like LinkedIn's profile strength). The rules are in `lib/profile-strength.ts`.
  - Below: short previews of **Clients** (replies first) and **Best matches for you**.

**Files:** `components/clients-inbox.tsx` (new, the inbox that switches in the browser), `lib/stage-status.ts` (new, the stage labels shared by server and browser), `app/(app)/pipeline/page.tsx`, `lib/data.ts` (`getPitches`, many pitches in one trip), `app/(app)/home/page.tsx`, `lib/profile-strength.ts` (new).
**How to test:** open Clients and click Replied, Sent, All and different businesses: each switch should be immediate. Open Home and check the four parts. No new libraries, no database changes.

## Profile like LinkedIn, resume upload, Settings sections (5 Dec)

**What it does:**
- **Profile tabs:** Profile, Resume and Settings sit as tabs under the title (the old left menu is gone).
- **Profile page, like LinkedIn:** a header with a yellow cover band, your round photo (tap the camera to upload one; it goes to the `avatars` storage folder), your name, what you offer and where you are. Then **About** (your own words, as long as you like), **What you're looking for** (kind of work, what you offer businesses, optional topics) and **Projects**. Each part shows as finished text with an **Edit** button. A Save bar appears at the bottom as soon as something changes.
- **Projects:** a name, a description, a **live link** (Vercel or any site) and a **GitHub link**. Instead of an image, you pick one of our own icons (Website, Design, SEO, Chatbot, Writing, Social, Video, App); the icon also sets the project's type, which replaces the old drop-down.
- **Resume:** its own page with its own header. At the top: **Upload your resume (PDF)**. The PDF goes to your private `resumes` folder, Gemini reads it (Gemini reads PDFs itself, no new library) and fills in your summary, skills (in the resume's order), experience, projects and education. It only copies what's in the PDF. Nothing is saved until you check it and press Save.
- **Settings in sections:** Notifications (a business replies, new strong matches, deadlines; saved as you flip them), Appearance (Light, Dark or Device, plus install and tour), Sending, and Account (sign out, and **Delete my account and all my data**, which asks you to type DELETE first).

**Database (run once in the Supabase SQL Editor):** everything after "Resume uploads (5 Dec" in `supabase/schema.sql` (the same text is in `pitchproof-resume-storage.sql` next to the app folder): the private `resumes` folder, delete account also removing resumes, `portfolio_items.github_url`, and `students.notify`. Until then, the app still works: GitHub links and notification choices just aren't saved.

**Files:** `app/(app)/profile/profile-form.tsx` (rewritten), `app/(app)/profile/page.tsx`, `app/(app)/profile/actions.ts` (GitHub links), `components/profile-tabs.tsx` (new), `components/project-icon.tsx` (new), `app/(app)/profile/resume/page.tsx`, `resume-editor.tsx` (upload box), `resume/actions.ts` (`importResume`), `lib/gemini.ts` (can send a PDF with the prompt), `app/(app)/settings/page.tsx`, `settings/actions.ts` and `settings-controls.tsx` (new), `lib/types.ts`, `lib/data.ts`, `supabase/schema.sql`. Removed `components/profile-nav.tsx`.
**How to test:** sign in, open Profile: change your photo, edit About, add a project with an icon and both links, press Save, reload. Open Resume, upload a PDF resume, check the parts filled in, press Save. Open Settings and flip a notification, then reload.

## Clearer Opportunities, Clients and Find businesses; emails quote Google (5 Dec)

**What it does**
- **Opportunities** now opens with three numbered steps (pick a list, open one, save it) next to the search bar, so the first look says what to do. There's only one row of tabs (For you, Internships, Jobs, Hackathons, Competitions), across the full width, with the "picked for your skills" line underneath it. "My applications" is now a button in the top right instead of a second set of tabs; that screen has a back link to Opportunities.
- **Clients**: the numbers line under the title is gone (Results already shows it); a Results button sits next to Find businesses. The count on the Clients tab is black instead of amber.
- **Find businesses**: the form is stacked on the left (what you offer as three buttons instead of a drop-down, business type, city, how many), and the agent's work fills the right side.
- **Emails** start with what the student can fix, then quote Google's own phone test by name ("Google's phone speed test scores it 28 out of 100"), so the number is clearly Google's, not the student's opinion.
- **Settings** loads its sections behind a short loading placeholder, which Next.js needs to show the page quickly.

**Files**: `app/(app)/opportunities/page.tsx`, `components/opportunity/opp-browser.tsx`, `components/opportunities-tabs.tsx`, `app/(app)/tracker/page.tsx`, `app/(app)/pipeline/page.tsx`, `components/app-nav.tsx`, `app/(app)/search/page.tsx`, `app/(app)/search/search-form.tsx`, `lib/agent/email.ts`, `lib/sample-data.ts`, `app/(app)/settings/page.tsx`.

**How to test**: open Opportunities and switch tabs; open Clients and Find businesses, then press "Watch an example run". `npm test` still passes (17 tests).

## Faster Opportunities (5 Dec)

**What it does**: the title, the three steps and the search show straight away; only the list waits for the listings. The saved Unstop listings now come from the database in one trip instead of about ten, and the server keeps them in memory for 10 minutes (they're the same for everyone), so a repeat visit doesn't touch the database. The saved-count on "My applications" loads on its own.

**Files**: `app/(app)/opportunities/page.tsx`, `components/opportunity/opp-search.tsx` (new: the search box), `components/opportunities-tabs.tsx`, `lib/agent/opportunities.ts`, `lib/agent/cache.ts` (`readCacheMany`).

**How to test**: open Opportunities: the header and search appear at once and the list fills in. Search a word: the box keeps it.

## Phone and dark-mode fixes (5 Dec)

**What it does**
- **Phone tab bar**: it was laid out for five tabs but there are four, so the black pill was too narrow and "Opportunities" was cut off. It now has four equal slots.
- **Opportunities on phones**: the three intro steps sit in one row (titles only), so the search and the list come up sooner.
- **Company pages (`/p/...`) are always light**: they're a letter to a business owner. Before, an owner whose phone was in dark mode got a white page with pale, hard-to-read headings.

**Files**: `components/app-nav.tsx`, `app/(app)/opportunities/page.tsx`, `components/opportunity/opp-search.tsx`, `app/layout.tsx`.

**How to test**: open the app at a phone size and tap each tab; open `/p/sample` with your computer in dark mode.

## Buttons instead of drop-downs (5 Dec)

**What it does**
- **Resume > Skills**: how good you are at each skill is now one small button. Tap it to go Top, then Good, then Learning. Top is highlighted yellow, Learning has a dashed outline.
- **My applications**: each card has a button for the next step ("I applied", "Got an interview", "Got an offer") and a "Not going ahead" button that moves it to Closed. Closed cards have "Reopen". Offers show their stage instead of a button.

**Files**: `app/(app)/profile/resume/resume-editor.tsx`, `app/(app)/tracker/track-card.tsx`.

**How to test**: on Resume, tap a skill's level a few times. Signed in, save an opportunity and press "I applied": it moves to Applied.

## Brutalist style (5 Dec)

**What it does**: same ink, white and yellow as Proof sheet, but loud structure: square corners, thick ink outlines, hard offset shadows, uppercase titles with a thick rule under them, square uppercase labels in a monospace font, and buttons that press down into their shadow. Yellow still marks only tool-measured numbers. The company page (`/p/...`) gets the same boxes and buttons but stays light and easy to read.

**How it's switched on**: `data-style="brutal"` on `<html>` in `app/layout.tsx`. Delete that attribute to go back to Proof sheet. All corners now come from one setting (`--radius`), so the style squares everything in one place. The monospace font is the device's own (no new font downloaded).

**Files**: `app/globals.css` (the Brutalist rules at the end), `app/layout.tsx`, `app/p/layout.tsx`, `components/ui/button.tsx`, `components/ui/badge.tsx`, `components/page-header.tsx`, `components/app-nav.tsx`, plus corner-size renames across screens.

## Resume upload fixed (5 Dec)

**What was wrong**: the upload first saved the PDF into a Supabase storage folder (which only exists after running the resumes SQL), then a server action asked Gemini to read it. That could fail three ways: the folder missing, Vercel stopping the server action before Gemini finished (~20 seconds), or Gemini's retries running for minutes so the box sat on "Reading…".

**What it does now**: the PDF goes straight to `/api/resume/import`, which is allowed 60 seconds. It checks you're signed in and that the file really is a PDF under 4 MB, then Gemini reads it. Nothing is stored; the resume fills in and you press Save. Reading a PDF now gets at most about 50 seconds in all, then a clear "try again" message.

**Files**: `app/api/resume/import/route.ts` (new), `lib/resume-import.ts` (new, the Gemini reading, moved from the Resume actions), `app/(app)/profile/resume/resume-editor.tsx`, `app/(app)/profile/resume/actions.ts`, `lib/gemini.ts` (time cap when reading files).

**How to test**: signed in, open Profile > Resume and drop in a PDF resume. In about 20 seconds the skills, experience and projects fill in.

## Left side menus, clean page changes, nicer email and resume upload (5 Dec)

**What it does**
- **Brutalist is removed**: back to Proof sheet (white, ink, yellow only on measured numbers).
- **Clean page changes**: the old screen goes away at once and the new one fades in, so two screens never show blended together.
- **Left side menu** (`components/side-nav.tsx`): the main menu stays on top; each screen's own parts sit in a plain list on the left. Clients: Needs you, Replied, Sent, All. Opportunities: For you, Internships, Jobs, Hackathons, Competitions. Profile: Profile, Resume, Settings. On phones it's a row of tabs you scroll sideways.
- **Email draft** looks like an email being written: To and Subject lines, the message, then the pitch rules as small ticks, the personal line and the buttons. In Clients the email comes first, then the proof.
- **Resume**: Save resume, Download PDF and Improve with AI sit right under the resume preview. While a PDF is read, the box shows each step ("Finding your skills…") with a bar. Afterwards a pop-up says what was filled in (skills, jobs, projects, schools) with Save resume. Once a PDF has been read, the big upload box becomes a small "Upload a new resume" button.

**Files**: `app/globals.css`, `app/layout.tsx`, `components/side-nav.tsx` (new), `components/profile-tabs.tsx`, `components/clients-inbox.tsx`, `components/opportunity/opp-browser.tsx`, `app/(app)/pitch/[id]/email-editor.tsx`, `app/(app)/pitch/[id]/review.tsx`, `app/(app)/profile/resume/resume-editor.tsx`, `lib/resume.ts` (`importedAt`), `lib/resume-import.ts`, the Profile, Resume and Settings pages.

**How to test**: switch between Home, Clients and Opportunities (no blending); use the left menus; open a draft in Clients; signed in, upload a PDF on Resume and wait for the pop-up.

## Faster screens and a resume that saves itself (5 Dec)

**Faster screens**
- **Loading bar**: a thin blue bar runs along the top the moment you click any link, so a click always answers at once (`components/nav-progress.tsx`).
- **Home** no longer waits for the opportunity matches. The greeting, To do, pitches and profile show first; "Best matches" fills in on its own a moment later.
- **Unstop listings** are now also kept in Vercel's shared cache for 30 minutes (`'use cache: remote'` in `lib/agent/opportunities.ts`), so every copy of the server reuses them instead of each pulling the big listings out of the database.

**Resume**
- **Edited right on the page**: the resume looks like the real document. Click any line to change it. The order is top of the page (name, headline, email, phone, links), Summary, Skills, Experience, Projects, Education, Achievements. In points, Enter starts a new point and Backspace on an empty one removes it. Grey hints beside each heading only show on screen, never in the PDF.
- **Saves on its own**: about a second after you stop typing, it saves. The bar above says Saving… then Saved, or what went wrong with a Try again. There is no Save button.
- **Opportunities update by themselves**: each save re-ranks Opportunities and Home. When your skills or roles change, a small pop-up says "Saved. Opportunities now match React, Figma… first" with a link.
- **Upload and Improve with AI save straight away**, then a pop-up says what changed, that it's saved, and which skills Opportunities now match first.
- **Improve with AI is honest**: it's told exactly which ATS checks fail and which points need rewriting, and the action words the check accepts. Afterwards the check runs again and the pop-up says "8 of 9 pass (was 6)" and lists what's still yours to add (a phone number or a real measured number can't come from AI).

**Side menus, plainer**: the left menus on Clients, Opportunities and Profile are now bare text links beside a thin line; the open one is bold with a dark bit of line. No grey box, no icons (`components/side-nav.tsx`).

**Files**: `app/(app)/profile/resume/resume-editor.tsx`, `app/(app)/profile/resume/actions.ts`, `app/(app)/profile/resume/page.tsx`, `lib/resume.ts` (more action words, `ACTION_WORDS`), `app/api/resume/import/route.ts`, `app/(app)/home/page.tsx`, `app/(app)/layout.tsx`, `components/nav-progress.tsx` (new), `lib/agent/opportunities.ts`, `app/globals.css`.

**How to test**: signed in, open Profile > Resume, change a skill's order and wait a second: "Saved" shows and the pop-up names your top skills; open Opportunities and the order has changed. Press Improve with AI and read the pop-up's ATS count.

## Opportunities never wait for Olostep (5 Dec)

**What was wrong**: signed in, the For you list searches Unstop for your own words (your top skill, your interests). When one of those searches had never been read before, the screen waited for Olostep to read it live, which takes 10–90 seconds, so the page sat on grey boxes. Signed out it looked fine because the example profile's searches were already saved.

**What it does now**: the screen shows what's already saved straight away (the newest internships, jobs and so on, ranked for you) and reads any missing search in the background after the page is sent. Your next visit includes it. A search you type yourself still waits for fresh results, because you asked for it. Two visits at once never pay Olostep twice for the same page.

**Files**: `lib/unstop.ts` (`waitForNew`), `lib/agent/opportunities.ts`.

**How to test**: signed in, open Opportunities: the list shows in a second or two, not after a long wait.

**Saying when it's still tailoring (5 Dec)**: while your own searches are being read in the background, For you shows a box: "Tailoring For you to your skills. We're reading Unstop for "React", … It takes about a minute, and this page updates by itself." The page asks the server again every 20 seconds (for up to 2 minutes) and the box disappears once your listings arrive. If Unstop still hasn't answered after that, the box says so plainly. Home's Best matches shows a one-line note too, and the resume's "Saved" pop-ups say new listings can take about a minute. Files: `lib/agent/opportunities.ts` (`pending`), `components/opportunity/opp-browser.tsx` (`Tailoring`), `app/(app)/opportunities/page.tsx`, `app/(app)/home/page.tsx`, `app/(app)/profile/resume/resume-editor.tsx`.

## "Delete everything" works again (5 Dec)

**What was wrong:** pressing Delete forever in Settings showed "Direct deletion from storage tables is not allowed. Use the Storage API instead." The database function `delete_my_account()` removed your photo and resume files with a plain database delete, and Supabase now refuses that: files can only be deleted through its Storage API. Supabase also won't delete a sign-in that still owns files.

**What it does now:** the server first lists your files in the `avatars` and `resumes` buckets (your own folder only) and removes them through the Storage API, then deletes your sign-in with Supabase's admin tools. Deleting the sign-in deletes every row linked to you, the same as before. If removing files fails, nothing else is deleted and you can try again. The web app no longer calls `delete_my_account()` (only the old phone app did).

**Files:** `app/(app)/settings/actions.ts` (`deleteAccount`).
**How to test:** sign in with a test account, add a photo, then Profile > Settings > Delete my account, type DELETE, press Delete forever. You land on the welcome page, and the account, its rows and the photo are gone in Supabase. Needs `SUPABASE_SECRET_KEY` on the server (Vercel already has it). No new libraries, no database changes.

## Home shows what the agent did; Opportunities first; no example data once signed in (5 Dec)

**What it does:**
- **Home** is two rows of steps with real numbers, each ending in a black step with the one thing to do (the layout Aarryan picked from three pictures).
  - **Opportunities:** open listings read (Olostep read Unstop), the ones that fit you well (85% or more, plain rules, no AI), then the good fits that close within 3 days, else your best match.
  - **Clients:** businesses found (Olostep searched the web), websites read (Olostep), sites to fix (Google PageSpeed and site checks), emails drafted (Gemini), then emails waiting for your OK (else a reply, else emails waiting for an answer, else Find businesses).
  - The grey steps open Opportunities or Clients. "Finish setting up" sits on top until you've set up.
  - Faster: Home now asks the database for less (no results, no profile strength), and the Opportunities row loads on its own, so the Clients row shows straight away.
- **Menu order:** Home, Opportunities, Clients, Profile.
- **No example data once you're signed in:** Clients, Home and Results show your own businesses and real zeros, and Opportunities never shows example listings to a signed-in student. Visitors who aren't signed in still see the example data, so they can look around.

**Files:** `app/(app)/home/page.tsx`, `components/app-nav.tsx`, `lib/data.ts` (`getLeads`, `getResults`), `lib/agent/opportunities.ts` (`examples` option), `app/(app)/opportunities/page.tsx`.
**How to test:** sign in with an account that has no businesses: Home shows zeros and "Find businesses", Clients is empty, Results shows 0. Signed out, Home still shows the example numbers. No new libraries, no database changes.

## New logo, and a new setup after sign-in (5 Dec)

**Logo (option A, "highlighted check"):** a check drawn over a stroke of the yellow highlighter. In this look yellow means "measured", so the mark says "checked and proven". It's on the top bar next to the name, on Sign in (as the app icon), and on the phone home-screen icons. The launch splash plays it: the highlighter swipes across, the check draws on top, the name rises and gets its own highlighter stroke (about 1.5 seconds, once a visit, and still for anyone who turns off motion).

**Setup (onboarding):** after the first sign-in:
1. **Splash** with the logo animation (tap to skip).
2. **Intro**: three cards on what the app does (Opportunities, Clients, you stay in charge).
3. **Eight questions**, one a screen. Every screen has **Skip for now**; **Next** lights up once something is picked or typed.
   - **Name.**
   - **What do you do?** About 40 fields in six groups (Software, Design and media, Marketing and writing, Business, Engineering, More fields), with tabs, a search box, and **Add your own** for anything not listed. Up to 6.
   - **What are you looking for?** Freelance work, an internship, a job.
   - **Where are you based?** Popular cities as chips, a search box, and "Use …" for any city in the world. No drop-down.
   - **Where are you in your studies?** Big buttons (1st year … Not a student).
   - **What are you into?** Topic tiles with icons, plus your own. Up to 8.
   - **Describe yourself in one line.** Up to three sentences built from your answers (plain rules, no AI), pick one and edit it, or say it.
   - **Show your best work.** Paste a link; the app guesses the name and the kind of work from the link (GitHub is Code, Behance is Design, YouTube is Video, and so on). Or add one without a link.
4. **Finish** saves it all to your Profile and opens the tour.

**How the new fields work with the agent:** they are saved in the same place as before (`students.skill_types`), so no database change. Matching knows the words for each new field (Backend matches "Node", "Django", "API" and so on), and anything typed under Add your own is matched and searched as typed. For businesses, Full stack, Frontend and Backend use the web checks, Graphic design uses the design checks, Digital marketing uses SEO, and AI uses chatbots. Profile keeps every field you picked.

**Files:** `components/logo.tsx`, `components/splash.tsx`, `app/globals.css` (logo animation), `app/icon.svg`, `app/apple-icon.png`, `public/icon-*.png`, `app/onboarding/onboarding-flow.tsx`, `app/onboarding/pickers.tsx`, `lib/profile-options.ts` (fields, topics, bio ideas), `lib/match.ts`, `lib/skill-packs/index.ts`, `components/project-icon.tsx` (Code, Data, Research, Engineering, Other), `app/(app)/profile/profile-form.tsx`, `tests/setup.test.mjs`.
**How to test:** sign in with a new account. Watch the splash, read the intro, then try Skip for now on each screen and Next after picking. Search "nursing" on What do you do? and add it. Finish, then open Profile: your fields, city, year, topics, line and projects are there. `npm test` runs 3 new tests (new fields match listings, typed fields are searched as typed, bio ideas use only your answers). No new libraries, no database changes.

## Setup changes: first three questions needed, "I'm a…" tiles with Student, three tabs (5 Dec)

**What changed, after Aarryan's feedback:**
- **Name, What do you do? and What are you looking for?** can't be skipped any more (no "Skip for now" on them). The other five questions still can be.
- **What do you do?** now starts with big "I'm a…" tiles: Student, Developer, Designer or creator, Marketer or writer, Business or finance, Engineer, Something else. Picking a tile opens a short card under it with the kinds that fit (optional): Student asks "What are you studying?" (Computer science, Mechanical, Commerce, Law and so on), Developer asks "What do you build?" (Websites, Full stack, Backend, AI…). Something else lists Law, Healthcare, Teaching, Research, Architecture, Biotech, plus **Add your own**. Up to 8 in total.
- **Menu:** the top tabs are now Home, Opportunities and Clients. Profile opens from the round photo (or first letter) on the right, which gets a ring while you're on Profile or Settings.

**How it works with the agent:** the tiles are saved like any other field (`students.skill_types`). Developer counts as web work, Designer as design, Marketer as SEO for finding businesses. Student on its own adds no search words; what you study does (Computer science adds "software", "developer" and so on).

**Files:** `lib/profile-options.ts` (the groups), `app/onboarding/pickers.tsx`, `app/onboarding/onboarding-flow.tsx`, `lib/match.ts`, `lib/skill-packs/index.ts`, `components/app-nav.tsx`, `app/(app)/layout.tsx`.
**How to test:** sign in with a new account. On the first three questions there's only Next, and it stays grey until you type or pick. Tap Student and Developer: two cards open. Open Profile from the round photo on the right. No new libraries, no database changes.

## Why screens were slow, and the fix (5 Dec)

**The cause:** the database (Supabase) is in Sydney, but the app's server ran in Mumbai. Every screen asks the database 3 to 6 questions, and each one crossed the ocean and back (about 0.15 s each way). On top of that, a sign-in check ran before every page as its own step, adding about 0.2 s more.

**The fix:**
1. **The server now runs in Sydney** (`vercel.json`, region `syd1`), next to the database. Measured: each database question went from a long trip to about 0.02 to 0.03 s; all of a screen's server work is about 0.1 s. You still have one trip from India to Sydney per screen, which can't be avoided without moving the database.
2. **The sign-in check runs about once an hour instead of before every page.** After a check it leaves a small cookie (`pp-fresh`) that lasts until 5 minutes before the sign-in token runs out. While it's there, pages skip the check and the page's frame shows straight away. When it's gone, the check runs once and renews the token, so you stay signed in. The home address `/` and sign-in links still always run it.

**Files:** `vercel.json`, `proxy.ts`.
**How to test:** open the app signed in and switch tabs. In the browser's Network panel, page requests no longer wait about 0.2 s before starting to arrive. Sign out and in again: still works. Leave the app open for over an hour and come back: you're still signed in.


## Moving to Mumbai (7 Dec)

**What it does:** the database and the app's server now both sit in Mumbai, close to the people using the app, instead of in Sydney. Each screen saves one long India-Sydney trip (about 0.4 s down to about 0.15 s on first visit).

**How the move works:** a new, empty Supabase project is made in Mumbai. The script `move-to-mumbai.sh` (in project files, `pitchproof-mumbai-move/`) copies the tables, every row, the sign-in accounts (Google and email), the file stores with their rules and the files themselves. Sydney is only read, so it stays as a backup. Then Vercel's three Supabase settings are pointed at Mumbai and `vercel.json` switches the server to `bom1` (Mumbai). Everyone has to sign in once more after the switch, because sign-ins belong to a project.

**Files:** `vercel.json`.
**How to test:** sign in with Google and with an email link, open Profile (photo and resume are there), open Clients (your businesses are there), and check Gmail is still connected. Screens should feel quicker.

## Resume: read-only page, separate Edit page, faster upload (5 Dec)

**What changed, after Aarryan's feedback:**
- **Profile > Resume** now shows the resume the way it prints, like a real resume: plain text, skills as a list ("React, Next.js, Figma…", then "Learning: …"), no boxes to type in. **Upload your resume (PDF)** stays first. **Download PDF** and **Improve with AI** sit under the resume. The ATS check stays beside it (under it on phones). If a part is empty, a grey line under the page says which.
- **Edit** opens a new page, **Profile > Resume > Edit** (`/profile/resume/edit`), with the whole resume editable in place (the old editor). Changes still save on their own; **Done** saves anything left and goes back to the resume.
- **Upload fixed.** It was slow, not broken: the main Gemini model took about 45 seconds on a one-page PDF (measured on the preview), close to the server's 60-second limit, so a longer resume ran out of time. Resumes are now read with Gemini Flash-Lite first (copying a resume into fields needs no deep thinking): about 5 seconds for the same PDF. If Lite is busy, the main model is tried next. Each try now gets 25 seconds. The answer carries a `Server-Timing` header with which model answered and how long it took (no content).
- **First save before setup is finished** used to fail ("Save your profile first"). It now creates the profile row, using the name from the Google sign-in.
- **Opportunities start right after the upload.** When a save changes the skills or wanted roles, the server starts reading Unstop for the new search words straight away (after the save answers, so it doesn't slow it down). Opportunities then checks for them after 4 seconds instead of 20. Only pages never read before cost Olostep credits.

**Files:** `app/(app)/profile/resume/page.tsx`, `resume-view.tsx` (new), `resume-parts.tsx` (new: saving, ATS check, the printed layout), `resume-editor.tsx`, `edit/page.tsx` (new), `load.ts` (new), `actions.ts`, `lib/gemini.ts`, `lib/resume-import.ts`, `app/api/resume/import/route.ts`, `components/opportunity/opp-browser.tsx`.
**How to test:** open Profile > Resume. Upload a PDF: the steps show, then the resume fills in within about 5 to 10 seconds. Press Edit, change a line, press Done: you're back on the resume with the change. Then open Opportunities: For you uses the new skills, or says it's tailoring and updates by itself. No new libraries, no database changes.
**Files:** `app/(app)/pipeline/page.tsx` (Clients), `app/(app)/tracker/applications.tsx` (new: stage tabs, cards and step buttons), `app/(app)/tracker/page.tsx`, `app/(app)/tracker/track-card.tsx` and `phone-stages.tsx` (removed), `lib/opportunity-format.ts`, `app/(app)/home/page.tsx`, `components/profile-reader.tsx` (new: the link box, the PDF drop zone and "Is this you?", shared by setup and Profile), `app/onboarding/onboarding-flow.tsx`, `app/(app)/profile/profile-form.tsx`, `components/profile-nav.tsx`, `app/(app)/settings/page.tsx`, `app/(app)/pitch/[id]/review.tsx`, `app/(app)/search/search-form.tsx`, `app/(app)/results/page.tsx`, `components/app-nav.tsx`, `components/ui/card.tsx`, `app/(app)/layout.tsx`.
**How to test:** open each tab signed out to see the example data. On My applications, open a saved listing and press Interview: it moves to the Interview tab. Signed in, open Profile, press "Fill from a link or resume", paste your GitHub link, press Use this, then Save changes (reading a link needs OLOSTEP_LIVE=on). `npm test` still passes all 22 checks. No new libraries, no database changes.

## Joined hackathons (Brief2Proof) and Pip, the assistant (5 Dec)

**What it does:**
- **Join a hackathon or competition.** Open one in Browse and press **Join and read the brief**. It moves to My applications as Applied, and gets its own page under the new **Joined** tab (Opportunities > Browse / My applications / Joined).
- **The brief becomes a checklist.** The first time you open it, Olostep reads the full listing on Unstop (1 credit, saved for good) and Gemini pulls out what the entry must include ("To hand in"), the rules, how it's judged, and the key dates. Each requirement must quote the brief's own words; if the quote isn't really in the brief, the requirement is dropped. If Unstop's listing is thin, add the rules page link or the brief PDF and press **Read it**; your own requirements, ticks and owners are kept.
- **The dashboard.** Requirements on the left as cards (filter tabs All / To hand in / Rules / Judging). Tick one when it's done, open it to see the brief's words and give it to a teammate. On the right: a ring with how many are done, the dates, the team, and the check.
- **Team.** Add teammates by name and role. **Copy team link** gives a private page (`/team/<link>`) where teammates see the same dashboard without signing in (read-only, hidden from search engines). **New link** turns the old one off.
- **Check your entry.** Paste up to three links (GitHub, live app, anything else; Olostep reads each, 1 credit, saved) and/or a PDF (Gemini writes out its text). Every requirement gets **Shown**, **Missing**, **Conflicts** or **Not sure**, with the exact words that prove it. The same rule: a "Shown" or "Conflicts" whose quote isn't really in your submission becomes "Not sure".
- **Pip**, the cute assistant, sits in the corner of every student screen. Press it, then type or press the mic and talk. Pip answers in a short reply, out loud (a Gemini voice, played a little higher; the browser's voice if Gemini's speech allowance is used up; a speaker button mutes it), and can show a button to the right screen. On a joined event it can suggest changes (add a requirement, tick one, give one to a teammate, add a teammate) as a card with tick boxes. **Nothing changes until you press Approve**, and approved changes go through the same rules as the screen. Pip only talks with signed-in students, to save the free Gemini allowance. Pip's look and code are new for Pitchproof (the idea comes from Handoff).
- Signed out, Joined shows a made-up example (Campus Build Sprint) so anyone can see how it works.

**Files:** `lib/brief2proof.ts` (new: the prompts, the answer shapes, the "quotes must be real" checks, the team and checklist rules), `lib/brief2proof-server.ts` (new: Olostep and Gemini calls), `lib/joined.ts` (new: loading and saving a joined event, the team page), `lib/sample-kit.ts` (new: the example), `app/(app)/joined/` (new: list, event page, actions), `components/joined/bits.tsx`, `components/opportunity/join-panel.tsx`, `app/team/[token]/page.tsx` (new), `lib/pip.ts`, `lib/pip-server.ts`, `app/api/pip/route.ts`, `components/pip/` (new: Pip), `components/opportunities-tabs.tsx`, `components/opportunity/opp-detail.tsx`, `app/(app)/layout.tsx`, `app/globals.css` (Pip's moves), `supabase/schema.sql`, `tests/brief2proof.test.mjs` (new).
**How to test:** signed out, open Opportunities > Joined and the example event, and open the team page at `/team/example`. Signed in: run `pitchproof-sql/brief2proof.sql` in Supabase once, open a hackathon, press Join, wait for the checklist, add a teammate, paste your GitHub link and press Check. Press Pip and ask "what should I do first?". Reading a new Unstop listing or link needs OLOSTEP_LIVE=on; everything else needs only GEMINI_API_KEY. `npm test` runs 7 new checks. **Database change:** one new column (`tracked_items.kit`). No new libraries. Optional settings: `PIP_VOICE` (default Leda) and `PIP_TTS_MODEL`.

## Pip's tips: a small assistant that speaks up (5 Dec)

**What it does:** Pip now tells you things on its own. A red number on Pip shows new tips; every two hours at most, Pip pops up a bubble with the best new one; open Pip to see them all at the top of its panel, each with one button. Tips:
- client emails waiting for your OK (Clients)
- a joined hackathon with a date in the next 5 days and things still open
- new hackathons and competitions posted in the last 2 days that fit you 60% or more
- a good internship or job (70%+) that closes within 3 days
- skills a joined hackathon asks for that aren't on your profile
- skills that 3 or more of your best matches ask for that you haven't listed
Pip also knows its tips when you chat, so "anything new for me?" works. Tips use only what Pitchproof already read (the same saved Unstop pages as Opportunities, your joined events and drafts), so they cost no extra Olostep or Gemini calls. Listings you already saved don't show up.
**Files:** `lib/pip-tips.ts` (new: the rules), `lib/pip-server.ts`, `app/api/pip/route.ts` (`?tips=1`), `components/pip/pip.tsx` (badge, bubble, tip cards), `tests/pip-tips.test.mjs` (new).
**How to test:** signed in with a profile, open any screen and wait a few seconds for Pip's bubble, or press Pip. `npm test` runs 2 new checks.

## Pip, round 2: Handoff's Pip, voices, notices, learning tips, full tour (5 Dec)
- **What it does:** Pip now looks and moves like Handoff's Pip. It reacts differently each time you hover (jump, smile, wink, wave, look around, hum), and when idle it looks around, winks or gets sleepy. You can pick one of three voices (Puck, Laomedeia, Achernar) with the sound-wave button in its panel; its mouth moves with the sound. When something you started finishes (resume read, resume improved, brief read, entry checked, businesses checked), Pip pops up with it on whatever screen you are on. Skill tips now lead with "Where can I learn it?" (YouTube, freeCodeCamp and Coursera searches) and "I know it, add to my profile" comes second. The tour has 18 stops, including every Opportunities tab, Joined, the four parts of a Brief2Proof screen, Results, Resume and Settings. "Join and read the brief" now shows clear steps while it works.
- **Files:** components/pip/pip-figure.tsx, components/pip/voice.ts, components/pip/pip.tsx, lib/pip-notice.ts, lib/pip.ts (VOICES, TOUR), lib/pip-tips.ts (learnLinks), public/pip/*-intro.mp3, components/opportunity/join-panel.tsx, the screens that send notices.
- **How to test:** hover Pip a few times; open it and press the sound-wave button to try voices; upload a resume, go to Home while it reads, and Pip pops up when it's done; open /tour.

## Opportunities pills, a standard resume, and Profile filled from the resume (5 Dec, night)

- **Opportunities:** back to pills across the top, as before. First row: **Browse** and **My applications** (with its count). Second row, under Browse: **For you, Internships, Jobs, Hackathons, Competitions**, each with how many it holds. The search box sits on the right of the title. The "Pick a list, open one, save it" box is gone. My applications shows the same first row, so you can switch back. Files: `components/opportunities-tabs.tsx`, `components/opportunity/opp-browser.tsx`, `app/(app)/opportunities/page.tsx`, `app/(app)/tracker/page.tsx`.
- **Resume layout:** the standard one-column layout recruiters and ATS software expect: name and contact line centred, headings with a rule, each entry with the place in bold, dates on the right and the role in italics under it. Students (studies still in progress) get Education first, then Experience, Projects, Skills; others get Experience first. File: `app/(app)/profile/resume/resume-parts.tsx` (`ResumeSheet`).
- **Upload box:** the first time, it's at the top. Once a PDF has been read, "Upload a newer resume" sits under the ATS check.
- **Profile from the resume:** after an upload, the Profile is filled from it, only where it's empty: About (the summary's first sentence), City, What you're looking for (internship, job or freelance, when the resume says so), and the resume's projects as Best work (up to 6). Nothing you wrote yourself is overwritten. The pop-up after the upload says what was added. Files: `lib/profile-from-resume.ts` (new), `app/(app)/profile/resume/actions.ts`, `lib/resume-import.ts` (now also reads the roles you say you want).

**How to test:** upload a resume PDF on Profile > Resume, then open Profile: About, City and projects are filled where they were empty. No new libraries, no database changes.

## Clients and Home, redesigned top (5 Dec)

**What it does**
- **Clients with no businesses yet** shows a different page: "Find your first clients", with the search form in the middle and the agent's five steps (Find, Measure, Fix, Draft, You approve) drawn underneath. After a run, "See your clients" reloads the page and the normal inbox appears.
- **Type of business** is now a proper drop-down: about 55 kinds of business in 10 groups (Health, Food and stays, Education…). You can search it, or type your own and pick "Search for …". Olostep searches the web for whatever is picked.
- **What you offer** has 8 options and you can pick more than one. Each option uses one of the agent's skill packs (web, design, SEO, chatbot), and the line under the options says what the agent will check.
- **Find businesses** shows "What the agent does" as a picture: the five steps down a line, each with a small example (for example "9.1 s to open").
- **Home** starts with two spotlight cards: your best opportunity today, and the email that's ready to send (or the next thing to do for clients). "What your agent did" (the two rows of numbers) sits below and can be hidden; the device remembers that choice.

**Files**: `app/(app)/pipeline/page.tsx`, `app/(app)/search/search-form.tsx`, `components/business-type-picker.tsx`, `lib/business-types.ts`, `app/(app)/home/page.tsx`, `components/fold.tsx`.

**How to test**: sign in with an account that has no businesses and open Clients. Open the Type of business drop-down and type "den". On Home, press Hide next to "What your agent did", then reload: it stays hidden.

## Connect Gmail and sending on Approve (5 Dec)

**What it does**: Settings > Sending > Gmail has a **Connect Gmail** button. Google asks you to allow Pitchproof to "send email on your behalf" (only sending; it can't read your inbox). After that, pressing **Approve and send** on a pitch sends it from your own Gmail, so replies land in your inbox. Pitches you approved before connecting get a **Send now** button.

**Safety**
- Nothing sends without Approve (or Send now).
- At most 15 new pitches a day (India time).
- A pitch can't be sent twice, even with a double press.
- **Test mode**: unless `GMAIL_LIVE=on`, every email goes to *your own* Gmail with "[Test, would go to …]" in the subject. Turn it on only when you're ready to write to real businesses.
- The Google token is locked (encrypted) with `GMAIL_TOKEN_KEY` before it's saved, and only the server can read the `gmail_accounts` table.

**Files**: `lib/gmail.ts` (Google sign-in, saving, sending), `lib/gmail-mime.ts` (builds the email), `app/api/gmail/connect` and `app/api/gmail/callback` (the trip to Google and back), `app/(app)/pitch/[id]/actions.ts` (send on Approve), `app/(app)/settings/*` (the button), `proxy.ts` (leaves Google's answer alone), `supabase/schema.sql` (the `gmail_accounts` table), `tests/gmail.test.mjs`.

**How to test**: set the Google keys and `GMAIL_TOKEN_KEY`, run the `gmail_accounts` SQL, press Connect Gmail in Settings, then approve a draft. With test mode on, the email arrives in your own inbox.

## Fixes from Aarryan's screenshots (5 Dec, night)

- **Clients drop-downs**: "Type of business" and "City" use one shared searchable drop-down (`components/combo-picker.tsx`). It now sits above the content below it, so nothing shows through. City only takes real cities from `lib/cities.ts`, so a typo can't waste a search. "How many businesses" is a row of number pills (3, 6, 10, 15, 20).
- **How it works** (`components/how-it-works.tsx`): under the search box on an empty Clients page, five steps you scroll through. Each step has a short explanation and a small example picture, and slides up as it comes into view.
- **My applications**: three plain stages: Saved, Applied, Selected, each with a one-line description. "Got an interview" is gone. Older cards marked as interview show under Applied.
- **Opportunities**: the For you / Internships / Jobs… pills have a proper border that can't be cut off.
- **Resume**: the "Upload a newer resume" card stacks properly in the side column.
- **Profile from resume**: a new resume now updates About, city, what you're looking for, what you offer (from your skills) and projects. Profile also has an **Update from resume** button.
- **Settings > Gmail**: the button is on the right and the note sits under the description.

## Pip's intro, the flying tour and the notebook grid (5 Dec)
- **Intro:** the first time someone opens the welcome page, the screen goes black. Pip flies through space (stars at three depths, a faint nebula), crash-lands on the page with a shake, a flash and dust, says hello, shows the problem, and then the page lights up white with what Pitchproof does. "Start with sound" plays sound effects made in the browser (hum, whoosh, crash, boing, pops, shimmer) and Pip's voice. The voice clips come from /api/pip/intro, one per fixed line, and Vercel caches them, so Gemini is asked once per line rather than once per visitor. Browsers block sound until a tap, which is why there's a Start button. "Watch Pip's intro" in the welcome page header plays it again. Files: components/pip/pip-intro.tsx, components/pip/intro-sound.ts, app/api/pip/intro/route.ts, INTRO_LINES in lib/pip.ts, the "Pip's intro" CSS in globals.css.
- **Tour:** the page dims except the part being explained, and Pip flies to it in an arc and explains it in a card beside it (components/pip/tour-flyer.tsx; each stop's `at` in TOUR names the part).
- **Grid:** a faint squared-notebook grid behind every screen that darkens around the pointer (the .dot-field CSS).
- **Test:** open /welcome?intro=1, then /tour.
## Home stats band and the big top-bar menus (5 Dec, late)

- **Stats band** (`components/stats-band.tsx`): "What your agent did" on Home is now two bands: Opportunities read for you, and Clients the agent checked. Each has four big numbers split by thin lines. The numbers count up when the band comes into view, and each has a tiny picture of the real data under it: listings by kind, how well they fit, deadlines over the next two weeks, your best match, and one dot per business for each step. Nothing in it is made up.
- **Top-bar menus** (`components/app-nav.tsx`, laptop only): pointing at Opportunities or Clients drops a large menu under the bar, inspired by rh.design: the main places as big words, shortcuts in small columns, and one highlighted card (Brief2Proof, or "proof first"). Clicking the tab still opens the page. Escape or moving away closes it.

**How to test**: open Home on a laptop and scroll to "What your agent did": the numbers count up. Point at Opportunities in the top bar.

## Scroll motion inside the app (5 Dec, late)

Ideas from taikisato.com, erdoslab.org and rh.design, with our own code (`components/scroll-fx.tsx`):
- **Headings come into focus**: every screen's title (and the big headings on Home and Clients) appears word by word from a soft blur. Some headings have a grey second half, like "From a city to a sent email, *in five steps.*"
- **A sentence that fills as you scroll**: on the empty Clients page, a big sentence about what Pitchproof does starts faint and fills in word by word as you scroll past it.
- **Step story with a sticky picture** (`components/how-it-works.tsx`, laptops): the five steps scroll on the left while the picture of the step you're reading stays on the right. It changes as you go (the new one opens up from below), with a big step number and a thin line that fills beside the steps. On phones, each step simply has its picture under it.
- **A closing panel**: a dark panel that opens out as it comes in ("Nothing is sent until you press Approve.") with a button back up to the form.
- **Home**: the two cards at the top open up from their bottom edge, and the stats band titles come into focus as you reach them.
- People who ask their phone or laptop for less motion get everything still.

**How to test**: on a laptop, open Clients with no businesses yet and scroll slowly down. Open any other tab to see its title come into focus.

## Welcome page scroll transitions and the new intro (6 Dec)

- **Scroll story on the welcome page** (components/landing/scroll-story.tsx, "Scroll story" in globals.css): after the top section come three scenes that move as you scroll. (1) A dark screen stays put while its words light up one by one. (2) Two columns of cards slide past each other in opposite directions around "Pitchproof gives you the first chance". (3) A track slides sideways through Opportunities, Brief2Proof and Clients while Pip rides a line along the bottom. Each scene gets `--p` (how far through it you are) from a small scroll listener, and the CSS does the rest.

- **Different transitions as you scroll** (components/landing/landing-fx.tsx, "Welcome page scroll transitions" in globals.css). The old scroll story is gone. The page now has several kinds of motion, in the spirit of taikisato.com: the top section stays put while the next part slides up over it like a sheet of paper (StackedHero); huge words slide sideways as you scroll (BigLine); section headings rise word by word from behind a line (MaskTitle); cards are uncovered from the bottom up (Wipe); the dark "Limits" box opens like a curtain. People who ask their device for less motion see everything still.
- **Pip's intro starts by itself** on the first visit (components/pip/pip-intro.tsx). There's no "Start" button now. Pip flies through stars past planets, comes down, and lands with a few bumps, then explains the problem and the fix. Tap anywhere once to turn on sound (browsers block sound until you tap). Pip only uses its small, cute Gemini voice now; if that voice can't load, Pip stays quiet and shows the words instead of using the robot browser voice.
- **Test:** open /welcome?intro=1 to watch the intro again, or press "Watch Pip's intro" at the top. Scroll the page slowly to see each transition.

## Readable Home stats, and a different transition in each place (6 Dec, early)

- **Live preview fix**: Vercel was reusing Turbopack's saved build work and kept serving an old `globals.css`, so the new animations never reached the preview. `next.config.ts` now turns that saved work off (`turbopackFileSystemCacheForBuild/ForDev: false`), so every build reads the CSS fresh.
- **Home stats** (`components/stats-band.tsx`): the title has one plain sentence under it. Each column has its number, what it means, which tool did it, and a small breakdown where every bar has its own label and number (for example Internships 15, Jobs 0). The best-match bar shows where a good fit starts (70%). In Clients, arrows between the columns show that each step works on the businesses from the step before. On phones, the number sits beside its words.
- **A different transition in each place** (CSS in `globals.css`, ideas from Aarryan's reference sites, our own code):
  - Side menu (Clients, Profile): a short dark marker slides along the line to the open item, and labels nudge right when you point at them.
  - Clients list: when you change Needs you / Replied / Sent / All, the rows wipe in from the left one after another.
  - The open business, and the open listing on Opportunities: swaps in from a soft blur.
  - Measured numbers there: the yellow highlighter is drawn across them like a pen.
  - Opportunities list: each row rises out of a mask.
  - My applications: cards are dealt in, tipping forward into place.
  - Results: the four numbers count up.

**How to test**: open Clients and switch between Needs you and All, then pick another business. Open Opportunities and My applications.

## Pip's spotlight tour (6 Dec)

- **Asks first.** After setup, Pip shows a small "Want a quick tour?" card with "Show me around" and "Not now". Nothing starts by itself. ("Show me around" at the end of the intro, and Settings > Replay the tour, start it straight away because you asked.)
- **One feature at a time** (components/pip/tour-flyer.tsx, steps in `TOUR` in lib/pip.ts). The page goes dark and slightly blurred, except the one feature being explained, which gets a glowing yellow box. Pip sits on a card beside it. The card goes below, above or beside the feature so it never covers it. Nothing moves on until you press Next. If a screen is still loading, the box sits on the title and then moves to the feature once it appears.
- **Pip speaks each line once.** Every stop's voice clip comes from /api/pip/tour. It's made by Gemini the first time only and then saved in Supabase Storage (bucket `pip-voice`, made automatically, lib/pip-clips.ts), so it loads in a moment after that, even after a new deploy. The intro's clips are saved the same way. The next stop's clip and screen load while you read. A clip that arrives after you've moved on is thrown away, so Pip never says an old line.
- **Fixed: empty Opportunities cards.** Two animations had the same name (`pp-rise`), so the listing rows ended up invisible. The new one is now `pp-mask-rise`.
- **Test:** open /home?tour=ask and press "Show me around", then go through it with Next and Back.

## Resume pop-up: one button, shows once (6 Dec)

After a resume upload, the pop-up now only tells you what changed (skills, jobs, projects, schools, what was added to your Profile) and that Opportunities are updated for your skills. Everything is already saved, so there's one button: **Got it**. It used to come back after going to Opportunities and back, because the app keeps a screen you leave alive for a while; it now closes as soon as you leave the screen. File: `app/(app)/profile/resume/resume-view.tsx`.

**How to test**: upload a resume, press Got it (or go to Opportunities), then come back to Resume: no pop-up.

## Resume editor: every part is a visible text box (6 Dec)

On Edit resume, every part now has a faint dashed line under it, so it's clear you can type there: your name, headline, email, phone, city, links, summary, each skill's name, jobs, projects (and their links), education (college, years, degree, CGPA or coursework) and achievements. Your name saves straight to your profile when you click away (`saveName` in `app/(app)/profile/actions.ts`). The "Improve with AI" pop-up uses the same one-button, shows-once pop-up as the upload. Files: `app/(app)/profile/resume/resume-editor.tsx`, `app/(app)/profile/resume/edit/page.tsx`.

**How to test**: open Profile > Resume > Edit, change your name, a skill and your college, press Done.

## Resume jobs keep going, and a splash on the Home stats (6 Dec)

- **Upload and Improve keep going when you leave.** Reading a PDF and "Improve with AI" now run outside the Resume screen (`app/(app)/profile/resume/resume-jobs.ts`). If you open another page, the job still finishes and saves. Pip tells you wherever you are, and the Resume screen shows the one-button pop-up when you're there (once). A full page reload stops a job that hasn't finished.
- **The green "Saved" fades away** after about 3 seconds (`pp-fade-later` in `app/globals.css`). The pop-up is the real "done" message after an upload or Improve with AI.
- **"Fill this from your resume" shows once.** After it runs (or after an upload, which fills your Profile anyway), the resume remembers when (`profileFilledAt`), and the Profile page hides the button. No database change: it's kept inside the saved resume.
- **Education, jobs and projects aren't lost** if you type only part of them (e.g. a degree without a college). Before, they were dropped on save (`lib/resume.ts`).
- **Splash on the Home stats boxes** (`components/stats-band.tsx`). Point at a box and dark ink spreads out from your pointer, flipping the box's colours as it goes. The number pops, an arrow slides in, and the chart steps back for one plain sentence that says exactly what the number counts. On a phone, where you can't point, that sentence is simply shown above the chart. With the keyboard, tabbing to a box splashes it too. The whole box is now one link.
- **Best match: the name comes first.** The 4th box shows the listing's title big and bold under its percentage, and the bar under it is now secondary.

**How to test**: on Home, point at each of the 8 stats boxes. On Resume, press Improve with AI and open Opportunities straight away; Pip tells you when it's saved, and the pop-up is waiting on Resume. On Profile, press "Fill this from your resume" and reload: the button is gone.

## New name and logo: Pipline, with Pip as the logo (6 Dec)

**What it does:** the app is now called Pipline everywhere people can see it. The logo is Pip, with its arms out and a yellow antenna tip, and no text beside it. On the splash screen Pip drops in and its antenna lights up. The browser-tab icon switches to a white Pip when your computer is in dark mode. The repo, the web address and the database keep their old names for now.
**Files:** `components/logo.tsx`, `app/icon.svg`, `app/apple-icon.png`, `public/icon-*.png`, `app/globals.css` (the `pipmark-` animations), and the page titles and texts that used to say Pitchproof.
**How to test:** open any screen. You should see Pip at the top left, Pip in the browser tab, and "· Pipline" in the tab title.

## Smooth sign-in, world cities, Pip's Clients story (6 Dec)

- **Into and out of Sign in.** Following a link to Sign in, or any link away from it, now fades the page out and the next one in, instead of a jump cut (`components/page-moves.tsx`, mounted in `app/layout.tsx`). The Sign in card rises in from a soft blur and its parts settle one by one. Other links in the app keep their own animations.
- **Google sign-in.** Pressing "Continue with Google" closes a dark curtain ("Opening Google…") before leaving. After signing in, `/auth/callback` leaves a one-minute `pp-arrive` cookie, so the app opens behind the same curtain ("You're in"), which lifts away. Styles: "Sign in moves" in `app/globals.css`. Reduce-motion turns all of this off.
- **Business type list.** Group titles (like BEAUTY AND FITNESS) now cover the list fully when they stick at the top, so no names peek out above them (`components/combo-picker.tsx`).
- **Cities around the world.** Clients' City list now has India first, then about 200 cities by region, each with its country (`WORLD_CITIES` in `lib/cities.ts`). Typing a region or country ("Europe", "USA") lists its cities. Profile and setup search the same list.
- **Clients "How it works" is Pip's story.** Pip says each step in plain words ("I find businesses near you", "I check if their website is slow"…), with a speech bubble next to each picture (`components/how-it-works.tsx`).
- **Profile** no longer repeats a Resume card at the bottom; Resume has its own tab.

**How to test**: from the welcome page press Sign in, then "See the app with sample data". On Clients (with no businesses yet), open the City list and type "Europe", then scroll down to Pip's story.

## Welcome page: Pip tells the story (6 Dec)

- **Pip's voice no longer reads its instructions out loud.** The "how to say it" part (cute, youthful, playful) now goes to Gemini separately as a system instruction, the same way Handoff's Pip does it (lib/pip-server.ts). Old clips are ignored because each clip's name now includes a version (`VOICE_VERSION` in lib/pip.ts).
- **No flash before the intro.** On a first visit, a tiny script in app/layout.tsx paints the screen black before anything else shows. The intro then plays on top and removes the black when it ends.
- **Pip flies in from far away.** It starts as a speck, grows as it comes closer (components/pip/pip-intro.tsx, `intro-in` in globals.css), and is smaller overall. Then comes the bumpy landing.
- **The outlined words in the sideways scroll are crisp now.** A thicker outline sits under a fill the colour of the page (`paint-order`), instead of a thin outline on see-through text.
- **Pip's story** (components/landing/pip-story.tsx, lines in `STORY_LINES` in lib/pip.ts). After the sideways words, Pip sits on the left and tells the problem and the fix in nine short parts, while the picture on the right changes. Each part moves in its own way: a heading coming into focus, cards dropping in that turn into "No reply" on a dark page, a phone that won't finish loading, steps lighting up, numbers counting up, an email filling in word by word, cards sliding in with fit rings, and a checklist ticking itself off. If sound was turned on in the intro, or with "Hear Pip", Pip says each line once (clips from /api/pip/story, saved after the first time). "Two ways to find work", the pitch steps, the limits box and the internship tabs were replaced by the story.
- **Test:** open /welcome?intro=1 for the intro, then scroll slowly through the story. Press "Hear Pip" to hear the lines.


## Intro, welcome page and onboarding, round 3 (6 Dec)

- **Intro flight** (components/pip/pip-intro.tsx, `intro-zoom` and `intro-bumps` in globals.css): Pip grows from a speck, then zooms left and right through space with a fading trail of copies behind it, then dives and lands in one movement. The ground rises to meet it, so there's no pause in mid-air. The sound effects are softer, and the low space hum is gone. Pip doesn't speak any more: its lines pop in word by word with its gestures. The ending comes quicker.
- **Welcome top** (components/landing/pip-hero.tsx): built around Pip. Pip floats in a yellow glow while small cards (resume score, a fit, hackathon rules, an email waiting) circle around it.
- **Story** (components/landing/pip-story.tsx): now starts with the resume check and matching openings, then My applications, the Brief2Proof checklist, team link and entry check, and one part on clients. The slow-phone part is gone. Pip has no voice here: it hops and changes face at each part.
- **Onboarding** (components/pip/pip-welcome.tsx): after setup, the app blurs behind, and Pip pops up in the middle and says who it is. Then it asks "Want a quick tutorial?". "Yes, show me" starts the spotlight tour, and "No thanks" closes it. The tour has no voice now: each card's words pop in, and Pip makes a different gesture at each stop.
- Removed: /api/pip/story and /api/pip/tour (no voice in the story or the tour).

## Welcome page: promo video at the top (6 Dec)

- **The promo video** (public/pip/promo.mp4, 24 seconds, about 0.9 MB, with a still image in promo-poster.jpg). Pip appears, then shows the four things Pipline does: reads your resume (ATS score and ranked skills), finds internships and jobs that fit (fit rings), turns hackathon rules into a checklist, and finds a local business with a measured problem and drafts an email that's only sent after you say yes. It was made from our own animation, drawn one frame at a time and joined into a video with ffmpeg. The page that drew it isn't part of the app; a copy is kept in project files (pitchproof-pip-intro/promo-render-page.tsx and promo-render.mjs) in case the video needs changing.
- **Top of the welcome page** (components/landing/pip-hero.tsx): one plain headline, two buttons, and the video below. It plays muted on a loop. Scrolling on starts Pip's story.
- **Story** is slower now: each part is taller, and the words and steps come in more gently. It covers both sides: internships, jobs and hackathons first, then freelance clients in two parts (finding and testing businesses, then the email).

## Hand-off to Google, and "Update from resume" at the end of Profile (6 Dec)

- **Before Google's page**: pressing "Continue with Google" now plays its own short sequence instead of a curtain. The card steps back, Google's "G" pops into the middle and a ring in Google's four colours draws around it, then keeps spinning while Google opens. Pip waves "See you in a sec!", with "Taking you to Google. Pipline never sees your password." (`GoogleHandoff` in `app/sign-in/sign-in-form.tsx`, "hand-off to Google" styles in `app/globals.css`). Coming back signed in still opens with the "You're in" curtain.
- **Profile**: "Fill this from your resume" only shows at the top while your Profile is still empty and was never filled from the resume. Once it has an About or a project (or was filled), it becomes a quiet **Update from resume** button at the very end, after Projects (`app/(app)/profile/fill-from-resume.tsx`, `app/(app)/profile/page.tsx`). This also covers resumes uploaded before today, which have no "filled" note.

**How to test**: on Sign in press Continue with Google. On Profile with a resume and an About, scroll to the end for Update from resume.


## Welcome page: full-screen video (6 Dec, later)

- The promo video now fills the whole first screen and fades in slowly. No headline or buttons sit on it, only a small "Scroll for Pip's story" hint (components/landing/pip-hero.tsx). On tall phone screens it shows the whole video instead of cropping it.
- The new video is 30 seconds, 1920×1080, about 1.7 MB, and tells the problem first, then the solution. On a dark screen, "40 applications" counts up, cards pile in marked "No reply", "0 replies" appears, then "What if someone helped?". Pip flies in from far away, the page lights up from it, and "Meet Pip" follows. Four steps come next: reads your resume, ranks internships and jobs, turns hackathon rules into a checklist, finds clients who need your help (the email only goes after you say yes). It ends on "Internships, jobs, hackathons and freelance clients. Pipline."
- How to change it: the drawing page and the frame script are in project files (pitchproof-pip-intro/promo-render-page.tsx and promo-render.mjs). Copy the page to app/promo-render/page.tsx, run the app, run the script, then join the frames with ffmpeg into public/pip/promo.mp4.

## Solid top bar for Safari's glass toolbar (6 Dec)

- **The problem:** Safari 26 on Mac and iPhone has a see-through "glass" toolbar. When the top bar of our page was see-through too, things you scrolled past (like Riya's yellow badge) showed up behind Safari's address bar, so it looked like the page ran beyond the browser.
- **The fix:** the top bars on the welcome page, the privacy page and inside the app are now solid (new `--bar` colour in app/globals.css: white in light mode, #1d1e22 in dark). Safari takes its toolbar colour from a solid bar at the top, so nothing shows through. The browser colour hint (theme-color in app/layout.tsx) matches the bar too.
- **How to test:** open the welcome page in Safari, scroll down through Pip's story, and look at the address bar: it should stay a plain colour.

## Welcome video, round 7: video 2, ending in Pip's solar system (6 Dec)

- **What changed:** Aarryan wanted the whole of video 2 (the problem, Pip arriving, and Pip on the left showing each feature) with video 4's solar system only at the end, and much quieter sound (public/pip/promo.mp4, 30 seconds).
- **The story:** in the dark, "40 applications" counts up, "No reply" cards float in, then "0 replies." and "What if someone helped?". Pip zooms in from a speck and lands, light spreads out from it, and "Meet Pip." appears. Pip moves to the left and shows four numbered steps on the right: **1** Reads your resume (ATS score 82, top skills), **2** Ranks internships and jobs for you (fit rings 96, 88, 78), **3** Turns hackathon rules into a checklist, **4** Finds clients who need your help (a site that takes 9.1 s, an email sent only after you say yes). Then the light closes around Pip back into space, Pip floats to the middle, and the matches circle it like planets, with "Pipline. Internships, jobs, hackathons and freelance clients."
- **Pip's face:** in space Pip is light with a dark face, on the light page it's dark with a light face, so its eyes and smile always show.
- **Sound:** soft and rounded, with no rough bursts: a rising "wheee" and a cute "bee-boop" when Pip appears, a gentle chime at "Meet Pip.", a small bloop per step, very quiet ticks while numbers count up (40 applications, the 82 score, the fit rings) and while the email types itself, a soft ding when it's sent, and a chime at the end. Made in code by pitchproof-pip-intro/promo-sfx.py in project files. The **Sound** button at the bottom left turns it on and restarts the video.
- **Fits the screen (6 Dec, round 7d):** every line of text now sits in the middle band of the video, so screens that are wider than the video (most laptops, which cut a little off the top and bottom) never hide it, and nothing sits under the "Scroll for Pip's story" button. The "No reply" notifications pop up one by one at different spots, each from its own direction, all straight (no tilt). They start shaking a little, then faster and faster, like the frustration of hearing nothing back, and then sink back (dim and blurred) so "0 replies." stands alone. This part is 2.5 seconds longer than before, so the video is now 32.5 seconds; the music and sounds after it moved by the same amount (D in the render page and promo-sfx.py). In the solar system the planets swirl in and settle at four fixed spots, two on each side, with their labels pointing outwards so they never overlap.
- **Music:** a background track made in code runs under the sounds and changes with the story: quiet and a little sad in A minor for the problem, thinning out at "0 replies.", a rising, hopeful run while Pip zooms in, then upbeat in C major (soft kick, clap, bass and plucks) from the moment the light opens, and dreamy bells with no drums for the solar system. Same script: promo-sfx.py.
- **Loop:** the end fades slowly to black (about 1.7 seconds, sound too) and the video starts again from black, over and over.
- **Files:** public/pip/promo.mp4, public/pip/promo-poster.jpg, components/landing/pip-hero.tsx. The video starts muted (browsers only autoplay muted video) and the Sound button turns music and sounds on. To re-render, copy pitchproof-pip-intro/promo-render-page.tsx to app/promo-render/page.tsx, run the app and promo-render.mjs, make the sound with promo-sfx.py, join frames and sound with ffmpeg, then delete the page.
- **How to test:** open /welcome. The video should fill the first screen and loop. Press **Sound off** and it should restart with quiet sound.

## Find businesses: no more "Load failed", better businesses, better emails (6 Dec)

- **"Load failed"** was the browser's connection dropping during the long check of one business (Safari calls it "Load failed"). The server now keeps checking even if the connection drops, and the screen asks for the saved result every few seconds instead of showing an error. If it still can't get it, the card shows **Try again**, which picks up the saved work (no new credits). Two businesses are checked at a time instead of three, and a busy answer from Olostep is tried again after a short wait instead of failing the business (`app/api/agent/company/route.ts`, `lib/agent/process.ts` `savedResult`, `lib/site-audit.ts` `post`, `app/(app)/search/search-form.tsx`).
- **Fewer wrong businesses**: search results go through two filters before they're saved. Free rules drop listings, booking, travel and food apps, college finders, news, government and transport sites, and "Top 10" pages (`lib/business-filter.ts`). Then Gemini looks at the rest (title and address only, no site is opened) and keeps only small, owner-run local businesses of that kind, with their real names, not "Contact Us" or a slogan (`lib/agent/vet.ts`). Each answer is saved, so a site is judged once. Saved businesses nobody checked yet go through the same check, and the ones that fail are taken off your list.
- **Ten broad kinds** in "Type of business" (Health, Food and stays, Beauty and fitness…), each with a line of what it covers. A broad kind searches its smaller kinds in turn (dentists, physios, vets, labs…): saved searches first, then at most one new web search a run (two for 15 or 20 businesses), to save Olostep credits (`lib/business-types.ts` `BROAD`, `lib/olostep-find.ts`).
- **Who the email goes to**: the best address wins, not the first: a person at the business, then the owner's own Gmail, then info@. No-reply, careers and admissions boxes, and the web designer's address in the footer, are never used. The owner's name from their own site is used to greet them (`rankEmails`, `ownerName` in `lib/business-filter.ts`).
- **The email** follows the shape sales teams have tested on huge numbers of cold emails (Lavender's research, Josh Braun's guides, the book *Predictable Revenue*): 75 to 150 words in simple words, about them and not you. A short hello with one real detail from their own website, then the one problem with Google's number and what it means for their customers. Then what you'd do and one easy question ("Want me to send you the changes I'd make?") instead of asking for a meeting, the easy "no", and your full name. Gemini gets a written example of this style. "Dear Sir/Madam" and similar stiff phrases are blocked (`lib/agent/email.ts`, `lib/pitch-rules.ts`).
- **"Found, not checked yet"** happens when a run stops before reaching a business (the page was closed, or a new search started). Clients now has **Check it now** on those, and on ones that have a problem but no email yet (`app/(app)/pipeline/check-now.tsx`). If Gemini is busy when writing the email, the business is kept with its findings instead of failing, and Check it now writes the email later.

**How to test**: `npm test` (tests/find.test.mjs checks the filters, names and email choice). In the app, run a small search (3 businesses) for Health in your city and look at the names and the draft.

## Welcome video, round 2: told like a short ad (6 Dec)

- **What changed:** the 30-second video at the top of the welcome page (public/pip/promo.mp4) was remade in the same storytelling style as Aarryan's Rovery promo (we only looked at it, no code was copied). It's light now, matching the app, and the page behind it is the same warm off-white.
- **The story:** a pile of application notes fills the screen ("Applied", "No reply · 3 weeks", "Rejected", a counter going up to 40). It blurs, and a big headline says "40 applications. 0 replies. Now what?" Pip flies in along a dotted path, the screen turns yellow and says "Meet Pip." Then four steps, each with one big word and the app in a window beside it, with a stamp at the end: **Read** (resume score, ATS READY), **Match** (internships and jobs ranked by fit, BEST FIT), **Check** (hackathon rules as a checklist, ALL SET) and **Pitch** (a client email that's sent only after your OK). It ends on the Pipline name with Pip circling it.
- **Files:** public/pip/promo.mp4, public/pip/promo-poster.jpg, app/globals.css (.ph background). The drawing page is saved in project files (pitchproof-pip-intro/promo-render-page.tsx); re-render the same way as before.
- **How to test:** open /welcome. The video should fill the first screen, fade in, and loop.

## Long jobs keep going while you browse (6 Dec)

- **Find businesses** now runs outside the search screen (`app/(app)/search/run-store.ts`), the same way resume upload and Improve with AI already did (`app/(app)/profile/resume/resume-jobs.ts`). You can open Home, Opportunities, Profile or the welcome page and the run carries on. Coming back to Find businesses shows it where it is now, and Pip tells you when it's done, wherever you are.
- **A small pill** at the bottom of every page shows a job still working ("Checking businesses · 3/6", "Reading your resume…") and takes you back to it (`components/background-jobs.tsx`). It hides on the job's own screen.
- A full page reload stops only the businesses that hadn't started yet. The ones being checked finish on the server, and Clients shows **Check it now** on the rest.

**How to test**: start Find businesses, open Home and Opportunities for a minute, then come back. The count should have gone up while you were away.

## More places to look (6 Dec)

**What it does.** Opportunities now come from three sites, not just Unstop: **Internshala** (internships and jobs) and **Devfolio** (open hackathons) are added. Olostep reads each site's public listing page (1 credit a page), the page is saved for 6 hours and shared by everyone, and the same role at the same company shows only once. Each card has a small label saying where it came from, and "Apply on …" names the right site. Devfolio's page can't be searched, so it only shows in the plain lists (For you, Hackathons), not for typed searches.

**Find businesses** now looks at **Google Maps** first: Olostep opens a Maps search ("cafes in Nagpur") and its Google Maps reader gives back real local businesses with their website, phone, address and category. Only businesses with their own website go on (the website is what we check), and they still pass the same filters. If Olostep's Maps reader gives nothing and `GOOGLE_PLACES_API_KEY` is set, Google Places is asked instead. Then, if still short, the old web search runs. Every answer is saved, so nothing is paid for twice.

**Files.** `lib/more-sources.ts` (Internshala + Devfolio readers, dedupe, source labels), `lib/agent/opportunities.ts` (reads them alongside Unstop), `lib/maps-parse.ts` + `lib/maps-find.ts` (Google Maps), `lib/olostep-find.ts` (Maps first, then web search), `components/opportunity/opp-row.tsx` and `opp-detail.tsx` (labels).

**How to test.** `npm test` (tests/sources.test.mjs). Live: open Opportunities and wait a minute for new pages to arrive in the background; in Clients, search a kind and city you haven't searched before and read the note ("Google Maps (read by Olostep) gave …").

## Clients on a map (6 Dec)

**What it does.** Clients has a **List / Map** switch. Map shows a pin for each business (amber = draft to approve, green = replied, grey = the rest). Click a pin to open that business on the right; pick another and the map glides to it. The map is plain black-and-white and follows the light/dark switch. Signed-out visitors see the example businesses around Nagpur.

**Where the spots come from.** Businesses found through Google Maps already have their spot. For the others, Google Places is asked once per business (name + city), at most 5 per visit, after the page has loaded, and the answer is saved so it's never asked again.

**Keys.** `NEXT_PUBLIC_GOOGLE_MAPS_KEY` (browser key, Maps JavaScript API, restricted to the site's addresses) draws the map. `GOOGLE_PLACES_API_KEY` (server key, Places API (New)) finds spots. Without the first, the map shows a short note; without the second, only Google Maps finds have spots.

**Files.** `components/clients-map.tsx`, `components/clients-inbox.tsx` (switch), `lib/maps-pins.ts`, `lib/maps-parse.ts` (`pointOf`), `app/(app)/pipeline/page.tsx`.

## Clients rules, phone fallback, Wellfound (6 Dec)

- **Only real, active businesses:** a business from Google Maps goes on only if it has a Google rating, at least 10 reviews, its own website and a phone number. Web-search finds are looked up on Google Maps once (Google Places, saved) and must pass the same rules; without `GOOGLE_PLACES_API_KEY` they're kept and the note says so. (`lib/maps-parse.ts` `whyNotAClient`, `lib/olostep-find.ts`, `lib/maps-find.ts` `placeFor`)
- **Weakest websites first:** in Clients, within each group, businesses whose sites have the most hard problems and the lowest phone speed score come first. (`weakness`, `lib/data.ts`, `components/clients-inbox.tsx`)
- **Phone when there's no good email:** the phone from their site, or else from Google Maps, is saved, and the business shows **Call** and **WhatsApp** buttons. (`lib/agent/process.ts`, `app/(app)/pipeline/page.tsx`)
- **Wellfound** startup jobs join Opportunities (Jobs and For you), read by Olostep from the public role page, saved for 6 hours, labelled "Wellfound". (`lib/more-sources.ts` `parseWellfound`)

Test: `npm test` (tests/sources.test.mjs).

## One map of everyone, and the locate button (6 Dec)

- **Clients → Map** now shows every business you're reaching out to at once (filters don't hide pins). Clicking a pin from another group switches the list to All and opens it.
- **Find businesses:** when a run finishes, a map of every business it found appears under the results. Clicking a pin opens it in Clients.
- **Locate button** (bottom right of the map), one step per tap, like Google Maps: 1st tap shows where you are (blue dot; the browser asks for location once), 2nd tap draws the road route to the picked business with distance and time, 3rd tap goes back to the business. If Google's Directions API isn't switched on for the map key, the 2nd tap draws a dotted straight line with the distance instead.

Files: `components/clients-map.tsx`, `components/clients-inbox.tsx`, `app/(app)/search/search-form.tsx`, `app/(app)/search/map-actions.ts`.

## Every slow job keeps going while you browse (6 Dec)

- `lib/bg-jobs.ts` runs any slow job outside the screen that started it, keeps its answer for when you come back, and has Pip tell you it's done if you're on another page. Now used by: joining an event and reading its brief, reading the brief again, checking your entry, "Is this company real?", Update from resume, Check it now in Clients, and approving, sending, saving or skipping an email. Find businesses and resume upload/Improve have their own stores (`app/(app)/search/run-store.ts`, `app/(app)/profile/resume/resume-jobs.ts`).
- Joining an event: if you're still on the event when the brief is read, it opens the checklist; if you've moved on, Pip tells you instead of pulling you back.
- The pill at the bottom lists every job still running.

**How to test**: join a hackathon, open Home straight away, and wait for Pip's "You've joined" notice.

## Privacy policy (6 Dec)

- **/privacy** (`app/privacy/page.tsx`) says in plain words what Pipline keeps, why, who helps run it (Supabase, Vercel, Google, Gemini, Olostep), what the Gmail permission can and can't do (send only after Approve, can't read the inbox, follows Google's Limited Use rules), how businesses' public details are used, who can see what, and how to delete everything from Settings. Google asks for a page like this before it verifies an app that sends Gmail.
- Linked from the welcome page footer, under the Sign in card, and in Settings > Account.
- The contact email comes from `NEXT_PUBLIC_PRIVACY_EMAIL` in Vercel. Until it's set, the page shows "[contact email to be added]".

## Map as its own screen (6 Dec, replaces the List/Map switch)

Clients has a **Map** button that opens `/map`: a full-screen map of every business you're reaching out to, and a row of cards along the bottom. Slide the cards (or use the arrows on a laptop) and the map glides to that business; tap a pin and its card slides into the middle. Each card shows that business's email (who it's to, the subject and the start of it), or, with no email, what we found plus Call / WhatsApp. "Open" goes to the business in Clients. The zoom buttons sit top right with the locate button just under them. The Clients inbox and the Find businesses results no longer have a map inside them.

Files: `app/(app)/map/page.tsx`, `components/business-map.tsx`, `components/clients-map.tsx`.

## Profile top, look B (6 Dec)

- The top of Profile is now a clean white card: a rounded-square photo, your name in two tones (first name dark, the rest grey), a small "Student · City" line and tags for what you do, your year and what you're open to. Below, Pip says how you're doing in one line, then four numbers: internships and jobs landed (marked Selected), applied to, hackathons joined, and businesses emailed (and how many replied). Yellow only on the numbers. With nothing yet, Pip says how to get your first win.
- Files: `app/(app)/profile/profile-form.tsx` (header and `Wins`), `lib/data.ts` (`getProfileStats`, counted from your own tracked items and pitches), `app/(app)/profile/page.tsx`.
- Mocks of both looks: project files `pipline-profile/`.

## Google Maps and website links instead of "Preview their page" (6 Dec)

Every business in Clients (and the full pitch page) now has **Open in Google Maps** (a Maps search for its name and city: reviews, photos, where it is) and **Visit website**. The "Preview their page" button and the "Company page" box are gone from the screens. The private company page itself (`/p/...`) still exists, because an email links to it when a new home page was made for them. File: `components/business-links.tsx`.

## No made websites or links in emails (6 Dec)

Emails never contain a link any more, and no new home page is built for a business. For a business whose site doesn't work, the email offers to build a simple new one ("Want me to send you a short plan for it?") instead of linking to a made one. Any link in a draft fails its checks. Files: `lib/agent/email.ts`, `lib/agent/process.ts`.

## Live progress while finding businesses (6 Dec)

Before, pressing Find businesses showed only "Agent at work…" until every business was picked. Now the right side shows **Finding businesses for you** with a timer and each real step as the server does it (searching Google Maps, the AI check, checking ratings, picking), plus placeholder cards. The server streams these steps (`/api/agent/search` with `stream: true`). If the connection drops or you leave the page, the server finishes anyway and saves the answer; the screen picks it up from `GET /api/agent/search?searchId=…`. The time limit for finding went from 2 to 5 minutes. Files: `app/api/agent/search/route.ts`, `app/(app)/search/run-store.ts`, `app/(app)/search/search-form.tsx`, `lib/agent/find.ts`, `lib/olostep-find.ts`.

## Opportunities take turns between sites (7 Dec)
**What it does:** Unstop listings come with the most detail (skills, deadlines), so on score alone they filled the top of every list and Internshala, Wellfound and Devfolio were pushed far down. Now each site keeps its own best-first order and the list takes turns between sites, one from each per round. The single best match is still first, so Home's "best match" doesn't change.
**Files:** `lib/match.ts` (`mixSources`, used by `rankOpportunities`), `tests/opportunities.test.mjs`.
**How to test:** `npm test`. On Opportunities, the first few cards in each tab should show different source pills.

## Pip's hello after setup (7 Dec)
- **What it does:** when you press Finish on the last setup step, Pip says hi at once instead of waiting on "Saving…". A thin bar fills while your profile saves and the tour pictures load. "Want a quick look around?" and its buttons only appear once all of that is done. If saving fails, you're taken back to the form with the error.
- **Files:** `app/onboarding/onboarding-flow.tsx`, `components/pip/pip-welcome.tsx`, `components/pip/tour-demo.tsx`, `app/globals.css` (`.pw-load`).
- **Test:** sign up with a new account, finish setup, and watch Pip appear right away with the bar.

## Phone alerts (7 Dec)
- **What it does:** Pip's tips can now reach your phone when Pipline is closed. Once a day (9:00 AM India time) the server looks at what you already have: drafts waiting for your OK, a joined event's date coming up, a good internship or job closing within 3 days, and new strong matches. It sends at most 2 alerts, most urgent first, and never the same one twice. It only uses saved listings, so it spends no Olostep or Crustdata credits. Tapping an alert opens the right screen.
- **Turning it on:** Profile > Settings > Notifications > Phone alerts. Home also asks once, from your second day using the app ("Not now" hides it for two weeks). The three switches above it still choose which kinds you get. On iPhone, alerts only work in the app added to the Home Screen, and Settings says so.
- **How it works:** the browser gives a private address for your phone; it's saved in `push_subscriptions`. The server locks each alert so only that phone can read it and signs it with Pipline's key pair (VAPID), using Node's own crypto (no new library). Alerts already sent are kept in `push_sent` for 30 days.
- **Files:** `lib/push.ts` (lock + sign + send), `lib/push-pick.ts` (which tips become alerts), `lib/push-server.ts` (daily run), `lib/push-client.ts` + `components/push-controls.tsx` (switch and Home ask), `app/api/push/` (save, remove, daily), `public/sw.js` (shows the alert), `vercel.json` (the daily schedule), `scripts/make-push-keys.mjs`.
- **Needs:** the two tables in `supabase/schema.sql`, and in Vercel: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `CRON_SECRET`.
- **Test:** `npm test` (tests/push.test.mjs). On the live app, turn on Phone alerts: a "Phone alerts are on" alert should arrive within seconds.

## Backups for every outside call (7 Dec)
The link is public now, so nothing should break when one free service runs out.
- **AI jobs** (emails, fix pages, resume reading, Improve with AI, briefs, checks, Pip): Gemini answers first. If it's busy, over its free limit or down, the same job goes to Groq, then Cerebras, then OpenRouter's free models. After Gemini says "over the limit", the server skips it for 3 minutes so students don't wait. PDFs (resumes, briefs) can only go to OpenRouter, which reads them for free.
- **Pip:** typed messages go to the backups first (fast, big free limits), which saves Gemini's ~20 calls a day for emails. Voice clips go to Gemini first; if it can't, Groq's Whisper writes down what was said and the backups answer. Pip's voice stays on Gemini with the browser voice as backup. Each student gets 60 chats with Pip a day (PIP_DAILY_LIMIT).
- **Reading websites:** if Olostep is down, out of credits or busy, Jina Reader reads the page instead and the result is saved like an Olostep read.
- Files: `lib/ai-backups.ts`, `lib/gemini.ts` (askJson), `lib/pip-server.ts`, `lib/olostep.ts`, `app/api/pip/route.ts`. Keys: GROQ_API_KEY, CEREBRAS_API_KEY, OPENROUTER_API_KEY, optional JINA_API_KEY (see `.env.example`). Each backup is skipped when its key is missing.
- Test: `npm test` (tests/ai-backups.test.mjs checks the order Groq → Cerebras → OpenRouter and that PDFs only go to OpenRouter).

## Jina backs up every Olostep page read (7 Dec)
When Olostep is busy, out of credits or down, Jina Reader (free, optional JINA_API_KEY) opens the same page:
- Business website checks (home page and key pages; `lib/site-audit.ts`). If the site map can't be made, it's skipped and key pages come from the home page's links. Contact parsers and structured reads still need Olostep and are skipped.
- Opportunities: Unstop, Internshala, Wellfound and Devfolio (`lib/unstop.ts`, `lib/more-sources.ts`). If neither works, the last saved listings still show.
- Unstop briefs in Joined (`lib/brief2proof-server.ts`) and links pasted into checks (`lib/olostep.ts`).
- Still no backup: Olostep web search for businesses (Google Maps + Google Places cover that), the company check (Olostep Answers), and PageSpeed (free from Google, nothing equal to replace it).

## One Find businesses run a day (7 Dec)
Each student gets one new Find businesses run a day (India time), so strangers from the public link can't use up Olostep credits. Change it with FIND_DAILY_LIMIT. Saved businesses, emails and Opportunities stay unlimited. Counted from the searches table (`app/api/agent/search/route.ts`), so no new table.

## Polish pass (7 Dec)
Eight fixes from a walk through the live app on a laptop and a phone:
- **Calmer motion:** entrances are shorter and softer, and a screen you've already opened in this visit shows straight away (`components/calm-visits.tsx` sets `data-calm` on the page; rules at the end of the motion section in `app/globals.css`).
- **Opportunities order:** sorted by score; one site can't take more than 2 rows in a row while another site has a close match (`mixSources` in `lib/match.ts`). Devfolio cards get readable names and show their theme instead of "Devfolio", with no "Is it real?" check (`tidyListing`).
- **Home numbers** name the sites the listings really came from and hide kinds with 0.
- **Phones, Clients:** the list, or one business full width with a back link (`components/clients-inbox.tsx`); the three buttons fit one row. The open listing only fades in on phones so its Apply bar stays pinned.
- **Wrong links and crashes:** `app/not-found.tsx`, `app/error.tsx`, `app/(app)/error.tsx` (Pip + a way back, `components/oops.tsx`). `/clients` opens Clients (`next.config.ts`).
- **Find businesses** shows the searches left today before you press (`lib/find-limit.ts`, also used by the search API).
- **Business page** (`/p/...`): findings in an owner's words, same measured numbers (`lib/owner-words.ts`).
- **Welcome video:** its first frame shows behind it while it loads (`public/pip/promo-poster.webp`, `promo-tall-poster.webp`).
- Test: `npm test` (mixing order, Devfolio names, owner wording).

## Polish pass 2 (7 Dec)
- **Sign-in wall:** signed-out visitors only see the welcome page. `proxy.ts` sends every app screen (Home, Opportunities, Clients, Profile...) to /welcome when there's no sign-in, and `SignedInOnly` in `app/(app)/layout.tsx` backs it up. Still public: business pages (/p/...), team links (/team/...), the deck, sign-in, privacy. Sign out clears the "signed in lately" cookie.
- **Email drafts save themselves:** every change is kept in the browser and saved to your account 1.5 s after you stop typing (`email-editor.tsx`), so switching business or leaving never loses edits.
- **Undo:** Approve and Skip wait 5 seconds with an Undo button; the wait keeps going if you open another page. Skipped emails have "Bring back to drafts" (`unskipPitch`).
- **Link preview:** `app/opengraph-image.jpg` (Pip in space) and a current description in `app/layout.tsx`.
- **Phones:** the back gesture closes an open listing or business first (`lib/use-back-closes.ts`); the first row isn't marked until you tap; forms tell the keyboard what they are (autofill, Next/Done/Send/Search keys).
- **Loading shapes** for Home, Opportunities and Clients (`components/loading.tsx`).
- Test: sign out and open /home (lands on /welcome). In Clients, edit an email, tap another business and come back (the edit is there). Press Approve, then Undo.

## Sign-in prompt for link visitors (7 Dec)
- Opening any app link while signed out goes straight to sign-in (`proxy.ts`), and after signing in you land on that same page: proxy.ts leaves a 30-minute "pp-next" cookie that `app/auth/callback/route.ts` reads. New students still go through setup first. An email link opened in another browser lands on Home.
- The bare site link opens the normal welcome page with no sign-in pop-up (7 Dec, Aarryan: the prompt is only for people who opened an app link).

## Features that work better (7 Dec, round 3)
- **Follow-ups:** 4 days after an email with no reply, a short follow-up draft waits in Needs you (Home, Clients, the menu badge and the daily phone alert). You approve it like the first email, with the same 5-second Undo. At most 2, and none after any reply, a "no", or "Don't follow up". It goes into the same Gmail conversation when Pipline can see replies. Rules: `lib/follow-ups.ts`; sending: `lib/thread-server.ts`; screen: `app/(app)/pitch/[id]/after-send.tsx`. Follow-ups have their own limit of 15 a day.
- **Answer helper:** when a business replies, paste their reply into the business and Pip writes your answer (it also notes whether it sounds interested, unsure or like a no, which feeds "positive replies" on Results). You approve it before it goes. Gmail only lets Pipline see that a reply came, not its words, which is why you paste it.
- **What customers see:** new speed checks keep Google's loading frames (`lib/frames.ts`, `lib/pagespeed.ts`), shown on the business page and the full pitch page (`components/loading-frames.tsx`). Businesses checked before today have none until they're checked again.
- **Honest match %:** the number is now the share of the skills a listing asks for that you have, from your profile and resume (`skillFit` in `lib/match.ts`, `matchPercent` in `lib/opportunity-format.ts`). Listings that name fewer than 2 skills show a guess capped at 75%. "Interior design" and similar no longer count as design work.
- **Tailor to a listing:** each listing ticks the skills you have and lists the missing ones, and "Write my application note" writes a short note from your resume to copy (never claims a skill you don't have; saved, so reopening is free).
- **Not for me:** on any listing, with a reason. It's hidden, and ones like it move down: same kind of role, same place, unpaid, same organiser (`notForMePenalty`). Undo puts it back. Kept per student in the saved-replies table (`lib/not-for-me-server.ts`).
- **Smarter Pip:** Pip now knows your top matches with what's missing, the listing on screen, emails waiting and your resume skills, and can offer one action on a card: save a listing, write its note, open an email, or open Find businesses. Nothing happens until you press the button.
- **Add to calendar:** saved listings, My applications and joined hackathons have "Add to calendar" (a calendar file for Apple Calendar and Outlook, plus a Google Calendar link), with a reminder the day before (`lib/ics.ts`, `components/add-to-calendar.tsx`).
- No database changes: the two new things to remember (stopped follow-ups and "Not for me") use the existing saved-replies table.
- Test: `npm test` (follow-up timing and wording, frames, honest match, not for me, calendar file, Pip actions).

## Tap feel (calmer, 7 Dec)

**What it does:** pressing a real button gives a light buzz on phones (Android vibrate, and the iPhone's own tap buzz on Safari 18+). Only main actions (filled buttons, send, save) and switches add a very quiet tick. Scrolling and tapping the background or a whole card make no sound or buzz, because it now listens for real clicks and skips big areas.
**Files:** `components/tap-feel.tsx`, Settings row "Tap feel" in `app/(app)/settings/`.
**How to test:** on a phone, scroll a list (nothing), tap empty space (nothing), tap a small button (buzz only), tap a filled button (buzz + faint tick). Settings > Tap feel turns it all off.

## Sharp Pip logo + Pip floats on the splash (7 Dec)
- **What:** On Android, the installed app's launch screen is made from the biggest icon in the manifest. We only had a 512 px picture, so the phone stretched it and Pip looked blurry. Now every Pip picture (app icon, maskable icon, iPhone icon, browser tab icon) is drawn fresh from the vector file `app/icon.svg` at 192, 512, 768 and 1024 px. The in-app splash Pip now feels alive after it lands: it floats up and down with a shadow under it, its antenna sways, its arms move a little, and it blinks. The splash stays 0.4 s longer so you can see it.
- **Files:** `scripts/make-icons.mjs` (makes all icon files), `app/manifest.ts`, `public/icon-*.png`, `app/apple-icon.png`, `app/favicon.ico`, `public/sw.js`, `components/logo.tsx`, `app/globals.css`, `app/layout.tsx`.
- **Test:** Remove the installed app from the phone, open the site in Chrome, install again, then open it. The first Pip should be sharp, then Pip should float on the white splash.

## Startups and NCS jobs (7 Dec)
- **Startups in Clients:** pick "Startups" as the kind in Find businesses. Pipline lists startups from all of India (no city needed; each keeps its own city) from Startup India (government-recognised, early traction or scaling) and Y Combinator's directory (only ones under 200 people), each with its own website (`lib/startup-lists.ts`, `lib/startup-find.ts`). The usual site check finds an email on that website, and a careers or HR address is fine here. There's no website problem to prove: the email (`lib/agent/startup-email.ts`) asks if you can help, with one project from your resume and one real thing about the startup, plus your portfolio link if your resume has one. Same rules as every email (75–150 words, banned phrases, an easy no), and nothing goes out until you press Approve. Follow-ups for these ask again about helping, not about a website.
- **Credits:** 1 Olostep credit for a page of 9 Startup India startups (the next run reads the next page), 1 for each new startup's own page (max 8 a run, saved for good), and 1 a week for YC's India list. YC company pages are read free. Everything is saved, so nothing is paid for twice.
- **NCS in Opportunities:** internships and jobs from ncs.gov.in, the government's National Career Service, read through Olostep like the other sites (1 credit a page, saved 6 hours). Its "earn from home, DM me" posts are left out. NCS cards have no link of their own, so "Apply on NCS" opens an NCS search for that title.
- No database changes: a startup's list id sits in the company's existing id column, and the email is saved as the existing "generic" kind of pitch.
- Test: `npm test` (tests/startups.test.mjs: Startup India and YC pages, names, careers emails, follow-ups, NCS cards).

## Fixes from the full signed-in test run (7 Dec)
- **Senior jobs move down:** jobs whose title says senior, lead, manager and so on, or that ask for 3+ years, now sit well below student-level jobs in Opportunities (`tooSenior` in `lib/match.ts`).
- **Dates a year away show the year:** "Closes 1 Dec 2027" instead of "Closes 1 Dec", in listings and in Joined dates (`lib/opportunity-format.ts`, `lib/brief2proof.ts`).
- **NCS pay reads plainly:** "₹3–4.5 lakh a year" (`ncsPay` in `lib/more-sources.ts`).
- **Page titles:** "Systems &amp; APIs" shows as "Systems & APIs" in the live check (`lib/site-audit.ts`).
- **Startups on Home:** says "Startups across India" instead of the first startup's city (`app/(app)/home/page.tsx`).
- **Check again in Clients:** a business that was checked but got no draft (the email writer was busy, or the check ran out of time) now shows "Checked, no draft yet" and a Check again button, instead of "no email found" with nothing to press (`app/(app)/pipeline/page.tsx`, `check-now.tsx`, `lib/stage-status.ts`).
- **Names in greetings:** "shubham" from a website becomes "Shubham" (`niceName` in `lib/business-filter.ts`).
- **Old text:** My applications, the menu hint and the welcome footer now name all five listing sites, not just Unstop.
- Test: `npm test` (new tests in `tests/opportunities.test.mjs` and `tests/startups.test.mjs`).

## "Worth learning" fits each student (8 Dec)
- **What changed:** Pip's "Worth learning" tip used to count every skill a student's top 30 listings asked for. Skills like "Problem Solving" and "Artificial Intelligence" are on nearly every listing, so every student saw the same two. Now soft skills (problem solving, communication, teamwork…) are left out, "AI" on a resume counts for "Artificial Intelligence", and a skill that shows up on every listing counts for less than one that is special to this student's own best matches. The tip names one of those listings as an example (`skillGap` in `lib/pip-tips.ts`).
- **Homingo Learn:** "Where can I learn it?" now shows a Homingo Learn course or guide first when Homingo teaches that skill (AI and agents, voice agents, Claude Code, data structures, AI video). Skills Homingo doesn't teach, like Figma, just get the usual YouTube, freeCodeCamp and Coursera links. Every Homingo link was opened and checked (`homingoLearn` in `lib/pip-tips.ts`).
- Test: `npm test` (`tests/pip-tips.test.mjs`: two different students get different skills, never soft skills; Homingo links only where they fit).
## Fixes from the second test pass: Pip, phone size (8 Dec)
- **Joined listings:** a hackathon you already joined now says "You joined this" with "Open your checklist", instead of offering Join again (`components/opportunity/join-panel.tsx`, `getTracked` in `lib/data.ts` now knows which items have a checklist).
- **Back closes Pip on phones:** the back gesture shuts Pip's panel instead of leaving the page (`components/pip/pip.tsx`, `lib/use-back-closes.ts`).
- **Startup lines aren't highlighted:** the yellow marker is for measured proof, so a startup's "Y Combinator (Fall 2026) · B2B" line shows plain, and digits inside words like "B2B" are never marked (`components/mark.tsx`).
- **Home for startups:** the third number reads "startups to write to", not "sites with a real problem" measured by PageSpeed (startups get no speed test).
- **Pip:** sees your top 12 matches instead of 5, so it can find a listing you name; no dashes in its replies; its hello isn't repeated each time it opens; the "emails ready" note no longer says every draft is about a website problem.
- **Small things:** "My list" instead of a cut-off "Applicati…" on phones; contact names show capitalised; Clients' subtitle mentions startups; a signed-in student who opens Sign in goes straight to Home.
- Test: `npm test`, then on a phone-size screen open Pip and swipe back, and open a joined hackathon in Opportunities.

## Big screens, Find progress bar and 5 searches a day (8 Dec)
- **Big screens:** on a screen 1536 px wide or wider (for example a 1920 monitor on Windows at 125% zoom), the business on the right of Clients used to split into two narrow columns, so the "Measured" pill and long text ran out of their boxes and the Skip button was cut off. It now splits only when that panel itself is wide enough, so it looks the same as on a MacBook. Finding rows wrap their pill instead of spilling, long email addresses break onto a new line, the Approve/Save/Skip row wraps, and every page now breaks a too-long word instead of letting it run outside its box. Checked at 1280, 1366, 1536, 1920, 2560 and 3440 px wide, light and dark, at 125% scaling with Windows-style scrollbars.
- **Progress bar:** while Find businesses runs, a bar shows the three stages (Find businesses, Check their sites, Drafts ready), a percent and about how long is left. Finding uses the server's live steps; checking learns how long a check really takes on this run. The bar never goes backwards. The small "still working" pill on other pages shows the same percent.
- **Limit:** each student now gets 5 Find runs a day (was 1), so judges can try it more than once. Change it with `FIND_DAILY_LIMIT` in Vercel.
- **Files:** `app/(app)/pitch/[id]/review.tsx`, `app/(app)/pitch/[id]/email-editor.tsx`, `app/globals.css`, `app/(app)/search/progress.ts` (the maths), `app/(app)/search/run-store.ts`, `app/(app)/search/search-form.tsx`, `components/background-jobs.tsx`, `lib/find-limit.ts`.
- **Test:** `npm test` (tests/progress.test.mjs). Open Clients on a wide window (1600 px or more) and check the right side is one column. Press Find businesses and watch the bar.

## Send from your own mail, "All types" and the Find pop-up (8 Dec)
- **Send from your own mail:** if you haven't connected Gmail in Settings, a draft now shows "Open in Gmail" and "Open in mail app" instead of Approve. Either one opens a new email with To, Subject and the message already filled in, and you press Send there. On a phone the mail app button comes first (it opens the Gmail app on Android). Then "Sent it? Yes, I sent it" records it, so follow-ups start counting. Follow-ups and answers to replies work the same way. Because Pipline can't see your inbox, a "They replied" link stops the follow-ups. Students who connected Gmail keep the old Approve and send. No new Google permission is needed. Daily limit and email checks still apply.
- **All types:** Find businesses now starts on "All types". It takes turns through the kinds (a dentist, a cafe, a salon, a coaching class...) and still spends at most one new Google Maps search and one new web search per run, the same as before. Tech companies are left out.
- **Find pop-up:** when a Find run starts, a small note in the corner says about how long it takes and that you can go do something else. When it's done, Pip shows the result in a bubble (words only, never out loud).
- **Files:** `lib/compose-links.ts`, `components/open-in-mail.tsx`, `app/(app)/pitch/[id]/email-editor.tsx`, `after-send.tsx`, `actions.ts` (`markSentByHand`), `thread-actions.ts`, `lib/thread-server.ts` (`recordByHand`), `lib/business-types.ts`, `components/background-jobs.tsx`, `components/pip/pip.tsx`.
- **Test:** `npm test` (tests/compose-links.test.mjs). Without Gmail connected, open a draft in Clients and press Open in Gmail.

## Pip's voice: no crackle, quicker feel (8 Dec)
- **Crackle at the end:** the clip used to stop at full volume, which popped the speaker. The last 0.08 s now fades to silence, and the sound channel is paused quietly before it's closed (`components/pip/voice.ts`).
- **Delay:** most of the wait is Google making the clip. The server now remembers which voice model and setting worked, so it no longer tries a failing one first (`lib/pip-server.ts`). The speaker button shows a spinner while it loads, a second tap on the same reply plays at once (saved in the browser), and pressing stop while it loads really cancels it (`components/pip/pip.tsx`).
- **Test:** open Pip, ask something, tap the speaker on the reply. Listen to the end, then tap it again.

## The email matches the problem shown (8 Dec)
- **Same main problem:** Clients shows the first measured problem as a business's headline, and the email now must lead with that same one, numbers included (`lib/lead-problem.ts`). If a draft doesn't, the writer tries again. The offer matches too (fix the broken links, add the padlock, make it fast...).
- **Older drafts:** if a draft doesn't mention the main problem, a yellow note above it offers "Rewrite it" (one AI call, nothing is saved until you press Save or send).
- **Speed, said fairly:** speed counts only when Google's own lines call it poor (score under 50 and over 4 seconds, or 10+ seconds). The email says it's Google's standard phone test, the same for every site, never "I opened it on my phone". A problem nobody can argue with (like broken links) leads, and speed comes after it.
- **Greeting:** first name only ("Hi Sapna,").
- **Test:** `npm test` (tests/lead-problem.test.mjs). Open Dityaa Boutique in Clients and press Rewrite it.
## Better filters on Opportunities (8 Dec)
- **How it runs:** Any, Online, In person or Hybrid. A listing counts as hybrid when Internshala marks its place "(hybrid)", or its text says hybrid, "online and offline", or an offline finale. Hybrid ones also show under Online and In person, since you can do them either way.
- **Place:** In your city, in your state, or outside your city, from the city in your profile. Old and new city names both work (Bangalore and Bengaluru). Only listings that name a place count; online-only ones are left out. No city in your profile? The row links to Profile.
- **How many applied:** now one control. Pick "Up to 50 people" and so on from the list, or "Type a number…" and the list turns into a box. The × goes back to the list.
- **Must be:** Paid or prizes (unpaid ones no longer slip through), Closes this week, and Open to college students (hides ones only for school students or experienced professionals).
- **Files:** `lib/opp-filter-rules.ts` (the rules), `components/opportunity/opp-filters.tsx` (the panel), `components/opportunity/opp-browser.tsx`, `app/(app)/opportunities/page.tsx` (passes your city).
- **Test:** `npm test` (tests/opp-filters.test.mjs). Open Opportunities, press Filters, try Hybrid and "In <your city>".
