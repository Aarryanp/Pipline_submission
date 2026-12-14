// More sources (6 Dec): Internshala and Devfolio listings are read from their
// pages, deduped against Unstop, and Google Maps answers become businesses.
import assert from "node:assert/strict";
import { test } from "node:test";
import { dedupeOpportunities, extraSourcesFor, fetchExtra, internshalaUrl, isListingId, listingIdFromParam, listingParam, parseDevfolio, parseInternshala, sourceOf } from "../lib/more-sources.ts";
import { cleanWebsite, mapsUrl, parseMapsJson } from "../lib/maps-parse.ts";

const internship = `<div class="container-fluid individual_internship visibilityTrackerItem " id="individual_internship_3330949" internshipid="3330949" employment_type="internship" data-href="/internship/detail/web-development-internship-in-jodhpur-at-web-farm-house1796030979">
<h2 class="job-internship-name"><a class="job-title-href" id="job_title" href="/internship/detail/web-development-internship-in-jodhpur-at-web-farm-house1796030979" target="_blank">Web Development</a></h2>
<div class="heading_6 company_name"><div class="company_and_premium"><p class="company-name">
  Web Farm House                        </p></div></div>
<div class="internship_logo"><img src="https://internshala-uploads.internshala.com/google_logo%2F8lwxo2hxg73-13004.png.webp" alt="Web Farm House"></div>
<div class="detail-row-1"><div class="row-1-item locations"><i class="ic-16-map-pin"></i><span><a>Jodhpur</a> (Hybrid)</span></div>
<div class="row-1-item"><i class="ic-16-money"></i><span class="stipend">₹ 5,000 - 10,500 /month</span></div>
<div class="row-1-item"><i class="ic-16-calendar"></i><span>3 Months</span></div></div>
<div class="about_job"><div class="ic-16-assignment icon"></div><div class="text">Day to day responsibilities &amp; planning</div></div>
<div class="job_skills"><div class="skill_container"><div class="job_skill">HTML</div><div class="dot"></div></div><div class="skill_container"><div class="job_skill">CSS</div></div></div>
<div class="job_categories"><div class="category_container"><div class="category_name"><span class="bold">Web Development</span></div></div></div>
<div class="status-info"><i class="ic-16-reschedule"></i><span>5 days ago</span></div>
</div>
<div class="container-fluid individual_internship" id="individual_internship_3320284" internshipid="3320284" employment_type="job" data-href="/job/detail/fresher-web-developer-job">
<h2 class="job-internship-name"><a class="job-title-href" id="job_title" href="/job/detail/fresher-web-developer-job" target="_blank">Web Developer</a></h2>
<p class="company-name"> Samy Ak It Solution Private Limited </p>
<div class="internship_logo"><img src="/static/images/search/placeholder_logo.svg" alt=""></div>
<p class="row-1-item locations"><i class="ic-16-home"></i><span><a>Work from home</a></span></p>
<div class="row-1-item"><i class="ic-16-money"></i><span class="desktop"> ₹ 6,12,000 - 13,30,000 </span><span class="mobile"> ₹ 6,12,000 - 13,30,000 /year </span></div>
<div class="row-1-item"><i class="ic-16-briefcase"></i><span>No experience required</span></div>
<div class="job_skills"><div class="skill_container"><div class="job_skill">React</div></div></div>
</div>`;

const devfolio = `<div class="a"><a href="https://promptwaves.devfolio.co/" class="x"><h3 class="h" style="word-break: break-word;">promptwaves</h3></a><p class="p">Hackathon</p>
<p>Theme</p><div><p>No Restrictions</p></div><p>+500 participating</p><div><p>Online</p></div><div><p>Open</p></div><div><p>Starts 09/12/26</p></div><button><div>Apply now</div></button></div>
<div class="a"><a href="https://chiangmai.devfolio.co/"><h3>ETHChiangmai &amp; Longevity Hackathon 2026</h3></a><p>Hackathon</p><p>Theme</p><div><p>Healthtech</p></div><p>+100 participating</p><div><p>Offline</p></div><div><p>Starts 26/12/26</p></div></div>
<a href="https://guide.devfolio.co/">Guide</a>`;

test("Internshala internships and jobs are read from the listing page", () => {
  const [a, b] = parseInternshala(internship, "internships");
  assert.equal(a.id, "internshala:3330949");
  assert.equal(a.title, "Web Development");
  assert.equal(a.org, "Web Farm House");
  assert.equal(a.pay, "₹5,000 - 10,500 a month");
  assert.deepEqual(a.places, ["Jodhpur (hybrid)"]);
  assert.equal(a.mode, "in person");
  assert.deepEqual(a.skills, ["HTML", "CSS"]);
  assert.match(a.url, /^https:\/\/internshala\.com\/internship\/detail\//);
  assert.match(a.summary, /3 Months/);
  assert.match(a.summary, /responsibilities & planning/);
  assert.equal(b.mode, "online");
  assert.equal(b.logo, null);
  assert.equal(b.pay, "₹6,12,000 - 13,30,000 a year");
  assert.equal(sourceOf(a), "internshala");
});

test("Devfolio open hackathons are read from the page Olostep opened", () => {
  const list = parseDevfolio(devfolio);
  assert.equal(list.length, 2);
  assert.equal(list[0].id, "devfolio:promptwaves");
  assert.equal(list[0].mode, "online");
  assert.equal(list[0].applicants, 500);
  assert.match(list[0].summary, /Starts 09\/12\/26/);
  assert.equal(list[1].title, "ETHChiangmai & Longevity Hackathon 2026");
  assert.deepEqual(list[1].roles, ["Healthtech"]);
  assert.equal(list[1].mode, "in person");
});

test("each kind reads the right extra sites, and links keep working", () => {
  assert.deepEqual(extraSourcesFor("internships"), ["internshala", "ncs"]);
  assert.deepEqual(extraSourcesFor("hackathons"), ["devfolio"]);
  assert.deepEqual(extraSourcesFor("competitions"), []);
  assert.equal(internshalaUrl("jobs", "React JS"), "https://internshala.com/jobs/keywords-react-js/");
  assert.equal(listingParam("unstop:123"), "123");
  assert.equal(listingIdFromParam("123"), "unstop:123");
  assert.equal(listingIdFromParam(listingParam("devfolio:promptwaves")), "devfolio:promptwaves");
  assert.ok(isListingId("internshala:3330949"));
  assert.ok(!isListingId("evil:1"));
});

test("the same role at the same company shows once", () => {
  const base = { kind: "jobs", logo: null, url: "", skills: [], roles: [], pay: null, mode: null, places: [], deadline: null, applicants: null, eligible: [], summary: "", updatedAt: null };
  const list = dedupeOpportunities([
    { ...base, id: "unstop:1", title: "Web Developer", org: "Samy Ak IT Solution Pvt Ltd" },
    { ...base, id: "internshala:2", title: "Web developer", org: "Samy Ak It Solution Private Limited" },
    { ...base, id: "internshala:3", title: "Web Developer", org: "Other Co" },
  ]);
  assert.deepEqual(list.map((o) => o.id), ["unstop:1", "internshala:3"]);
});

test("a saved Internshala page is reused without spending a credit", async () => {
  const page = { kind: "internships", search: "", page: 1, lastPage: 1, total: 1, items: parseInternshala(internship, "internships"), fetchedAt: new Date().toISOString() };
  const log = [];
  const got = await fetchExtra("internshala", "internships", "", { apiKey: "k", cache: { get: async () => page, set: async () => {} }, log });
  assert.equal(got.items.length, 2);
  assert.equal(log[0].credits, 0);
  // Devfolio can't be searched, so a typed search never reads it.
  assert.equal(await fetchExtra("devfolio", "hackathons", "react", { apiKey: "k", cache: { get: async () => null, set: async () => {} } }), null);
});

test("Google Maps answers become businesses with their own website", () => {
  const places = parseMapsJson(
    JSON.stringify({ places: [
      { title: "Mauji Cafe", website: "https://www.maujicafe.in/menu", phone: "+91 98", categoryName: "Cafe", address: "Dharampeth, Nagpur", totalScore: 4.5, reviewsCount: 210 },
      { title: "Closed Place", website: "https://closed.in", permanentlyClosed: true },
      { title: "Insta Only", website: "https://instagram.com/x" },
    ] }),
  );
  assert.equal(places.length, 2);
  assert.equal(places[0].website, "https://www.maujicafe.in");
  assert.equal(places[0].category, "Cafe");
  assert.equal(places[1].website, null);
  // Google Places (New) shape, and one single place.
  const g = parseMapsJson({ places: [{ displayName: { text: "PS Dental" }, websiteUri: "http://psdental.in/", nationalPhoneNumber: "0712", rating: 4.7, userRatingCount: 37 }] });
  assert.equal(g[0].name, "PS Dental");
  assert.equal(g[0].website, "https://psdental.in");
  assert.equal(parseMapsJson({ title: "One Place", website: "one.in" })[0].website, "https://one.in");
  assert.equal(cleanWebsite("https://www.google.com/url?q=https://shop.in/about"), "https://shop.in");
  assert.equal(mapsUrl("Cafes", "Nagpur"), "https://www.google.com/maps/search/Cafes+in+Nagpur?hl=en");
});

test("map spots are read from Olostep's and Google's answers", async () => {
  const { pointOf } = await import("../lib/maps-parse.ts");
  assert.deepEqual(pointOf({ location: { lat: 21.14, lng: 79.08 } }), { lat: 21.14, lng: 79.08 });
  assert.deepEqual(pointOf({ location: { latitude: 21.1, longitude: 79.1 } }), { lat: 21.1, lng: 79.1 });
  assert.deepEqual(pointOf({}), { lat: null, lng: null });
  const [p] = parseMapsJson({ places: [{ title: "Cafe", website: "cafe.in", location: { lat: 21, lng: 79 } }] });
  assert.equal(p.lat, 21);
});

test("Wellfound startup jobs are read from the page's data", async () => {
  const { parseWellfound, wellfoundUrl, extraSourcesFor: ex } = await import("../lib/more-sources.ts");
  const data = {
    "JobListingSearchResult:5206141": { __typename: "JobListingSearchResult", id: "5206141", jobType: "full-time", locationNames: ["Pune"], primaryRoleTitle: "Software Engineer", remote: false, remoteConfig: { kind: "ONSITE" }, slug: "web-developer", title: "Web Developer", compensation: "", yearsExperienceMin: 0, liveStartAt: 1796361757 },
    "StartupResult:10914280": { __typename: "StartupResult", id: "10914280", companySize: "SIZE_11_50", highConcept: "Healthcare data infrastructure", highlightedJobListings: [{ __ref: "JobListingSearchResult:5206141" }], logoUrl: "https://photos.wellfound.com/x.jpg", name: "Health Compiler" },
  };
  const html = `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({ props: { pageProps: { apolloState: { data } } } })}</script></html>`;
  const [o] = parseWellfound(html);
  assert.equal(o.id, "wellfound:5206141");
  assert.equal(o.org, "Health Compiler");
  assert.equal(o.url, "https://wellfound.com/jobs/5206141-web-developer");
  assert.deepEqual(o.places, ["Pune"]);
  assert.deepEqual(o.eligible, ["Freshers"]);
  assert.equal(o.kind, "jobs");
  assert.equal(wellfoundUrl("Web Developer"), "https://wellfound.com/role/l/web-developer/india");
  assert.deepEqual(ex("jobs"), ["internshala", "wellfound", "ncs"]);
});

test("Clients rules: a rating, 10+ reviews, own website and a phone", async () => {
  const { whyNotAClient, weakness, whatsappLink } = await import("../lib/maps-parse.ts");
  const good = { rating: 4.4, reviews: 37, website: "https://a.in", phone: "0712 222 3333" };
  assert.equal(whyNotAClient(good), null);
  assert.match(whyNotAClient({ ...good, reviews: 9 }), /10 reviews/);
  assert.match(whyNotAClient({ ...good, rating: null }), /rating/);
  assert.match(whyNotAClient({ ...good, phone: null }), /phone/);
  assert.match(whyNotAClient({ ...good, website: null }), /website/);
  // Weakest sites first: a slow, phone-broken site beats one small issue.
  const slow = weakness([{ hard: true, evidence: "Mobile speed score 22/100, often from large images" }, { hard: true, evidence: "Fails Google's mobile check: the page isn't set up for phone screens" }]);
  const ok = weakness([{ hard: false, evidence: "The home page has no description" }]);
  assert.ok(slow > ok);
  assert.equal(whatsappLink("0712 222 3333"), "https://wa.me/917122223333");
  assert.equal(whatsappLink("+91 98220 12345"), "https://wa.me/919822012345");
  assert.equal(whatsappLink("98220 12345"), "https://wa.me/919822012345");
});
