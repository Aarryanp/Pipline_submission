"use client";

import { Oops } from "@/components/oops";
import { Button } from "@/components/ui/button";

// A screen inside the app broke while loading. The menus stay, so you can
// go anywhere else.
export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return <Oops mood="dizzy" title="Something went wrong" line="This screen didn’t load. Trying again usually fixes it." action={<Button onClick={reset}>Try again</Button>} />;
}
