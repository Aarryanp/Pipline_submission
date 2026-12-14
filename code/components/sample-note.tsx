import Link from "next/link";
import { FlaskConical } from "lucide-react";

// Shown above any screen that is showing example data instead of real rows.
// One quiet line, so it doesn't compete with the screen itself.
export function SampleNote({ signedIn, children }: { signedIn: boolean; children?: React.ReactNode }) {
  return (
    <p className="mb-5 flex items-start gap-1.5 px-1 text-[13px] leading-snug text-muted-foreground">
      <FlaskConical className="mt-px size-3.5 shrink-0" />
      <span>
        <span className="font-semibold">Example.</span>{" "}
        {children ?? (signedIn ? "Made-up businesses. Your own show here once the agent runs." : "Made-up businesses, so you can see how it works.")}{" "}
        {!signedIn && (
          <Link href="/sign-in" className="font-semibold text-foreground underline underline-offset-2 hover:opacity-70">
            Sign in
          </Link>
        )}
      </span>
    </p>
  );
}
