/* eslint-disable @typescript-eslint/no-require-imports, @typescript-eslint/no-unused-vars */
// Pictures of the real screens for Pip's tour (components/pip/tour-demo.tsx).
// Run the app signed out (example data) on :3000, then:
//   NODE_PATH=$(npm root -g) node scripts/tour-shots.js /tmp/shots
// Turn the PNGs into public/tour/<screen>-<size>-<theme>.webp and copy
// meta.json into lib/tour-shots.ts (TOUR_SHOTS).
// Takes pictures of the real screens (signed-out example data) for Pip's tour,
// and records where each highlighted part sits in the picture.
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = 'http://localhost:3000';
const OUT = process.argv[2];
const SCREENS = {
  home: { url: '/home', parts: { tabs: { sel: 'header nav[aria-label="Main"]' }, title: { head: true }, best: { card: 'Best match today' }, send: { card: 'Ready to send' }, agent: { card: 'Opportunities read for you' }, avatar: { sel: '#tour-avatar' } } },
  opportunities: { url: '/opportunities', parts: { tabs: { sel: 'header nav[aria-label="Main"]' }, title: { head: true }, pills: { union: ['Browse', 'Joined'] }, list: { sel: '[data-tour=opp-list] > :first-child' } } },
  joined: { url: '/joined/example', parts: { tabs: { sel: 'header nav[aria-label="Main"]' }, title: { both: ['Hackathon', 'Build a working web app'] }, list: { both: ['Public GitHub repository', 'Pitch deck of at most'] }, check: { both: ['Check your entry', 'Check against the brief'] } } },
  clients: { url: '/pipeline', parts: { tabs: { sel: 'header nav[aria-label="Main"]' }, title: { head: true }, find: { sel: 'main a[href="/search"]' }, list: { both: ['Sunrise Dental Care', 'Green Leaf Physiotherapy'] } } },
  email: { url: '/pitch/sample-1', parts: { letter: { sel: 'main textarea' }, approve: { both: ['Your personal line', 'Approve & send'] }, avatar: { sel: '#tour-avatar' } } },
  resume: { url: '/profile/resume', parts: { title: { sel: 'main nav[aria-label="Profile"]' }, upload: { sel: '[data-tour=resume-upload]' }, ats: { card: 'ATS check' }, improve: { button: 'Improve with AI' } } },
};
(async () => {
  const b = await chromium.launch();
  const meta = {};
  for (const size of ['phone', 'desk']) for (const theme of ['light', 'dark']) {
    const vp = size === 'phone' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: size === 'phone', hasTouch: size === 'phone', colorScheme: theme, reducedMotion: 'reduce' });
    await ctx.addInitScript((t) => { try { sessionStorage.setItem('pp-splash', '1'); localStorage.setItem('pp-theme', t); localStorage.setItem('pp-home-flows', 'open'); } catch (e) {} }, theme);
    const p = await ctx.newPage();
    for (const [name, s] of Object.entries(SCREENS)) {
      if (process.argv[3] && !process.argv[3].split(',').includes(name)) continue;
      await p.goto(BASE + s.url, { waitUntil: 'networkidle', timeout: 180000 });
      await p.waitForTimeout(1500);
      await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 300) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } window.scrollTo(0, 0); });
      await p.waitForTimeout(1200);
      await p.addStyleTag({ content: `nextjs-portal,.splash,nav.fixed,[aria-label="Pip"],.pip-dock{display:none!important} main p:has(> svg.lucide-flask-conical){display:none!important} *{animation-play-state:paused!important}` });
      // Measure with the window as tall as the page, the same layout the
      // full-page picture has (sticky columns sit where the picture shows them).
      const fullH = await p.evaluate(() => document.documentElement.scrollHeight);
      await p.setViewportSize({ width: vp.width, height: fullH });
      await p.waitForTimeout(600);
      const rects = await p.evaluate(({ parts, size }) => {
        // Tidy the example: no "example data / Sign in" lines, an avatar instead of Sign in.
        for (const a of document.querySelectorAll('header a[href="/sign-in"]')) {
          a.outerHTML = '<span id="tour-avatar" style="display:flex;width:36px;height:36px;border-radius:999px;align-items:center;justify-content:center;font-weight:700;font-size:14px;background:var(--primary);color:var(--primary-foreground)">A</span>';
        }
        for (const el of document.querySelectorAll('main p')) {
          if (/example data/i.test(el.textContent || '')) el.innerHTML = 'Here&rsquo;s what to do next.';
        }
        for (const el of document.querySelectorAll('main p, main span')) {
          const t = (el.textContent || '').trim();
          if (el.tagName === 'SPAN' && /^Example resume/.test(t)) { el.style.setProperty('visibility', 'hidden'); continue; }
          if (el.tagName === 'SPAN') continue;
          if (/^(Example|Made-up)/.test(t) || /Sign in to/.test(t) || /Olostep is switched on/.test(t)) el.style.setProperty('display', 'none');
        }
        // Pip and any other floating corner bits.
        for (const el of document.querySelectorAll('body *')) {
          const cs = getComputedStyle(el);
          if (cs.position === 'fixed' && !el.closest('header') && el.tagName !== 'HEADER' && !el.classList.contains('dot-field')) el.style.setProperty('display', 'none', 'important');
        }
        const leaf = (t) => {
          let best = null;
          for (const el of document.querySelectorAll('main *')) {
            const tx = (el.textContent || '').trim();
            if (tx.startsWith(t) && el.getBoundingClientRect().width > 0) { if (!best || best.contains(el)) best = el; }
          }
          return best;
        };
        const isCard = (el) => { const cs = getComputedStyle(el); return parseFloat(cs.borderTopLeftRadius) >= 14 && (parseFloat(cs.borderTopWidth) > 0 || cs.boxShadow !== 'none'); };
        const out = {};
        const common = (a, b) => { const x = leaf(a), y = leaf(b); if (!x || !y) return null; let c = x; while (c && !c.contains(y)) c = c.parentElement; return c; };
        for (const [k, q] of Object.entries(parts)) {
          let el = null;
          if (q.sel) el = document.querySelector(q.sel);
          else if (q.both) el = common(q.both[0], q.both[1]);
          else if (q.union) {
            const els = q.union.map((t) => { const l = leaf(t); return l && (l.closest('a, button') || l); });
            if (els.every(Boolean)) {
              const rs = els.map((e) => e.getBoundingClientRect());
              const x = Math.min(...rs.map((r) => r.left)), y = Math.min(...rs.map((r) => r.top));
              const r2 = Math.max(...rs.map((r) => r.right)), b = Math.max(...rs.map((r) => r.bottom));
              out[k] = { x: Math.round(x), y: Math.round(y + window.scrollY), w: Math.round(r2 - x), h: Math.round(b - y), r: Math.min((b - y) / 2, 28) };
              continue;
            }
          }
          else if (q.head) { const h = document.querySelector('main h1'); el = h && (h.closest('header') || h.parentElement); }
          else if (q.button) { const l = leaf(q.button); el = l && (l.closest('button, a') || l); }
          else if (q.card) { el = leaf(q.card); let c = el; while (c && c !== document.body && !isCard(c)) c = c.parentElement; if (c && c !== document.body) el = c; }
          if (!el) { out[k] = null; continue; }
          const r = el.getBoundingClientRect();
          const rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 12;
          out[k] = { x: Math.round(r.left), y: Math.round(r.top + window.scrollY), w: Math.round(r.width), h: Math.round(r.height), r: Math.min(rad, 28) };
        }
        return out;
      }, { parts: s.parts, size });
      await p.waitForTimeout(300);
      const full = await p.evaluate(() => document.documentElement.scrollHeight);
      const lowest = Math.max(0, ...Object.values(rects).map((r) => (r ? r.y + r.h + 40 : 0)));
      const maxH = Math.min(full, Math.max(vp.height * 2.4, lowest));
      const file = `${OUT}/${name}-${size}-${theme}.png`;
      await p.screenshot({ path: file, clip: { x: 0, y: 0, width: vp.width, height: maxH } });
      await p.setViewportSize(vp);
      meta[`${name}-${size}`] = { w: vp.width, h: maxH, parts: rects };
      console.log(name, size, theme, JSON.stringify(rects));
    }
    await ctx.close();
  }
  const old = fs.existsSync(`${OUT}/meta.json`) ? JSON.parse(fs.readFileSync(`${OUT}/meta.json`, 'utf8')) : {};
  fs.writeFileSync(`${OUT}/meta.json`, JSON.stringify({ ...old, ...meta }, null, 1));
  await b.close();
})();
