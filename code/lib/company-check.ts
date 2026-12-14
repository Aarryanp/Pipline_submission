// "Check this company": before a student applies, Olostep Answers searches
// the live web and browses pages to tell them who the company is, whether it
// looks real, and anything worth knowing (a scam warning, unpaid "training
// fees"). Every fact comes with the pages it came from.
//
// 20 Olostep credits a check, so a company is checked once and the answer is
// shared by everyone for 30 days. Only type imports, so scripts can run it.

export type CompanyCheck = {
  org: string;
  website: string | null;
  whatTheyDo: string | null;
  founded: string | null;
  size: string | null;
  basedIn: string | null;
  // "real": a website and outside sources agree it's a real company.
  // "unclear": not enough found. "warning": someone reports a problem.
  verdict: "real" | "unclear" | "warning";
  warnings: string[];
  good: string[];
  sources: string[];
  checkedAt: string;
};

export const CHECK_FRESH_MS = 30 * 24 * 3600_000;

export type CheckOptions = {
  apiKey: string | null;
  cache: { get(key: string): Promise<unknown>; set(key: string, value: unknown): Promise<void> };
  log?: { credits: number; cached: boolean }[];
};

export const checkKey = (org: string) => `answer:company:${org.trim().toLowerCase().replace(/\s+/g, " ")}`;

// What we ask Olostep to fill in. Empty values = "find this"; the list holds one example item.
const FORMAT = {
  website: "",
  what_they_do: "",
  founded: "",
  employees: "",
  based_in: "",
  verdict: "",
  warnings: [""],
  good_signs: [""],
};

const clean = (v: unknown): string | null => {
  const s = typeof v === "string" ? v.trim() : "";
  return !s || /^(not_found|n\/a|unknown|none|null)$/i.test(s) ? null : s.slice(0, 240);
};
const list = (v: unknown): string[] =>
  Array.isArray(v) ? v.map(clean).filter((s): s is string => !!s).slice(0, 4) : [];

export function parseCheck(org: string, json: unknown, sources: unknown, now = new Date()): CompanyCheck {
  const j = (json ?? {}) as Record<string, unknown>;
  const v = String(j.verdict ?? "").toLowerCase();
  const warnings = list(j.warnings);
  const verdict: CompanyCheck["verdict"] = warnings.length || /warn|scam|fake|fraud/.test(v) ? "warning" : /real|legit|genuine/.test(v) ? "real" : "unclear";
  return {
    org,
    website: clean(j.website),
    whatTheyDo: clean(j.what_they_do),
    founded: clean(j.founded),
    size: clean(j.employees),
    basedIn: clean(j.based_in),
    verdict,
    warnings,
    good: list(j.good_signs),
    sources: (Array.isArray(sources) ? sources : []).filter((s): s is string => typeof s === "string" && /^https?:\/\//.test(s)).slice(0, 6),
    checkedAt: now.toISOString(),
  };
}

export async function checkCompany(org: string, role: string, opts: CheckOptions): Promise<CompanyCheck | null> {
  const key = checkKey(org);
  const saved = (await opts.cache.get(key)) as CompanyCheck | null;
  if (saved && Date.now() - Date.parse(saved.checkedAt) < CHECK_FRESH_MS) {
    opts.log?.push({ credits: 0, cached: true });
    return saved;
  }
  if (!opts.apiKey) return saved ?? null;

  const task =
    `A student in India found this job or internship listing online: "${role}" at "${org}". ` +
    `Find the company's own website and say in one plain sentence what the company does, when it was founded, roughly how many people work there and where it is based. ` +
    `Set verdict to "real" if its website and outside sources (news, LinkedIn, Glassdoor, MCA records) show it is a genuine company, "unclear" if you can't find enough, or "warning" if anyone reports it as a scam, asks students for fees or deposits, or doesn't pay. ` +
    `List short warnings (only ones a source actually reports) and short good signs. Don't guess.`;
  // [Olostep] Answers API (POST /v1/answers, json_format). Olostep searches
  // and browses the live web to answer "is this company real?" with sources,
  // before a student applies. Shared by all students for 30 days.
  const res = await fetch("https://api.olostep.com/v1/answers", {
    method: "POST",
    headers: { Authorization: `Bearer ${opts.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ task, json_format: FORMAT }),
    signal: AbortSignal.timeout(60_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error?.message ?? json?.message ?? `Olostep answered ${res.status}`);
  let content: unknown = json?.result?.json_content;
  if (typeof content === "string") {
    try {
      content = JSON.parse(content);
    } catch {
      content = {};
    }
  }
  const check = parseCheck(org, content, json?.result?.sources);
  opts.log?.push({ credits: 20, cached: false });
  await opts.cache.set(key, check);
  return check;
}
