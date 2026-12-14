import type { SupabaseClient } from "@supabase/supabase-js";
import type { Resume } from "@/lib/resume";
import { goalList } from "@/lib/profile-options";

// After a resume PDF is read (or "Update from my resume" on Profile): fill
// the Profile from it, so the student doesn't type the same things twice.
// 5 Dec: Aarryan wants a new resume to update everything, so:
// - About (the one line): replaced with the resume's summary.
// - City: replaced with the resume's location.
// - What you're looking for: adds internship, job or freelance when the
//   resume says so (summary, headline, roles wanted). Never removes one.
// - What you offer businesses: adds the kinds of work the resume's skills
//   show (React → Web development, Figma → Design, Flutter → App…).
// - Projects: adds the resume's projects that aren't there yet (up to 6 in all).
// Returns what changed, in words, for the pop-up after the upload.
export async function fillProfileFromResume(supabase: SupabaseClient, userId: string, r: Resume): Promise<string[]> {
  const [{ data: s }, { data: items }] = await Promise.all([
    supabase.from("students").select("bio, city, goal, skill_types").eq("id", userId).maybeSingle(),
    supabase.from("portfolio_items").select("title").eq("student_id", userId),
  ]);
  if (!s) return [];
  const changed: string[] = [];
  const update: { bio?: string; city?: string; goal?: string; skill_types?: string[] } = {};

  const line = oneLine(r.summary || r.headline);
  if (line && line !== s.bio?.trim()) {
    update.bio = line;
    changed.push("About");
  }
  const city = r.location.split(",")[0].trim().slice(0, 60);
  if (city && city.toLowerCase() !== (s.city ?? "").trim().toLowerCase()) {
    update.city = city;
    changed.push("City");
  }
  const text = [r.summary, r.headline, ...r.wants].join(" ");
  const said = [/\bintern(ship)?s?\b/i.test(text) && "internship", /\bfreelanc/i.test(text) && "freelance", /\b(full[- ]time|job|position)\b/i.test(text) && "job"].filter(Boolean) as string[];
  const goals = goalList(s.goal);
  const more = said.filter((g) => !goals.includes(g));
  if (more.length) {
    update.goal = [...goals, ...more].join(",");
    changed.push("What you're looking for");
  }
  const offers: string[] = s.skill_types ?? [];
  const shown = offersFrom([...r.skills.map((k) => k.name), r.headline, ...r.wants].join(" | "));
  const newOffers = shown.filter((o) => !offers.includes(o));
  if (newOffers.length) {
    update.skill_types = [...offers, ...newOffers];
    changed.push("What you offer");
  }
  if (Object.keys(update).length) await supabase.from("students").update(update).eq("id", userId);

  const have = new Set((items ?? []).map((i: { title: string }) => i.title.trim().toLowerCase()));
  const room = Math.max(0, 6 - have.size);
  const add = r.projects
    .filter((p) => p.name.trim() && !have.has(p.name.trim().toLowerCase()))
    .slice(0, room)
    .map((p) => ({
      student_id: userId,
      title: p.name.trim().slice(0, 80),
      one_line: oneLine(p.points.find((x) => x.trim()) ?? "", 140) || null,
      link: p.link.trim() ? (/^https?:\/\//i.test(p.link.trim()) ? p.link.trim() : `https://${p.link.trim()}`) : null,
      skill_tag: kindOf(p.link, [p.name, ...p.points].join(" ")),
    }));
  if (add.length) {
    const { error } = await supabase.from("portfolio_items").insert(add);
    if (error) console.error("Adding projects from the resume failed:", error.message);
    else changed.push(add.length === 1 ? "1 project" : `${add.length} projects`);
  }
  return changed;
}

// The kinds of work (setup's "What you offer businesses") a resume shows.
export function offersFrom(text: string): string[] {
  const t = text.toLowerCase();
  const out: string[] = [];
  if (/react\b|next\.?js|html|css|javascript|typescript|node|web\b|frontend|front-end|full[- ]?stack|wordpress|tailwind|vue|angular|django|flask|fastapi/.test(t)) out.push("web");
  if (/figma|ui\/ux|\bui\b|\bux\b|photoshop|illustrator|canva|graphic|branding|design\b/.test(t)) out.push("design");
  if (/\bseo\b|search engine|google analytics|digital marketing/.test(t)) out.push("seo");
  if (/chatbot|\bllm|langchain|dialogflow|rasa|openai|gemini|\brag\b/.test(t)) out.push("chatbot");
  if (/copywriting|content writ|blog|technical writ/.test(t)) out.push("content");
  if (/social media|instagram|community manag/.test(t)) out.push("social");
  if (/premiere|after effects|video edit|davinci|final cut/.test(t)) out.push("video");
  if (/flutter|dart\b|android|kotlin|swift|\bios\b|react native|mobile app/.test(t)) out.push("app");
  return out;
}

// The first sentence, cut at a word to fit.
function oneLine(text: string, max = 160): string {
  const first = text.trim().split(/(?<=[.!?])\s+/)[0] ?? "";
  if (first.length <= max) return first;
  return first.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

// The kind of project (picks its icon), from its link and words.
function kindOf(link: string, words: string): string {
  const t = `${link} ${words}`.toLowerCase();
  if (/figma|behance|dribbble|logo|poster|branding|\bui\b|ux/.test(t)) return "design";
  if (/flutter|android|\bios\b|mobile app|react native|play\.google|apps\.apple/.test(t)) return "app";
  if (/chatbot|\bbot\b|whatsapp|automation/.test(t)) return "chatbot";
  if (/machine learning|\bml\b|model|dataset|data|dashboard|pytorch|tensorflow|kaggle/.test(t)) return "data";
  if (/website|landing page|web app|next\.js|react|html|wordpress|shopify/.test(t)) return "web";
  if (/youtube|video|reel/.test(t)) return "video";
  if (/github|gitlab|api|backend|cli/.test(t)) return "code";
  return "other";
}
