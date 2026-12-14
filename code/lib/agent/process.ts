import { auditWebsite } from "@/lib/agent/olostep-audit";
import { draftEmail } from "@/lib/agent/email";
import { draftStartupEmail } from "@/lib/agent/startup-email";
import { isStartupKind } from "@/lib/startup-lists";
import { startupFactsFor } from "@/lib/startup-find";
import { qualityGate } from "@/lib/agent/gate";
import { askJson, hasAI } from "@/lib/gemini";
import { niceName, ownerName, rankEmails } from "@/lib/business-filter";
import { placeFor } from "@/lib/maps-find";
import type { PageRead } from "@/lib/olostep";
import type { AuditEvent } from "@/lib/site-audit";
import { measure } from "@/lib/pagespeed";
import { siteFacts } from "@/lib/skill-packs/facts";
import { findingsFor, needsNewSite, offerFor, packsFor } from "@/lib/skill-packs";
import { top3 } from "@/lib/skill-packs/types";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Finding, Student } from "@/lib/types";

// Steps 2–8 for ONE business (one server call each, so no call runs too long):
// read the site, measure it, list problems for the student's skill, run the
// quality gate, find an email, and write a draft. Nothing is sent: the draft
// waits in "Needs approval" until the student presses Approve.

export type ProcessResult = {
  companyId: string;
  name: string;
  stage: "skipped" | "audited" | "needs_approval";
  topProblem: string | null;
  note: string;
};

// The saved outcome for one business, without running anything (6 Dec):
// the screen asks for this when its live connection drops ("Load failed"
// in Safari) while the server keeps checking. null = not finished yet.
export async function savedResult(studentId: string, companyId: string): Promise<ProcessResult | null> {
  const db = createAdminClient();
  const { data: company } = await db.from("companies").select("id, name, claimed_by").eq("id", companyId).maybeSingle();
  if (!company || company.claimed_by !== studentId) return null;
  const { data: audit } = await db.from("audits").select("id, findings, passed_gate, skip_reason, created_at").eq("company_id", companyId).eq("student_id", studentId).maybeSingle();
  if (!audit) return null;
  const top = ((audit.findings as Finding[]) ?? []).find((f) => f.hard) ?? null;
  const res = (stage: ProcessResult["stage"], note: string): ProcessResult => ({ companyId, name: company.name, stage, topProblem: top?.evidence ?? null, note });
  if (!audit.passed_gate) return res("skipped", audit.skip_reason ?? "Skipped");
  const { data: pitch } = await db.from("pitches").select("id").eq("audit_id", audit.id).maybeSingle();
  if (pitch) return res("needs_approval", "Email drafted. Review and approve it in Clients.");
  // Passed, no draft yet: the email may still be being written.
  if (Date.now() - new Date(audit.created_at as string).getTime() < 120_000) return null;
  return res("audited", "No email draft yet: no email address found, the email wasn't written in time, or today's limit was reached. Check again in Clients.");
}

// What the agent is doing right now, for the live screen: Olostep's steps, then speed, then the verdict.
export type RunEvent = AuditEvent | { step: "speed"; label: string; detail?: string; ok: boolean; screenshot?: string | null };

export async function processCompany(opts: { studentId: string; searchId: string | null; companyId: string; skills: string[]; onEvent?: (e: RunEvent) => void }): Promise<ProcessResult> {
  const db = createAdminClient();
  const { studentId, companyId } = opts;

  const { data: company } = await db.from("companies").select("id, name, website, sector, city, claimed_by, crustdata_id").eq("id", companyId).maybeSingle();
  if (!company || company.claimed_by !== studentId) throw new Error("This business isn't on your list.");
  const co = company; // the same row, kept for the draft step below
  const result = (stage: ProcessResult["stage"], note: string, top: Finding | null = null): ProcessResult => ({ companyId, name: company.name, stage, topProblem: top?.evidence ?? null, note });

  const { data: studentRow } = await db.from("students").select("*").eq("id", studentId).maybeSingle();
  if (!studentRow) throw new Error("Save your profile first.");

  // Already done for this student? Don't redo it (and don't pay twice).
  const { data: existing } = await db.from("audits").select("id, findings, passed_gate, skip_reason").eq("company_id", companyId).eq("student_id", studentId).maybeSingle();
  if (existing) {
    const { data: pitch } = await db.from("pitches").select("id").eq("audit_id", existing.id).maybeSingle();
    const top = ((existing.findings as Finding[]) ?? []).find((f) => f.hard) ?? null;
    if (!existing.passed_gate) return result("skipped", existing.skip_reason ?? "Skipped", top);
    if (pitch) return result("needs_approval", "Already drafted.", top);
    // Passed earlier but has no draft yet (no email then, or the draft failed):
    // check it again below with today's rules. Reads and speed checks come
    // from the cache, so this costs no Olostep or Crustdata credits.
  }
  // Save the audit: update the earlier one if there is one, else add it.
  const saveAudit = async (row: { findings: Finding[]; passed_gate: boolean; skip_reason: string | null }) => {
    const fields = { ...row, search_id: opts.searchId, skill_type: opts.skills.join(",") };
    const { data } = existing
      ? await db.from("audits").update(fields).eq("id", existing.id).select("id").single()
      : await db.from("audits").insert({ ...fields, company_id: companyId, student_id: studentId }).select("id").single();
    return data!.id as string;
  };

  // 7 Dec: a startup from Startup India or YC is asked for work, not
  // pitched a website fix, so it takes its own short path (no speed test,
  // no website-problem gate).
  if (isStartupKind(company.sector)) return await startup();

  // Steps 2–3: read and measure. Both look in the cache first.
  if (!company.website) {
    const findings: Finding[] = [{ problem: "No website", evidence: "No website is listed for this business", source: "Crustdata", hard: true }];
    return await draft(await saveAudit({ findings, passed_gate: true, skip_reason: null }), findings, null);
  }
  // Olostep maps and reads the site while Google measures its speed on a phone.
  const website = company.website;
  const [audit, speed] = await Promise.all([
    // [Olostep] The full Olostep site audit (lib/site-audit.ts) runs here, next
    // to Google's speed test. Its findings decide if a business gets an email.
    auditWebsite(website, opts.onEvent),
    measure(website).then((sp) => {
      const r = sp.status === "measured" ? sp.report : null;
      opts.onEvent?.(
        r
          ? { step: "speed", label: r.performance !== null ? `Phone speed ${r.performance}/100` : "Measured on a phone", detail: r.loadSeconds ? `Main content shows after ${r.loadSeconds} s` : undefined, ok: (r.performance ?? 100) >= 50 && (r.loadSeconds ?? 0) < 10, screenshot: r.screenshot ?? null }
          : { step: "speed", label: sp.status === "failed" ? "Google couldn't load it on a phone" : "Speed check unavailable", ok: false },
      );
      return sp;
    }),
  ]);
  // Found by an Olostep web search? Its name came from a page title, so use the name on their own site.
  const realName = audit.profile?.business_name?.trim();
  if (!company.crustdata_id && realName && realName.length <= 80 && realName !== company.name && !audit.parked) {
    await db.from("companies").update({ name: realName }).eq("id", companyId);
    company.name = realName;
  }
  const page: PageRead = audit.opens
    ? { status: "read", url: website, markdown: audit.pageText }
    : audit.openError === "Not read"
      ? { status: "not_read", url: website }
      : { status: "failed", url: website, error: audit.openError ?? "Did not open" };
  const facts = siteFacts(website, page, speed);
  // Olostep read more than the home page, so trust what it found across all pages.
  facts.parked = facts.parked || audit.parked;
  facts.emails = audit.parked ? [] : audit.emails;
  facts.hasPhone = facts.hasPhone || audit.hasPhone;
  facts.hasWhatsApp = facts.hasWhatsApp || audit.hasWhatsApp;
  facts.hasBooking = facts.hasBooking || audit.hasBooking;
  facts.copyrightYear = audit.copyrightYear ?? facts.copyrightYear;
  // A wrong certificate isn't a dead site: browsers show a warning first. Olostep's finding says so.
  if (audit.tlsBroken) facts.opens = speed.status === "measured" ? true : null;
  const checked = page.status !== "not_read" || speed.status !== "unavailable";
  if (!checked) {
    // Not saved as an audit, so it can be checked later once a tool is available.
    return result("audited", "Not checked yet: this site hasn't been read before, new reads are switched off, and PageSpeed has no key.");
  }
  await db.from("companies").update({ website_status: facts.parked ? "parked" : facts.opens === false ? "dead" : "live" }).eq("id", companyId);

  // Step 4: problems for this skill + the quality gate.
  const packs = packsFor(opts.skills);
  // Olostep's own problems (broken links, certificate warning, no page title) join the skill pack's.
  const extra = audit.findings.filter((f) => f.hard && /^(Broken links|Security warning in browsers|No page title)$/.test(f.problem));
  const fromPacks = findingsFor(packs, facts).filter((f) => !extra.some((x) => x.problem === f.problem));
  // 8 Dec: a speed score can be argued with ("maybe it's my internet"), a
  // broken link can't. So any other measured problem leads, and speed comes
  // after it (the headline in Clients and the email both use the first one).
  const isSpeed = (f: Finding) => f.hard && /^(Slow on phones|Heavy pages)$/.test(f.problem);
  const findings = top3([...extra, ...fromPacks]).sort((a, b) => Number(isSpeed(a) && b.hard) - Number(isSpeed(b) && a.hard));
  let gate = qualityGate(findings, { checked });

  // Clean-up: Crustdata labels some traders and clubs as clinics. Gemini reads
  // the page and says if this really is the kind of business searched for.
  // Not for parked or dead sites: their page is a "for sale" notice, not the business.
  if (gate.passed && hasAI() && page.status === "read" && !facts.parked && facts.opens !== false && company.sector) {
    try {
      const v = await askJson<{ matches: boolean; reason: string }>(
        `Business name: ${company.name}\nSearched for: ${company.sector}\nHome page text (start):\n${facts.pageText.slice(0, 3000)}\n\nIs this business really a "${company.sector}" type of business that serves customers directly? Answer matches true or false, and a short reason (max 12 words).`,
        { type: "object", properties: { matches: { type: "boolean" }, reason: { type: "string" } }, required: ["matches", "reason"] },
        { temperature: 0 },
      );
      if (!v.matches) gate = { passed: false, reason: `Not a ${company.sector.toLowerCase()} business: ${v.reason}` };
    } catch {
      // If Gemini is down, keep going; the student still reviews every pitch.
    }
  }

  // Failed only because the speed check couldn't run? Don't save a "skip",
  // so the next search checks it again once PageSpeed works.
  if (!gate.passed && speed.status === "unavailable" && !gate.reason.startsWith("Not a "))
    return result("skipped", "No problem found yet, but the speed check couldn't run (PageSpeed key missing). It will be checked again next time.", findings[0] ?? null);

  const auditId = await saveAudit({ findings, passed_gate: gate.passed, skip_reason: gate.passed ? null : gate.reason });
  if (!gate.passed) return result("skipped", gate.reason, findings[0] ?? null);

  // Step 5: find the person. Saved contacts first, then what Olostep found on
  // their pages. 6 Dec ("nobody's going to read my email"): the best address
  // wins, not the first one: a person at the business, then the owner's own
  // Gmail, then info@. No-reply, careers or admissions boxes and the web
  // designer's address in the footer are never used. The owner's name from
  // their own site goes with it, so the email can greet them by name.
  const { data: contacts } = await db.from("contacts").select("id, email, phone").eq("company_id", companyId);
  const best = rankEmails([...(audit.profile?.email ? [audit.profile.email] : []), ...facts.emails], website)[0];
  const usable = rankEmails((contacts ?? []).flatMap((c) => (c.email ? [c.email as string] : [])), website);
  if (best && !usable.includes(best))
    await db.from("contacts").insert({ company_id: companyId, email: best, name: audit.parked ? null : ownerName(audit.profile?.people), source: "website (Olostep)" });
  if (!(contacts ?? []).some((c) => c.phone) && audit.profile?.phone && !audit.parked)
    await db.from("contacts").insert({ company_id: companyId, phone: audit.profile.phone, source: "website (Olostep)" });
  // No good email and no phone on their site: use the phone from Google Maps,
  // so the student can call or WhatsApp them instead (6 Dec).
  else if (!best && !usable.length && !(contacts ?? []).some((c) => c.phone)) {
    const onMaps = await placeFor(co.name, co.city ?? null, website).catch(() => null);
    if (onMaps?.found && onMaps.place.phone) await db.from("contacts").insert({ company_id: companyId, phone: onMaps.place.phone, source: "Google Maps" });
  }
  const about = audit.parked ? null : [audit.profile?.tagline, audit.profile?.services?.length ? `Services: ${audit.profile.services.slice(0, 6).join(", ")}` : "", audit.profile?.address ? `Address: ${audit.profile.address}` : ""].filter(Boolean).join("\n") || null;
  return await draft(auditId, findings, about);

  // A startup: read its site for an email and what it does, then write the
  // "can I help?" email. Its careers or HR box is fine to write to here.
  async function startup(): Promise<ProcessResult> {
    const facts = await startupFactsFor(co.crustdata_id ?? null);
    const fromList = co.crustdata_id?.startsWith("yc:") ? "Y Combinator's directory" : "Startup India";
    const info: Finding = { problem: "About this startup", evidence: (facts ?? "").split("\n")[0] || `Listed on ${fromList}`, source: fromList, hard: false };
    if (!co.website) return result("skipped", "No website listed, so no email to write to.");
    // [Olostep] Site audit for each found business (map, scrape, parsers, llm_extract).
    const audit = await auditWebsite(co.website, opts.onEvent);
    if (audit.openError === "Not read") return result("audited", "Not checked yet: new reads are switched off and this site hasn't been read before.");
    if (audit.parked || !audit.opens) {
      await saveAudit({ findings: [info], passed_gate: false, skip_reason: "Their website doesn't open, so there's no one to write to." });
      return result("skipped", "Their website doesn't open, so there's no one to write to.");
    }
    const auditId = await saveAudit({ findings: [info], passed_gate: true, skip_reason: null });
    const { data: contacts } = await db.from("contacts").select("id, name, email").eq("company_id", companyId).not("email", "is", null);
    const found = rankEmails([...(audit.profile?.email ? [audit.profile.email] : []), ...audit.emails], co.website, { forWork: true });
    const founder = facts?.match(/Founders: ([^,\n]+)/)?.[1]?.trim() ?? ownerName(audit.profile?.people);
    if (found[0] && !(contacts ?? []).some((c) => c.email === found[0])) await db.from("contacts").insert({ company_id: companyId, email: found[0], name: /^(careers?|jobs?|hr|hiring|recruit|talent|people|internships?|info|hello|contact)/i.test(found[0]) ? null : founder, source: "website (Olostep)" });
    const { data: withEmail } = await db.from("contacts").select("id, name, email").eq("company_id", companyId).not("email", "is", null);
    const order = rankEmails((withEmail ?? []).map((c) => c.email as string), co.website, { forWork: true });
    const contact = (withEmail ?? []).filter((c) => order.includes(c.email as string)).sort((a, b) => order.indexOf(a.email as string) - order.indexOf(b.email as string))[0] ?? null;
    if (!contact) return result("audited", "No email on their website yet. Try their LinkedIn or the contact form on their site.");
    if (!hasAI()) return result("audited", "Found an email. Writing it needs an AI key.");
    const { data: drafted } = await db.from("pitches").select("id").eq("audit_id", auditId).maybeSingle();
    if (drafted) return result("needs_approval", "Already drafted.");

    const student = studentRow as Student;
    const ist = 5.5 * 3600 * 1000;
    const nowIst = new Date(Date.now() + ist);
    const since = new Date(Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate()) - ist).toISOString();
    const { count } = await db.from("pitches").select("id", { count: "exact", head: true }).eq("student_id", studentId).gte("created_at", since);
    if ((count ?? 0) >= (student.daily_limit ?? 15)) return result("audited", `Daily limit of ${student.daily_limit ?? 15} new emails reached. Run again tomorrow.`);
    const about = [audit.profile?.tagline, audit.profile?.services?.length ? `What they do: ${audit.profile.services.slice(0, 6).join(", ")}` : ""].filter(Boolean).join("\n") || null;
    let mail: Awaited<ReturnType<typeof draftStartupEmail>>;
    try {
      mail = await draftStartupEmail({ student, company: co, contactName: niceName(contact.name), facts, about });
    } catch {
      return result("audited", "Found an email, but the email writer was busy. Press Check it now in a minute to write it.");
    }
    const { error: saveError } = await db.from("pitches").insert({
      audit_id: auditId,
      student_id: studentId,
      company_id: companyId,
      contact_id: contact.id,
      pitch_type: "generic",
      email_subject: mail.subject,
      email_body: mail.body,
      status: "draft",
    });
    if (saveError) throw new Error(`The draft was written but couldn't be saved: ${saveError.message}`);
    return result("needs_approval", mail.passes ? "Email drafted. Review and approve it in Clients." : `Email drafted, but fix before approving: ${mail.problems.join("; ")}`);
  }

  // Steps 6–8: page link + email draft, saved as a pitch with status "draft".
  async function draft(auditId: string, list: Finding[], about: string | null): Promise<ProcessResult> {
    const top = list.find((f) => f.hard) ?? null;
    // The best saved address (see step 5), never a no-reply or a stranger's.
    const { data: withEmail } = await db.from("contacts").select("id, name, email, phone").eq("company_id", companyId).not("email", "is", null).order("created_at");
    const order = rankEmails((withEmail ?? []).map((c) => c.email as string), co.website);
    const contact = (withEmail ?? []).filter((c) => order.includes(c.email as string)).sort((a, b) => order.indexOf(a.email as string) - order.indexOf(b.email as string))[0] ?? null;
    if (!contact) {
      const { data: phone } = await db.from("contacts").select("phone").eq("company_id", companyId).not("phone", "is", null).limit(1).maybeSingle();
      return result("audited", phone?.phone ? `Real problem found, but no email. Phone: ${phone.phone}` : "Real problem found, but no email or phone yet.", top);
    }
    if (!hasAI()) return result("audited", "Real problem found. The email draft needs an AI key.", top);

    const student = studentRow as Student;
    // Daily limit: at most this many new drafts a day (India time).
    const ist = 5.5 * 3600 * 1000;
    const nowIst = new Date(Date.now() + ist);
    const since = new Date(Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate()) - ist).toISOString();
    const { count } = await db.from("pitches").select("id", { count: "exact", head: true }).eq("student_id", studentId).gte("created_at", since);
    if ((count ?? 0) >= (student.daily_limit ?? 15)) return result("audited", `Daily limit of ${student.daily_limit ?? 15} new pitches reached. Run again tomorrow.`, top);

    const slug = `${co.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40)}-${Math.random().toString(36).slice(2, 7)}`;
    const site = (process.env.NEXT_PUBLIC_SITE_URL || "https://pitch-proof.vercel.app").replace(/\/$/, "");
    const newSite = needsNewSite(list);
    // Gemini busy or over its free limit: keep what was found and say so,
    // instead of failing the whole check. Checking it again writes the email
    // (the reads and speed test come from the cache, so it costs no credits).
    let mail: Awaited<ReturnType<typeof draftEmail>>;
    try {
      mail = await draftEmail({ student, company: co, contactName: niceName(contact.name), findings: list, offer: offerFor(packsFor(opts.skills), newSite), pageUrl: `${site}/p/${slug}`, newSite, about });
    } catch {
      return result("audited", "Real problem found and an email address, but the email writer (Gemini) was busy. Press Check it now in Clients in a minute to write it.", top);
    }
    const { error: saveError } = await db.from("pitches").insert({
      audit_id: auditId,
      student_id: studentId,
      company_id: companyId,
      contact_id: contact.id,
      pitch_type: "audit",
      page_slug: slug,
      email_subject: mail.subject,
      email_body: mail.body,
      status: "draft",
    });
    if (saveError) throw new Error(`The draft was written but couldn't be saved: ${saveError.message}`);
    // Step 6 (new home page + link) is off since 6 Dec: Aarryan wants no made
    // websites or preview pages; the email itself carries the proof.
    return result("needs_approval", mail.passes ? "Email drafted. Review and approve it in Leads." : `Email drafted, but fix before approving: ${mail.problems.join("; ")}`, top);
  }
}

