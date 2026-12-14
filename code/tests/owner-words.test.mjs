import { test } from "node:test";
import assert from "node:assert/strict";
import { forOwner } from "../lib/owner-words.ts";

test("company page: speed findings in plain words, same numbers", () => {
  const f = forOwner({ problem: "Slow on mobile", evidence: "Mobile speed score 28/100; the main content takes about 9.1 seconds to show; the page downloads 6.4 MB", source: "Google PageSpeed Insights (mobile)", hard: true });
  assert.equal(f.evidence, "Your site takes about 9.1 seconds to open on a phone. Google scores its phone speed 28 out of 100. Each visit downloads 6.4 MB, which is heavy on mobile data.");
  assert.equal(f.source, "Checked with Google PageSpeed Insights");
  const same = forOwner({ problem: "Not secure", evidence: "No HTTPS", source: "Website read (Olostep)", hard: true });
  assert.equal(same.evidence, "No HTTPS");
  assert.equal(same.source, "Checked on your home page");
});
