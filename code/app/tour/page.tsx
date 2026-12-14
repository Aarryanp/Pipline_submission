import { redirect } from "next/navigation";
import { TOUR_START } from "@/lib/pip";

// The tour is now Pip's: it opens each screen and explains it (lib/pip.ts,
// TOUR). This address is kept so older links (setup, Settings) still work.
export default function TourPage() {
  redirect(TOUR_START);
}
