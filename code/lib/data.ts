// Reads data for the screens. Runs on the server only.
// Each function returns real rows from Supabase when there are some, and
// falls back to sample data (lib/sample-data.ts) otherwise, with
// `sample: true` so the screen can say so.

import { cache } from "react";
import { badName, nameFromDomain, notABusinessSite, siteDomain } from "@/lib/business-filter";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fixesFor, makeFixFor, type FixPage } from "@/lib/agent/fix";
import { needsNewSite } from "@/lib/skill-packs";
import { hasAI } from "@/lib/gemini";
import {
  getSamplePitch,
  sampleCompanyPage,
  sampleFixPage,
  sampleLeads,
  samplePortfolio,
  sampleResults,
  sampleStudent,
} from "@/lib/sample-data";
import type {
  CompanyPageData,
  Finding,
  LeadCard,
  PitchDetail,
  PitchStatus,
  PortfolioItem,
  Stage,
  Student,
  TrackedItem,
  TrackStatus,
} from "@/lib/types";
import { sampleOpportunities } from "@/lib/sample-opportunities";
import { studentForMatch } from "@/lib/agent/opportunities";
import type { StudentForMatch } from "@/lib/match";
import { weakness } from "@/lib/maps-parse";
import { followUpDraft, followUpState } from "@/lib/follow-ups";
import { threadInfo, type ThreadInfo } from "@/lib/thread-server";
import { savedFrames } from "@/lib/pagespeed";
import { withNotForMe } from "@/lib/not-for-me-server";

export type Viewer = { userId: string; email: string | null; student: Student | null };

// Who is signed in, and their student row if they've saved a profile.
// cache(): the page and the layout share one lookup per request.
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data: student } = await supabase.from("students").select("*").eq("id", user.id).maybeSingle();
  return { userId: user.id, email: user.email, student: (student as Student) ?? null };
});

export async function getProfile(): Promise<{
  viewer: Viewer | null;
  student: Student;
  portfolio: PortfolioItem[];
  sample: boolean;
}> {
  const viewer = await getViewer();
  if (!viewer) return { viewer, student: sampleStudent, portfolio: samplePortfolio, sample: true };
  const supabase = await createClient();
  const { data: items } = await supabase
    .from("portfolio_items")
    .select("*")
    .eq("student_id", viewer.userId)
    .order("created_at");
  const empty: Student = {
    id: viewer.userId,
    name: "",
    bio: null,
    photo_url: null,
    year_or_grad: null,
    goal: null,
    skill_types: [],
    city: null,
    voice_samples: [],
    daily_limit: 15,
  };
  return { viewer, student: viewer.student ?? empty, portfolio: (items as PortfolioItem[]) ?? [], sample: false };
}

function stageFor(status: PitchStatus): Stage {
  if (status === "draft" || status === "approved") return "needs_approval";
  if (status === "skipped" || status === "declined") return "skipped";
  return status;
}

type AuditRow = { id: string; company_id: string; findings: Finding[]; passed_gate: boolean; skip_reason: string | null };
type PitchRow = { id: string; company_id: string; status: PitchStatus };
type CompanyRow = { id: string; name: string; sector: string | null; city: string | null; website: string | null };

export const getLeads = cache(async (): Promise<{ leads: LeadCard[]; sample: boolean; signedIn: boolean; hasProfile: boolean }> => {
  const viewer = await getViewer();
  if (!viewer) return { leads: sampleLeads, sample: true, signedIn: false, hasProfile: false };
  const hasProfile = Boolean(viewer.student);

  const supabase = await createClient();
  const [{ data: companies }, { data: audits }, { data: pitches }] = await Promise.all([
    supabase.from("companies").select("id, name, sector, city, website").eq("claimed_by", viewer.userId),
    supabase.from("audits").select("id, company_id, findings, passed_gate, skip_reason").eq("student_id", viewer.userId),
    supabase.from("pitches").select("id, company_id, status").eq("student_id", viewer.userId),
  ]);

  const rows = (companies as CompanyRow[]) ?? [];
  // Signed in with no businesses yet: an empty list, never example ones.
  if (rows.length === 0) return { leads: [], sample: false, signedIn: true, hasProfile };

  // Listings, apps and news sites found before the 6 Dec clean-up are left
  // out (unless there's already a pitch), and page titles like "Contact Us"
  // show the name from the web address instead.
  // Sent pitches with no reply in 4 days get a follow-up to approve.
  const sentIds = ((pitches as PitchRow[] | null) ?? []).filter((p) => p.status === "sent" || p.status === "opened").map((p) => p.id);
  const threads = sentIds.length ? await threadInfo(sentIds).catch(() => ({}) as Record<string, ThreadInfo>) : {};
  const shown = rows.filter((c) => !c.website || !notABusinessSite(c.website) || (pitches as PitchRow[] | null)?.some((p) => p.company_id === c.id));
  const leads = shown.map((c): LeadCard => {
    const audit = (audits as AuditRow[] | null)?.find((a) => a.company_id === c.id);
    const pitch = (pitches as PitchRow[] | null)?.find((p) => p.company_id === c.id);
    const firstHard = audit?.findings?.find((f) => f.hard) ?? audit?.findings?.[0];
    let stage: Stage = "found";
    if (pitch) stage = stageFor(pitch.status);
    else if (audit && !audit.passed_gate) stage = "skipped";
    else if (audit) stage = "audited";
    return {
      key: c.id,
      companyName: badName(c.name) && c.website ? nameFromDomain(siteDomain(c.website) ?? c.website, c.city ?? "") : c.name,
      sector: c.sector,
      city: c.city,
      website: c.website,
      stage,
      pitchId: pitch?.id ?? null,
      topProblem: firstHard?.evidence ?? null,
      skipReason: audit?.skip_reason ?? (pitch?.status === "declined" ? "Said no" : null),
      weakness: weakness(audit?.findings),
      followUpDue: Boolean(pitch && threads[pitch.id] && followUpState(pitch.status, threads[pitch.id].messages, threads[pitch.id].stopped).state === "due"),
    };
  });
  return { leads, sample: false, signedIn: true, hasProfile };
});

const PITCH_COLUMNS =
  "id, status, pitch_type, page_slug, fix_url, email_subject, email_body, personal_line, companies(name, website, sector, city), contacts(name, role, email, source), audits(findings)";

// Supabase returns linked rows as objects here (each pitch has one of each).
type PitchJoinRow = {
  id: string;
  status: PitchStatus;
  pitch_type: "audit" | "generic";
  page_slug: string | null;
  fix_url: string | null;
  email_subject: string | null;
  email_body: string | null;
  personal_line: string | null;
  companies: PitchDetail["company"];
  contacts: PitchDetail["contact"];
  audits: { findings: Finding[] } | null;
};

function toPitchDetail(row: PitchJoinRow): PitchDetail {
  return {
    id: row.id,
    status: row.status,
    pitchType: row.pitch_type,
    pageSlug: row.page_slug,
    fixUrl: row.fix_url,
    emailSubject: row.email_subject ?? "",
    emailBody: row.email_body ?? "",
    personalLine: row.personal_line ?? "",
    company: row.companies,
    contact: row.contacts,
    findings: row.audits?.findings ?? [],
  };
}

// Adds what happened after the first email (follow-ups, answers) to each
// sent pitch. Drafts and samples are left as they are.
async function withThreads<T extends { pitch: PitchDetail; sample: boolean }>(rows: T[]): Promise<T[]> {
  const sent = rows.filter((r) => !r.sample && !["draft", "approved", "skipped"].includes(r.pitch.status));
  if (!sent.length) return rows;
  const info = await threadInfo(sent.map((r) => r.pitch.id)).catch(() => ({}) as Record<string, ThreadInfo>);
  for (const r of sent) {
    const t = info[r.pitch.id];
    if (!t) continue;
    const followUp = followUpState(r.pitch.status, t.messages, t.stopped);
    const top = r.pitch.findings.find((f) => f.hard) ?? r.pitch.findings[0];
    const draft =
      followUp.state === "due" || followUp.state === "waiting"
        ? followUpDraft({
            kind: followUp.kind,
            firstSubject: r.pitch.emailSubject,
            contactName: r.pitch.contact?.name ?? null,
            companyName: r.pitch.company.name,
            studentName: t.studentName,
            problem: top?.problem ?? "a problem on the website",
            evidence: top?.evidence ?? "",
            forWork: r.pitch.pitchType === "generic",
          })
        : null;
    r.pitch.thread = { followUp, draft, stopped: t.stopped, answers: t.answers };
  }
  return rows;
}

export async function getPitch(id: string): Promise<{ pitch: PitchDetail | null; sample: boolean }> {
  if (id.startsWith("sample-")) return { pitch: getSamplePitch(id), sample: true };
  const supabase = await createClient();
  const { data } = await supabase.from("pitches").select(PITCH_COLUMNS).eq("id", id).maybeSingle();
  if (!data) return { pitch: null, sample: false };
  const [row] = await withThreads([{ sample: false, pitch: toPitchDetail(data as unknown as PitchJoinRow) }]);
  return row;
}

// Many pitches in one trip to the database (the Clients inbox loads every
// pitch at once, so picking a business or a filter is instant).
export async function getPitches(ids: string[]): Promise<Record<string, { pitch: PitchDetail; sample: boolean }>> {
  const out: Record<string, { pitch: PitchDetail; sample: boolean }> = {};
  const real: string[] = [];
  for (const id of ids) {
    if (id.startsWith("sample-")) {
      const pitch = getSamplePitch(id);
      if (pitch) out[id] = { pitch, sample: true };
    } else real.push(id);
  }
  if (real.length > 0) {
    const supabase = await createClient();
    const { data } = await supabase.from("pitches").select(PITCH_COLUMNS).in("id", real);
    for (const row of (data ?? []) as unknown as PitchJoinRow[]) out[row.id] = { pitch: toPitchDetail(row), sample: false };
  }
  await withThreads(Object.values(out));
  return out;
}

// Every pitch of the signed-in student, with its business, contact and audit,
// in one trip that runs alongside getLeads (Clients used to wait for the
// leads first, then ask for these: two trips to the database instead of one).
export async function getMyPitches(): Promise<Record<string, { pitch: PitchDetail; sample: boolean }>> {
  const viewer = await getViewer();
  if (!viewer) return getPitches(sampleLeads.flatMap((l) => (l.pitchId ? [l.pitchId] : [])));
  const supabase = await createClient();
  const { data } = await supabase.from("pitches").select(PITCH_COLUMNS).eq("student_id", viewer.userId);
  const out: Record<string, { pitch: PitchDetail; sample: boolean }> = {};
  for (const row of (data ?? []) as unknown as PitchJoinRow[]) out[row.id] = { pitch: toPitchDetail(row), sample: false };
  await withThreads(Object.values(out));
  return out;
}

const EMPTY_RESULTS: typeof sampleResults = { sent: 0, opened: 0, replied: 0, positive: 0, audit: { sent: 0, replied: 0 }, generic: { sent: 0, replied: 0 }, skillGaps: [] };

export async function getResults(): Promise<{ results: typeof sampleResults; sample: boolean }> {
  const viewer = await getViewer();
  if (!viewer) return { results: sampleResults, sample: true };
  const supabase = await createClient();
  const [{ data: pitches }, { data: views }, { data: replies }, { data: gaps }] = await Promise.all([
    supabase.from("pitches").select("id, status, pitch_type").eq("student_id", viewer.userId),
    supabase.from("page_views").select("pitch_id"),
    supabase.from("messages").select("pitch_id, reply_label").eq("kind", "reply"),
    supabase.from("skill_gaps").select("missing_skill, company_count").eq("student_id", viewer.userId),
  ]);
  const sent = (pitches ?? []).filter((p) => ["sent", "opened", "replied", "declined"].includes(p.status));
  // Signed in with nothing sent yet: real zeros, never example numbers.
  if (sent.length === 0) return { results: { ...EMPTY_RESULTS, skillGaps: (gaps ?? []).map((g) => ({ skill: g.missing_skill, count: g.company_count })) }, sample: false };
  const repliedIds = new Set((replies ?? []).map((r) => r.pitch_id));
  const byType = (t: string) => {
    const s = sent.filter((p) => p.pitch_type === t);
    return { sent: s.length, replied: s.filter((p) => repliedIds.has(p.id)).length };
  };
  return {
    sample: false,
    results: {
      sent: sent.length,
      opened: new Set((views ?? []).map((v) => v.pitch_id)).size,
      replied: repliedIds.size,
      positive: (replies ?? []).filter((r) => r.reply_label === "positive").length,
      audit: byType("audit"),
      generic: byType("generic"),
      skillGaps: (gaps ?? []).map((g) => ({ skill: g.missing_skill, count: g.company_count })),
    },
  };
}

// The public company page. Companies don't sign in, so this reads with the
// server-only secret key and returns only what the page shows.
export async function getCompanyPage(slug: string): Promise<CompanyPageData | null> {
  if (slug === "sample") return sampleCompanyPage;
  if (!process.env.SUPABASE_SECRET_KEY) return null;
  const supabase = createAdminClient();
  const { data } = await supabase
    .from("pitches")
    .select("id, status, student_id, companies(name, city, website), audits(findings), students(name, city, bio, photo_url)")
    .eq("page_slug", slug)
    .neq("status", "declined")
    .maybeSingle();
  if (!data) return null;
  const row = data as unknown as {
    id: string;
    student_id: string;
    companies: { name: string; city: string | null; website: string | null };
    audits: { findings: Finding[] } | null;
    students: { name: string; city: string | null; bio: string | null; photo_url: string | null };
  };
  const [{ data: items }, frames] = await Promise.all([
    supabase.from("portfolio_items").select("title, one_line, link, skill_tag").eq("student_id", row.student_id).limit(3),
    savedFrames(row.companies.website),
  ]);
  // Count the visit (blueprint step 10 uses this to decide follow-ups).
  await supabase.from("page_views").insert({ pitch_id: row.id });
  return {
    slug,
    student: { name: row.students.name, city: row.students.city, bio: row.students.bio, photoUrl: row.students.photo_url, email: null, phone: null },
    company: { name: row.companies.name, city: row.companies.city },
    frames,
    findings: (row.audits?.findings ?? []).filter((f) => f.hard),
    newSite: needsNewSite(row.audits?.findings ?? []),
    fixes: fixesFor(row.audits?.findings ?? []),
    previewUrl: needsNewSite(row.audits?.findings ?? []) ? `/p/${slug}/preview` : null,
    projects: (items ?? []).map((i) => ({ title: i.title, oneLine: i.one_line, link: i.link, skillTag: i.skill_tag })),
  };
}

// Step 6: the new home page for one company page. Made the first time it's
// needed (from pages we already read, so no new credits) and saved on the
// pitch, so later visits are instant.
export async function getFixPreview(slug: string): Promise<{ fix: FixPage; studentName: string } | null> {
  if (slug === "sample") return { fix: sampleFixPage, studentName: sampleCompanyPage.student.name };
  if (!process.env.SUPABASE_SECRET_KEY) return null;
  const db = createAdminClient();
  const { data } = await db
    .from("pitches")
    .select("id, fix, company_id, companies(name, website, city, sector), students(name), audits(findings)")
    .eq("page_slug", slug)
    .neq("status", "declined")
    .maybeSingle();
  if (!data) return null;
  const row = data as unknown as {
    id: string;
    fix: FixPage | null;
    company_id: string;
    companies: { name: string; website: string | null; city: string | null; sector: string | null };
    students: { name: string };
    audits: { findings: Finding[] } | null;
  };
  // A new page only for businesses with no working website.
  if (!needsNewSite(row.audits?.findings ?? [])) return null;
  if (row.fix) return { fix: row.fix, studentName: row.students.name };
  if (!hasAI()) return null;
  const fix = await makeFixFor(row.company_id, row.companies);
  await db.from("pitches").update({ fix, fix_url: `/p/${slug}/preview` }).eq("id", row.id);
  return { fix, studentName: row.students.name };
}

// ---------- Opportunity hub (3 Dec) ----------

// Everything the student saved or applied to. Signed out: a small example board.
export const getTracked = cache(async (): Promise<{ items: TrackedItem[]; sample: boolean; signedIn: boolean; needsSetup: boolean }> => {
  const viewer = await getViewer();
  if (!viewer) return { items: sampleTracked(), sample: true, signedIn: false, needsSetup: false };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tracked_items")
    .select("id, ref, status, data, note, updated_at, kit_sources:kit->sources")
    .eq("student_id", viewer.userId)
    .order("updated_at", { ascending: false });
  if (error) return { items: [], sample: false, signedIn: true, needsSetup: /tracked_items/.test(error.message) };
  // joined: it has a checklist, so Opportunities shows "Open your checklist" instead of Join (8 Dec).
  const items = ((data ?? []) as (TrackedItem & { kit_sources?: unknown })[]).map(({ kit_sources, ...t }) => ({ ...t, joined: kit_sources != null }));
  return { items, sample: false, signedIn: true, needsSetup: false };
});

function sampleTracked(): TrackedItem[] {
  const statuses: TrackStatus[] = ["saved", "saved", "applied", "applied", "interview", "offer"];
  return sampleOpportunities.slice(0, statuses.length).map((o, i) => ({
    id: `sample-${i}`,
    ref: o.id,
    status: statuses[i],
    data: o,
    note: null,
    updated_at: `2026-12-0${3 - Math.min(i, 2)}T10:00:00+05:30`,
  }));
}

// The student used for matching. Signed out (or no profile yet): an example
// student who builds websites and wants internships and hackathons.
export async function getMatchProfile(): Promise<{ student: StudentForMatch; name: string | null; example: boolean; signedIn: boolean }> {
  const viewer = await getViewer();
  const s = viewer?.student;
  if (!s || (!s.skill_types?.length && !s.interests?.length && !s.resume)) {
    return { student: { skills: ["web", "design"], goals: ["internship", "freelance"], interests: [], city: s?.city ?? "Nagpur", year: null }, name: s?.name ?? null, example: true, signedIn: Boolean(viewer) };
  }
  return { student: await withNotForMe(studentForMatch(s), viewer?.userId), name: s.name, example: false, signedIn: true };
}

// The numbers at the top of Profile (6 Dec, Aarryan: "how many internships
// and jobs we landed… how many businesses we have done"). Counted from your
// own rows: landed = marked Selected in My applications; applied = applied
// or further; events joined = hackathons and competitions you joined;
// businesses emailed = pitches sent, and how many replied.
export type ProfileStats = { landed: number; applied: number; joined: number; emailed: number; replied: number };
export async function getProfileStats(): Promise<{ stats: ProfileStats; sample: boolean }> {
  const viewer = await getViewer();
  if (!viewer) return { stats: { landed: 2, applied: 14, joined: 3, emailed: 9, replied: 2 }, sample: true };
  const supabase = await createClient();
  const [{ data: tracked }, { data: pitches }] = await Promise.all([
    supabase.from("tracked_items").select("status, kit, data").eq("student_id", viewer.userId),
    supabase.from("pitches").select("status").eq("student_id", viewer.userId),
  ]);
  const rows = (tracked ?? []) as { status: string; kit: unknown; data: { kind?: string } | null }[];
  const sent = (pitches ?? []).filter((p) => ["sent", "opened", "replied", "declined"].includes(p.status as string));
  return {
    stats: {
      landed: rows.filter((r) => r.status === "offer").length,
      applied: rows.filter((r) => ["applied", "interview", "offer"].includes(r.status) && !r.kit).length,
      joined: rows.filter((r) => Boolean(r.kit)).length,
      emailed: sent.length,
      replied: sent.filter((p) => p.status === "replied" || p.status === "declined").length,
    },
    sample: false,
  };
}
