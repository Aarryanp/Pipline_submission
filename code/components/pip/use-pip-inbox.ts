"use client";

import { useEffect, useState } from "react";
import type { Notice } from "@/lib/pip-notice";
import type { Tip } from "@/lib/pip-tips";

export const NOTIFY_CHANGED = "pp-notifications-changed";
const INTERVAL = 3 * 60_000;

export function usePipInbox(userId: string | null) {
  const [tips, setTips] = useState<Tip[]>([]);
  const [replies, setReplies] = useState<Notice[]>([]);
  const [status, setStatus] = useState(userId ? "Checking for updates…" : "");

  useEffect(() => {
    if (!userId) return;
    const controller = new AbortController();
    const cursorKey = "pp-reply-cursor:" + userId;
    let checkedAt = 0;
    let running = false;
    let again = false;
    async function refresh(force = false) {
      if (document.hidden || controller.signal.aborted) return;
      if (running) {
        if (force) again = true;
        return;
      }
      if (!force && Date.now() - checkedAt < INTERVAL) return;
      running = true;
      checkedAt = Date.now();
      const opts = { signal: controller.signal, cache: "no-store" } as const;
      const [matches, mail] = await Promise.allSettled([
        (async () => {
          const res = await fetch("/api/pip?tips=1", opts);
          if (!res.ok) throw new Error();
          const data = await res.json();
          if (data.userId !== userId) { setTips([]); return; }
          if (!controller.signal.aborted) setTips(data.tips);
        })(),
        (async () => {
          const cursor = localStorage.getItem(cursorKey);
          const res = await fetch("/api/pip/notifications" + (cursor ? "?after=" + encodeURIComponent(cursor) : ""), { ...opts, method: "POST" });
          if (res.status === 401) { setReplies([]); return; }
          if (!res.ok) throw new Error();
          const data = await res.json();
          if (data.userId !== userId) { setReplies([]); return; }
          if (controller.signal.aborted) return;
          setReplies(data.replies);
          if (data.next) localStorage.setItem(cursorKey, data.next);
          else localStorage.removeItem(cursorKey);
          if (data.delayed) throw new Error();
        })(),
      ]);
      if (controller.signal.aborted) return;
      setStatus(mail.status === "rejected" ? "Reply checks are delayed. Pip will try again." : matches.status === "rejected" ? "Match updates are delayed. Pip will try again." : "");
      running = false;
      if (again) { again = false; void refresh(true); }
    }
    const resume = () => void refresh();
    const preferencesChanged = () => void refresh(true);
    resume();
    const timer = window.setInterval(resume, INTERVAL);
    document.addEventListener("visibilitychange", resume);
    window.addEventListener(NOTIFY_CHANGED, preferencesChanged);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener(NOTIFY_CHANGED, preferencesChanged);
    };
  }, [userId]);
  return { tips, replies, status };
}
