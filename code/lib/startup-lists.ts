// Startups to write to when they have no job post (7 Dec, Aarryan: "if
// there's no official posting for the startup, cold email them"). Two public
// lists, both read through Olostep (or plain requests where a page is
// already complete):
// - Startup India (startupindia.gov.in): about 2.5 lakh government-recognised
//   startups. Its search page takes a stage in the address, but is
//   drawn by JavaScript, so Olostep opens it in a browser and waits. Each
//   startup's own page shows its website (email and phone are hidden), and
//   our usual site check then finds an email on that website.
// - Y Combinator's directory: about 230 Indian YC startups. The list is drawn
//   by JavaScript too; each company page carries its data (website, team
//   size, city) in the page itself.
// Only parsing and addresses here (no imports), so tests can run it.

export const STARTUPS = "Startups";
export const isStartupKind = (sector: string | null | undefined) => (sector ?? "").trim().toLowerCase() === "startups";

// 7 Dec (Aarryan: "it should not be limited to cities"): startups from all
// of India, past the idea stage (early traction or scaling), newest first,
// 9 a page; `page` starts at 0. Each keeps its own city.
export function startupIndiaUrl(page = 0): string {
  return `https://www.startupindia.gov.in/content/sih/en/search.html?stages=scaling%20earlytraction&roles=Startup&page=${page}`;
}

const decode = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const text = (s: string | undefined) => (s ? decode(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim() : "");

// Company names are registered in capitals ("KANRIVO SPACES PRIVATE
// LIMITED"): shown as "Kanrivo Spaces", the way people say it.
export function tidyStartupName(name: string): string {
  let n = name.replace(/\s+/g, " ").trim();
  n = n.replace(/\b(private|pvt\.?)\s*(limited|ltd\.?)\b\.?/gi, "").replace(/\b(limited|ltd\.?|llp|opc|\(opc\))\.?$/gi, "").replace(/[\s,.-]+$/g, "").trim();
  if (n === n.toUpperCase() && /[A-Z]{3}/.test(n)) n = n.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/\b(And|Of|The|For)\b/g, (w) => w.toLowerCase()).replace(/^./, (c) => c.toUpperCase());
  return n || name.trim();
}

// "Bengaluru, KA, India" -> "Bengaluru".
export const ycCity = (location: string | null) => (location ?? "").split(",")[0].trim() || null;

export type ListedStartup = { source: "startupindia" | "yc"; id: string; name: string; stage: string | null; city: string | null; industry: string | null; about?: string | null; profileUrl: string; website?: string | null; teamSize?: number | null };

// Startup India's search page, after it has been drawn: one card per startup.
export function parseStartupIndiaList(html: string): ListedStartup[] {
  const out: ListedStartup[] = [];
  const seen = new Set<string>();
  const starts = [...html.matchAll(/<a[^>]*href="[^"]*profile\.Startup\.([a-z0-9]+)\.html"[^>]*>/gi)];
  for (let i = 0; i < starts.length; i++) {
    const id = starts[i][1];
    if (seen.has(id)) continue;
    const card = html.slice(starts[i].index!, starts[i + 1]?.index ?? starts[i].index! + 4000);
    const name = text(card.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1]);
    if (!name) continue;
    seen.add(id);
    const loc = card.match(/class="location"[^>]*>([\s\S]*?)<\/li>/)?.[1];
    const city = loc ? (text([...loc.matchAll(/<span[^>]*>([^<]*)<\/span>/g)][0]?.[1]).replace(/,$/, "") || null) : null;
    out.push({
      source: "startupindia",
      id,
      name,
      stage: text(card.match(/class="highlighted-text"[^>]*>([\s\S]*?)<\/span>/)?.[1]) || null,
      city,
      industry: text(card.match(/class="dept"[^>]*>([\s\S]*?)<\/span>/)?.[1]) || null,
      profileUrl: `https://www.startupindia.gov.in/content/sih/en/profile.Startup.${id}.html`,
    });
  }
  return out;
}

// One startup's own page on Startup India: its website and what it does.
export function parseStartupIndiaProfile(html: string): { website: string | null; about: string | null; sector: string | null; years: string | null } {
  const href = html.match(/<a[^>]*class="website"[^>]*href="([^"{}]+)"/)?.[1] ?? html.match(/<a[^>]*href="([^"{}]+)"[^>]*class="website"/)?.[1] ?? null;
  const website = href && /^https?:\/\/[^/\s]+\.[a-z]{2,}/i.test(href) && !/startupindia\.gov\.in/i.test(href) ? href.trim() : href && /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(href.trim()) ? `https://${href.trim()}` : null;
  const about = text(html.match(/<div[^>]*class="read[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1]).slice(0, 700) || null;
  const field = (title: string) => text(html.match(new RegExp(`<span[^>]*class="title"[^>]*>\\s*${title}\\s*</span>\\s*<span[^>]*class="content"[^>]*>([\\s\\S]*?)</span>`, "i"))?.[1]) || null;
  return { website, about: about && !/\{\{/.test(about) ? about : null, sector: field("FOCUS SECTOR"), years: field("NO OF ACTIVE YEARS") };
}

// ---- Y Combinator ----------------------------------------------------------

export const YC_INDIA_URL = "https://www.ycombinator.com/companies?regions=India";

// The YC directory page, after it has been drawn: a link per company with its
// name, location and one-line pitch.
export function parseYcList(html: string): ListedStartup[] {
  const out: ListedStartup[] = [];
  const seen = new Set<string>();
  const starts = [...html.matchAll(/<a[^>]*href="(?:https:\/\/www\.ycombinator\.com)?\/companies\/([a-z0-9-]+)"[^>]*>/g)];
  for (let i = 0; i < starts.length; i++) {
    const slug = starts[i][1];
    if (seen.has(slug) || /^(industry|location|batch|tags|founders|black-founders|hispanic-latino-founders|women-founders)$/.test(slug)) continue;
    const card = html.slice(starts[i].index!, starts[i + 1]?.index ?? starts[i].index! + 4000);
    const name = text(card.match(/class="[^"]*coName[^"]*"[^>]*>([\s\S]*?)<\/span>/)?.[1]);
    if (!name) continue;
    seen.add(slug);
    const pills = [...card.matchAll(/class="pill[^"]*"[^>]*>([\s\S]*?)<\/span>/g)].map((m) => text(m[1])).filter(Boolean);
    out.push({
      source: "yc",
      id: slug,
      name,
      stage: pills.find((p) => /^(winter|summer|spring|fall)\s\d{4}$/i.test(p)) ?? null,
      city: text(card.match(/class="[^"]*coLocation[^"]*"[^>]*>([\s\S]*?)<\/span>/)?.[1]) || null,
      industry: pills.find((p) => !/^(winter|summer|spring|fall)\s\d{4}$/i.test(p)) ?? null,
      about: text(card.match(/<div class="mb-1\.5[^"]*"[^>]*>([\s\S]*?)<\/div>/)?.[1]) || null,
      profileUrl: `https://www.ycombinator.com/companies/${slug}`,
    });
  }
  return out;
}

// One YC company page: the page carries its data as JSON (data-page).
export function parseYcCompany(html: string): { website: string | null; teamSize: number | null; about: string | null; location: string | null; founders: string[] } {
  const raw = html.match(/data-page="([^"]+)"/)?.[1];
  const empty = { website: null, teamSize: null, about: null, location: null, founders: [] };
  if (!raw) return empty;
  try {
    const page = JSON.parse(decode(raw));
    const c = page?.props?.company ?? {};
    const founders = Array.isArray(c.founders) ? c.founders.map((f: { full_name?: string }) => String(f.full_name ?? "").trim()).filter(Boolean) : [];
    return {
      website: typeof c.website === "string" && /^https?:\/\//.test(c.website) ? c.website : null,
      teamSize: typeof c.team_size === "number" ? c.team_size : null,
      about: typeof c.one_liner === "string" ? c.one_liner : typeof c.long_description === "string" ? c.long_description.slice(0, 500) : null,
      location: typeof c.location === "string" ? c.location : null,
      founders,
    };
  } catch {
    return empty;
  }
}

// What a student can say they know about the startup, kept on the lead as
// plain facts (shown in Clients and given to the email writer).
export function startupFacts(s: { source: ListedStartup["source"]; stage?: string | null; industry?: string | null; sector?: string | null; years?: string | null; teamSize?: number | null }): string {
  const bits = [
    s.source === "yc" ? `Y Combinator${s.stage ? ` (${s.stage})` : ""}` : `Recognised by Startup India${s.stage ? `, ${s.stage.toLowerCase()} stage` : ""}`,
    s.sector || s.industry || "",
    s.teamSize ? `about ${s.teamSize} people` : s.years ? `${s.years} old` : "",
  ];
  return bits.filter(Boolean).join(" · ");
}
