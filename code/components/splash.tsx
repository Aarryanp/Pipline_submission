import { LogoIntro } from "@/components/logo";

// Branded splash shown when the app is first opened (once per visit), like a
// native app's launch screen: Pip drops in and lights its antenna, then the
// screen fades away. A tiny script in app/layout.tsx
// hides it on later screens of the same visit.
export function Splash() {
  return (
    <div className="splash" aria-hidden style={{ viewTransitionName: "splash" }}>
      <LogoIntro size={96} />
    </div>
  );
}
