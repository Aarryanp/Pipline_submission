import type { Stage } from "./types";

// How each stage of a business is described in Clients, and the colour of
// its dot. Plain data, shared by the server page and the inbox in the browser.
export const STAGE_STATUS: Record<Stage, { text: string; dot: string }> = {
  needs_approval: { text: "Draft to approve", dot: "bg-status-waiting" },
  replied: { text: "Replied", dot: "bg-ok" },
  opened: { text: "Sent · opened their page", dot: "bg-muted-foreground/60" },
  sent: { text: "Sent", dot: "bg-muted-foreground/60" },
  audited: { text: "Checked, no draft yet", dot: "bg-muted-foreground/30" },
  found: { text: "Found, not checked yet", dot: "bg-muted-foreground/30" },
  skipped: { text: "Skipped", dot: "bg-muted-foreground/30" },
};
