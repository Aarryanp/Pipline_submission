"use client";

import { Moon, Sun } from "lucide-react";

// Light / dark switch in the top corner. The choice is remembered on this
// device; until then the app follows the computer's setting.
export function ThemeSwitch() {
  const flip = () => {
    const d = document.documentElement;
    const next = d.dataset.theme === "dark" ? "light" : "dark";
    d.dataset.theme = next;
    try {
      localStorage.setItem("pp-theme", next);
    } catch {}
  };
  return (
    <button
      type="button"
      onClick={flip}
      aria-label="Switch between light and dark"
      title="Light or dark"
      className="press flex size-10 items-center justify-center rounded-full border border-border bg-[var(--nav)] text-muted-foreground backdrop-blur-md transition-[color,transform] duration-300 hover:-rotate-12 hover:text-foreground [&_svg]:size-[18px]"
    >
      <Moon className="dark:hidden" />
      <Sun className="hidden dark:block" />
    </button>
  );
}
