import Link from "next/link";
import { ArrowLeft } from "lucide-react";

// Back to the Clients inbox, at the top of Find businesses, Results and a
// pitch's full page.
export function ClientsBack() {
  return (
    <Link href="/pipeline" transitionTypes={["nav-back"]} className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground">
      <ArrowLeft className="size-4" /> Clients
    </Link>
  );
}
