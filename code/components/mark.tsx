import { Fragment } from "react";
import { cn } from "@/lib/utils";

// The yellow highlighter of the "Proof sheet" look. Use it ONLY on real
// numbers that came from a tool (PageSpeed, the website read, the resume
// check), so yellow always means "this is proof".
export function Mark({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("pp-mark", className)}>{children}</span>;
}

// A number, with its unit if it has one: 9.1 s, 28/100, 6.4 MB, 96%, 2019.
// Not digits inside a word, like the 2 in "B2B" (8 Dec).
const NUMBER = /(?<![A-Za-z\d])\d+(?:[.,]\d+)?(?:\s?\/\s?\d+|\s?%|\s?(?:ms|s|sec|seconds|MB|KB|GB)\b)?(?![A-Za-z])/g;

// Puts the highlighter on every number inside a sentence of evidence, for
// example "page takes 9.1 s to load" → "page takes [9.1 s] to load".
// plain: no highlighter (a startup's "about" line holds no measured proof).
export function Marked({ text, plain = false }: { text: string; plain?: boolean }) {
  if (plain) return <>{text}</>;
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(NUMBER)) {
    const at = m.index ?? 0;
    if (at > last) parts.push(text.slice(last, at));
    parts.push(<Mark key={at}>{m[0]}</Mark>);
    last = at + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts.map((p, i) => <Fragment key={i}>{p}</Fragment>)}</>;
}
