import { cn } from "@/lib/utils";

// The Pipline mark: Pip, the app's little robot, with its arms out and a
// yellow tip on its antenna. There's no text next to it: Pip is the logo.
// The body is drawn in the page ink, so it is black in light mode and white in dark mode.
// `icon` puts Pip on a black tile (sign-in), and `play` makes Pip drop in and light its antenna (splash).
export function LogoMark({ className, icon = false, play = false, size }: { className?: string; icon?: boolean; play?: boolean; size?: number }) {
  const ink = icon ? "#ffffff" : "currentColor";
  const face = icon ? "#161616" : "var(--background)";
  return (
    <svg viewBox={icon ? "-6 -8 112 112" : "8 0 84 92"} aria-hidden="true" width={size} height={size} className={cn(!size && "size-8", "shrink-0 overflow-visible", !icon && "text-foreground", className)}>
      {icon && <rect x="-6" y="-8" width="112" height="112" rx="28" fill="#161616" />}
      {/* Splash only: a soft shadow under Pip that shrinks as Pip floats up. */}
      {play && <ellipse className="pipmark-shadow" cx="50" cy="99" rx="24" ry="3" fill="currentColor" opacity="0.12" />}
      <g className={play ? "pipmark-drop" : undefined}>
        {/* Splash only: after landing, Pip keeps gently floating, its antenna sways and it blinks. */}
        <g className={play ? "pipmark-float" : undefined}>
          <g className={play ? "pipmark-sway" : undefined}>
            <path d="M50 22 C50 15 53 10 58 8" fill="none" stroke={ink} strokeWidth="3.6" strokeLinecap="round" />
            <circle className={play ? "pipmark-bulb" : undefined} cx="59" cy="7.5" r="6" fill="var(--mark)" />
          </g>
          <g className={play ? "pipmark-arm-l" : undefined}><ellipse cx="17" cy="71" rx="5" ry="8.5" fill={ink} transform="rotate(24 17 64)" /></g>
          <g className={play ? "pipmark-arm-r" : undefined}><ellipse cx="83" cy="71" rx="5" ry="8.5" fill={ink} transform="rotate(-24 83 64)" /></g>
          <path d="M50 20 C73 20 85 37 85 58 C85 79 70 89 50 89 C30 89 15 79 15 58 C15 37 27 20 50 20 Z" fill={ink} />
          <g className={play ? "pipmark-blink" : undefined}>
            <rect x="35" y="45" width="9" height="13" rx="4.5" fill={face} />
            <rect x="56" y="45" width="9" height="13" rx="4.5" fill={face} />
          </g>
          <path d="M45 66.5 Q50 70.5 55 66.5" fill="none" stroke={face} strokeWidth="3" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

// The logo in the top menu: Pip on its own, no name next to it.
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center", className)} role="img" aria-label="Pipline">
      <LogoMark className="size-[30px]" />
    </span>
  );
}

// Pip dropping in, used by the splash screens.
export function LogoIntro({ size = 112 }: { size?: number }) {
  return (
    <span className="flex flex-col items-center" role="img" aria-label="Pipline">
      <LogoMark play size={size} />
    </span>
  );
}
