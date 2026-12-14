import { askJson } from "@/lib/gemini";
import { BANNED_PHRASES, checkEmail, MAX_WORDS, MIN_WORDS } from "@/lib/pitch-rules";
import { cleanResume } from "@/lib/resume";
import type { Student } from "@/lib/types";
import { TONES, type Draft, type Tone } from "@/lib/agent/email";

// 7 Dec: the first email to a startup that has no job post. Unlike a
// business pitch, there's no website problem to prove: the student asks for
// work (an internship, a project, a role), with their own proof (a project
// or past work from their resume) and one real thing about the startup from
// its own website or its Startup India / YC page. Same rules as every email:
// banned phrases, 75–150 words, an easy no. At most one link: the student's
// own portfolio or GitHub, if their resume has one.

const schema = { type: "object", properties: { subject: { type: "string" }, body: { type: "string" } }, required: ["subject", "body"] };

// What the student is after, from their goal.
function asking(goal: string | null): string {
  const goals = (goal ?? "").split(",");
  if (goals.includes("internship")) return "an internship";
  if (goals.includes("job")) return "a junior role";
  return "a small paid project to start with";
}

// The student's own proof, from their resume: their best project or past work,
// skills, and one link (portfolio first, then GitHub).
export function studentProof(student: Student): { proof: string; link: string | null; skills: string } {
  const r = cleanResume(student.resume);
  const project = r.projects.find((p) => p.name && p.points.length) ?? r.projects[0];
  const job = r.experience[0];
  const proof = [
    project ? `Project: ${project.name}${project.points.length ? ` (${project.points.slice(0, 2).join("; ")})` : ""}` : "",
    job ? `Experience: ${job.role} at ${job.org}${job.points[0] ? ` (${job.points[0]})` : ""}` : "",
    r.achievements[0] ? `Achievement: ${r.achievements[0]}` : "",
  ].filter(Boolean).join("\n");
  const links = [...r.links, ...r.projects.map((p) => p.link)].filter((l) => /^https?:\/\//i.test(l ?? ""));
  const link = links.find((l) => !/linkedin\.com/i.test(l) && !/github\.com/i.test(l)) ?? links.find((l) => /github\.com/i.test(l)) ?? null;
  const skills = (r.skills.length ? r.skills.map((s) => s.name) : student.skill_types).slice(0, 6).join(", ");
  return { proof, link, skills };
}

export async function draftStartupEmail(opts: {
  student: Student;
  company: { name: string; city: string | null };
  contactName: string | null;
  facts: string | null; // from Startup India / YC (stage, sector, what they do)
  about: string | null; // what their own website says
  tone?: Tone;
}): Promise<Draft> {
  const { student, company } = opts;
  const tone = opts.tone ?? "friendly";
  const { proof, link, skills } = studentProof(student);
  const greet = opts.contactName ? `Hi ${opts.contactName.split(/\s+/)[0]},` : `Hi ${company.name} team,`;
  const want = asking(student.goal);

  const base = `You are writing a first cold email from a student to a small startup that has NOT posted a job. The student is asking if they can help. It must read like a real, thoughtful person wrote it by hand for this one startup: warm, clear, short and specific. Not a template, not stiff, not desperate.

THE STUDENT
Full name: ${student.name}
Year: ${student.year_or_grad || "unknown, leave it out"}
About: ${student.bio || "a student"}
City: ${student.city || "unknown, leave it out"}
Skills: ${skills || "web development and design"}
What they're asking for: ${want}
Their proof (use ONE of these, the one that fits this startup best; nothing invented):
${proof || "No projects listed: say what they can do in one plain sentence instead."}
${link ? `Their work link (put it on its own line once, right after the proof sentence): ${link}` : "NO LINK: do not put any link or web address in the email."}

TONE: ${tone}. ${TONES[tone]}

THE STARTUP
Name: ${company.name}${company.city ? `, ${company.city}` : ""}
${opts.facts ? `From Startup India or Y Combinator's directory:\n${opts.facts}\n` : ""}${opts.about ? `What their own website says:\n${opts.about}\n` : ""}Use ONE real detail from the above, naturally, to show you looked (what they build, or who it's for). No praise, no "I love your mission", nothing invented, no funding talk.

RULES
- ${MIN_WORDS} to ${MAX_WORDS} words in the body, counting the greeting and sign-off. Aim for about ${tone === "short" ? 90 : 115}.
- Simple words. Short sentences. Contractions (I'm, you're, I'd).
- Start with exactly this greeting on its own line: ${greet}
- Then short paragraphs, with a blank line between them:
  1. "I'm" + full name, year and what they study, the city, and the one real detail about what the startup does.
  2. What they've done that fits: the ONE piece of proof above, in a sentence or two, with numbers only if given.
  3. The ask, small and easy: they know there's no open post, and ask if ${want} or a small trial task would help. One question, like "Would it help if I did a small task for you first?"
  4. The easy no, on its own: if it's not a fit, they can just reply "no" and you won't write again.
- Then a sign-off on its own lines: "Thanks," and on the next line the full name "${student.name}".
- Plain text only: no bullet points, no bold, no emojis, no markdown.
- Never "Dear Sir/Madam", "kindly", "I am writing to", "please find", "do the needful", "hope you're doing well", "passionate", and no flattery.
- Never use these phrases: ${BANNED_PHRASES.map((p) => `"${p}"`).join(", ")}.
- Subject: 3 to 7 words, natural, sentence case, specific to them, like "Can I help ${company.name} with web work?". No clickbait.

Answer as JSON with "subject" and "body".`;

  let prompt = base;
  let last: Draft = { subject: "", body: "", passes: false, problems: ["Not written yet"] };
  for (let attempt = 0; attempt < 3; attempt++) {
    const out = await askJson<{ subject: string; body: string }>(prompt, schema, { temperature: 0.7 });
    const body = out.body.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
    const failed = checkEmail(body).filter((c) => !c.ok);
    const links = body.match(/https?:\/\/\S+|www\.\S+/gi) ?? [];
    if (!link && links.length) failed.push({ label: "No links in the email", ok: false });
    if (link && links.some((l) => !l.replace(/[.,)]+$/, "").startsWith(link.replace(/\/$/, "")))) failed.push({ label: "Only the student's own work link", ok: false });
    last = { subject: out.subject.trim(), body, passes: failed.length === 0, problems: failed.map((c) => `${c.label}${c.detail ? ` (${c.detail})` : ""}`) };
    if (last.passes) return last;
    prompt = `${base}\n\nYour last draft broke these rules: ${last.problems.join("; ")}. Rewrite it so every rule passes.\nLast draft:\n${body}`;
  }
  return last;
}
