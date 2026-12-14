"use client";

import { useSyncExternalStore } from "react";
import { Mail, SquareArrowOutUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { gmailComposeUrl, mailtoUrl, type Compose } from "@/lib/compose-links";
import { cn } from "@/lib/utils";

// Two buttons that open the drafted email, ready to send, in your own mail
// (8 Dec). On a phone the mail app comes first (it opens the Gmail app on
// Android); on a laptop Gmail in the browser comes first.
const touch = {
  subscribe: (l: () => void) => {
    const m = window.matchMedia("(pointer: coarse)");
    m.addEventListener("change", l);
    return () => m.removeEventListener("change", l);
  },
  get: () => window.matchMedia("(pointer: coarse)").matches,
};

export function OpenInMail({ mail, disabled, onOpen, className, size = "lg" }: { mail: Compose; disabled?: boolean; onOpen?: () => void; className?: string; size?: "lg" | "default" }) {
  const phone = useSyncExternalStore(touch.subscribe, touch.get, () => false);
  const gmail = () => {
    window.open(gmailComposeUrl(mail), "_blank", "noopener");
    onOpen?.();
  };
  const app = () => {
    window.location.assign(mailtoUrl(mail));
    onOpen?.();
  };
  const buttons = [
    { key: "gmail", label: "Open in Gmail", icon: SquareArrowOutUpRight, go: gmail },
    { key: "app", label: "Open in mail app", icon: Mail, go: app },
  ];
  if (phone) buttons.reverse();
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {buttons.map((b, i) => (
        <Button key={b.key} size={size} variant={i === 0 ? "default" : "secondary"} disabled={disabled} onClick={() => (navigator.vibrate?.(12), b.go())}>
          <b.icon /> {b.label}
        </Button>
      ))}
    </div>
  );
}
