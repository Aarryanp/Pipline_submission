// Pip's notices (5 Dec): when something you started finishes, like your
// resume being read or a brief being checked, the screen tells Pip, and Pip
// pops up with it wherever you are by then. Works in the browser only; it
// sends nothing anywhere.

export type Notice = { id: string; title: string; text: string; href: string; action: string; at: number };

export const NOTICE_EVENT = "pp-pip-notice";

export function pipNotice(n: Omit<Notice, "id" | "at"> & { id?: string }) {
  if (typeof window === "undefined") return;
  const notice: Notice = { ...n, id: n.id ?? `notice:${Date.now()}`, at: Date.now() };
  window.dispatchEvent(new CustomEvent<Notice>(NOTICE_EVENT, { detail: notice }));
}
