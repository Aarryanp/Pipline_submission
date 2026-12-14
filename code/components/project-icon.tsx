import { BarChart3, Bot, Clapperboard, Code2, FileCode2, FlaskConical, Megaphone, Palette, PenLine, Search, Smartphone, Sparkles, Wrench, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

// Our own project pictures: one icon tile per kind of work. Picking an icon
// also sets the project's type (the agent uses it to show the right projects
// to each business), so there's no separate drop-down and no image to upload.
export const PROJECT_ICONS: { skill: string; label: string; icon: LucideIcon; tone: string }[] = [
  { skill: "web", label: "Website", icon: Code2, tone: "bg-[#e7f0ff] text-[#2349c6] dark:bg-[#7ea2ff26] dark:text-[#a9c0ff]" },
  { skill: "design", label: "Design", icon: Palette, tone: "bg-[#ffe9f1] text-[#b4235a] dark:bg-[#ff8fb826] dark:text-[#ffb3cf]" },
  { skill: "seo", label: "SEO", icon: Search, tone: "bg-[#e6f7ee] text-[#1d7a4b] dark:bg-[#72c79526] dark:text-[#9be0b8]" },
  { skill: "chatbot", label: "Chatbot", icon: Bot, tone: "bg-[#efeaff] text-[#5b3cc4] dark:bg-[#b197fc26] dark:text-[#cdbdff]" },
  { skill: "content", label: "Writing", icon: PenLine, tone: "bg-[#fff4dc] text-[#9a5b00] dark:bg-[#f0c75e26] dark:text-[#f5d98f]" },
  { skill: "social", label: "Social", icon: Megaphone, tone: "bg-[#ffece3] text-[#b5481d] dark:bg-[#ff9b7a26] dark:text-[#ffbfa6]" },
  { skill: "video", label: "Video", icon: Clapperboard, tone: "bg-[#e5f6f8] text-[#0e6f7d] dark:bg-[#66d9e826] dark:text-[#9fe7f0]" },
  { skill: "app", label: "App", icon: Smartphone, tone: "bg-[#eef0f3] text-[#3a4250] dark:bg-[#ffffff1a] dark:text-[#d6dae1]" },
  // Work beyond what the agent pitches to businesses (setup, 5 Dec).
  { skill: "code", label: "Code", icon: FileCode2, tone: "bg-[#eef0f3] text-[#3a4250] dark:bg-[#ffffff1a] dark:text-[#d6dae1]" },
  { skill: "data", label: "Data", icon: BarChart3, tone: "bg-[#eef0f3] text-[#3a4250] dark:bg-[#ffffff1a] dark:text-[#d6dae1]" },
  { skill: "research", label: "Research", icon: FlaskConical, tone: "bg-[#eef0f3] text-[#3a4250] dark:bg-[#ffffff1a] dark:text-[#d6dae1]" },
  { skill: "engineering", label: "Engineering", icon: Wrench, tone: "bg-[#eef0f3] text-[#3a4250] dark:bg-[#ffffff1a] dark:text-[#d6dae1]" },
  { skill: "other", label: "Other", icon: Sparkles, tone: "bg-[#eef0f3] text-[#3a4250] dark:bg-[#ffffff1a] dark:text-[#d6dae1]" },
];

export function iconFor(skill: string | null | undefined) {
  return PROJECT_ICONS.find((p) => p.skill === skill) ?? PROJECT_ICONS[0];
}

export function ProjectIcon({ skill, className }: { skill: string | null | undefined; className?: string }) {
  const p = iconFor(skill);
  const Icon = p.icon;
  return (
    <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-xl", p.tone, className)} aria-hidden>
      <Icon className="size-[45%]" strokeWidth={2} />
    </span>
  );
}
