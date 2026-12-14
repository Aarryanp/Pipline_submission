// "Add to calendar" (7 Dec): a calendar file (.ics) that Google Calendar,
// Apple Calendar and Outlook all open. All-day events on the date (India
// time), each with a reminder the day before. Plain code, so tests can use it.

export type CalEvent = { uid: string; title: string; date: string; url?: string | null; note?: string | null };

// "2026-12-20" or a full time -> "20261220", on the India date.
export function dayCode(date: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return date.replace(/-/g, "");
  const t = Date.parse(date);
  if (Number.isNaN(t)) return null;
  return new Date(t + 5.5 * 3600_000).toISOString().slice(0, 10).replace(/-/g, "");
}

const nextDay = (code: string) => {
  const d = new Date(Date.UTC(+code.slice(0, 4), +code.slice(4, 6) - 1, +code.slice(6, 8) + 1));
  return d.toISOString().slice(0, 10).replace(/-/g, "");
};

// Text inside a calendar file: commas, semicolons and new lines are escaped,
// and long lines are folded at 73 characters.
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const fold = (line: string) => line.match(/.{1,73}/g)?.join("\r\n ") ?? line;

export function icsFile(events: CalEvent[], now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const body = events.flatMap((e) => {
    const day = dayCode(e.date);
    if (!day) return [];
    return [
      "BEGIN:VEVENT",
      `UID:${e.uid.replace(/[^\w.@-]/g, "-")}@pipline`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${day}`,
      `DTEND;VALUE=DATE:${nextDay(day)}`,
      `SUMMARY:${esc(e.title)}`,
      ...(e.note || e.url ? [`DESCRIPTION:${esc([e.note, e.url].filter(Boolean).join("\n"))}`] : []),
      ...(e.url ? [`URL:${e.url}`] : []),
      "BEGIN:VALARM",
      "TRIGGER:-P1D",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(e.title)}`,
      "END:VALARM",
      "END:VEVENT",
    ];
  });
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pipline//Deadlines//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", ...body, "END:VCALENDAR"].map(fold).join("\r\n") + "\r\n";
}

// The same event as a Google Calendar link (opens Google's "new event" page).
export function googleLink(e: CalEvent): string | null {
  const day = dayCode(e.date);
  if (!day) return null;
  const q = new URLSearchParams({ action: "TEMPLATE", text: e.title, dates: `${day}/${nextDay(day)}`, details: [e.note, e.url].filter(Boolean).join("\n") });
  return `https://calendar.google.com/calendar/render?${q}`;
}
