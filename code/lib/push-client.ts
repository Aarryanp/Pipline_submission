// Phone alerts, browser half (7 Dec): can this phone get alerts, is it
// already on, and turning it on or off. Used by Settings and by the small
// "Get phone alerts?" card.
export type PushState = "loading" | "unsupported" | "ios-install" | "blocked" | "off" | "on";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const installed = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

async function registration(): Promise<ServiceWorkerRegistration> {
  return (await navigator.serviceWorker.getRegistration("/")) ?? navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
}

export async function pushState(): Promise<PushState> {
  // iPhone only allows alerts for apps added to the Home Screen.
  if (isIos() && !installed()) return "ios-install";
  if (!KEY || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

// Must start from a tap: browsers only show the permission question then.
export async function turnOn(): Promise<{ state: PushState; message?: string }> {
  const answer = await Notification.requestPermission();
  if (answer === "denied") return { state: "blocked" };
  if (answer !== "granted") return { state: "off" };
  try {
    const reg = await registration();
    if (!reg.active) await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: KEY }));
    const res = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub.toJSON()) });
    const out = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
    if (!out.ok) {
      await sub.unsubscribe().catch(() => {});
      return { state: "off", message: out.message ?? "Couldn't turn alerts on. Try again." };
    }
    return { state: "on" };
  } catch {
    return { state: "off", message: "Couldn't turn alerts on. Try again." };
  }
}

export async function turnOff(): Promise<PushState> {
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  return "off";
}
