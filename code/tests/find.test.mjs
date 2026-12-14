// Finding businesses (6 Dec): listings and apps are dropped, real names are
// used instead of page titles, and emails nobody reads are never picked.
import assert from "node:assert/strict";
import { test } from "node:test";
import { looksLikeListing, nameFromTitle, notABusinessSite, ownerName, rankEmails } from "../lib/business-filter.ts";
import { groupOf, searchesFor, sectorsFor } from "../lib/business-types.ts";

test("listing, travel, news and government sites are never a business to pitch", () => {
  for (const u of ["https://www.makemytrip.com/hotels/nagpur", "https://www.zomato.com/nagpur", "https://www.justdial.com/x", "https://www.shiksha.com/colleges", "https://nmcnagpur.gov.in", "https://www.mahametro.org", "https://play.google.com/store"])
    assert.equal(notABusinessSite(u), true, u);
  for (const u of ["https://maujicafe.com", "https://sibmnagpur.edu.in", "https://innovationlabs.in", "https://xyzhotels.com"]) assert.equal(notABusinessSite(u), false, u);
  assert.equal(looksLikeListing("Top 10 Cafes in Nagpur", "https://a.com/"), true);
  assert.equal(looksLikeListing("Mauji Cafe", "https://maujicafe.com/"), false);
});

test("page titles like Contact Us or a slogan become the business's real name", () => {
  assert.equal(nameFromTitle("Contact Us", "maujicafe.com", "Nagpur"), "Mauji Cafe");
  assert.equal(nameFromTitle("Portfolio", "centrepointhospitality.in", "Nagpur"), "Centrepoint Hospitality");
  assert.equal(nameFromTitle("Home - Life of Chai", "lifeofchai.in", "Nagpur"), "Life of Chai");
  assert.equal(nameFromTitle("Best Cafe in Nagpur | It's Street Coffee", "itsstreetcoffee.com", "Nagpur"), "It's Street Coffee");
  assert.equal(nameFromTitle("Welcome to CAELIO Coffee House", "caeliocoffeehouse.com", "Nagpur"), "CAELIO Coffee House");
  assert.notEqual(nameFromTitle("Intelligence built around your business", "erlysign.com", "Nagpur"), "Intelligence built around your business");
});

test("the best email wins; no-reply, admissions and the web designer's are never used", () => {
  const ranked = rankEmails(["noreply@maujicafe.com", "info@maujicafe.com", "hello@someagency.in", "mauji.owner@gmail.com", "rahul@maujicafe.com", "admissions@maujicafe.com"], "https://maujicafe.com");
  assert.deepEqual(ranked, ["rahul@maujicafe.com", "mauji.owner@gmail.com", "info@maujicafe.com"]);
  assert.deepEqual(rankEmails(["hello@someagency.in"], "https://maujicafe.com"), []);
  assert.equal(ownerName([{ name: "Priya", role: "Receptionist" }, { name: "Dr. Amit Joshi", role: "Chief Physiotherapist" }]), "Dr. Amit Joshi");
  assert.equal(ownerName([{ name: "Our Team" }]), null);
});

test("a broad kind (Health) covers its smaller kinds, old saved ones included", () => {
  assert.ok(searchesFor("Health").includes("Veterinary clinics"));
  assert.ok(sectorsFor("Health").includes("Physiotherapy clinics"));
  assert.ok(sectorsFor("Health").includes("Clinics and hospitals"));
  assert.equal(groupOf("Colleges"), "Education");
  assert.deepEqual(searchesFor("Tattoo studios"), ["Tattoo studios"]);
});
