import type { Metadata } from "next";
import { Oops } from "@/components/oops";

export const metadata: Metadata = { title: "Page not found · Pipline" };

// Any address that doesn't exist.
export default function NotFound() {
  return (
    <main className="flex min-h-dvh items-center justify-center">
      <Oops mood="look" title="This page isn’t here" line="The link may be old or typed wrong." />
    </main>
  );
}
