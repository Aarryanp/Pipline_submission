"use client";

import { Oops } from "@/components/oops";
import { Button } from "@/components/ui/button";

// A screen outside the main app broke while loading.
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <Oops mood="dizzy" title="Something went wrong" line="This screen didn’t load. Trying again usually fixes it." action={<Button onClick={reset}>Try again</Button>} />
    </main>
  );
}
