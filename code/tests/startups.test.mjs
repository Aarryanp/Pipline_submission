// Startups to ask for work (7 Dec): Startup India and YC pages are read
// into startups with a website, and their careers box is fine to write to.
// The snippets below copy the real pages' markup (seen in a browser 7 Dec).
import assert from "node:assert/strict";
import { test } from "node:test";
import { isStartupKind, parseStartupIndiaList, parseStartupIndiaProfile, parseYcCompany, parseYcList, startupIndiaUrl, tidyStartupName, ycCity } from "../lib/startup-lists.ts";
import { rankEmails } from "../lib/business-filter.ts";
import { followUpDraft } from "../lib/follow-ups.ts";

const SI_LIST = `<div class="clearfix padding-outer" id="persona-results">
<div class="col-md-4 col-sm-6 col-space20"><div class="category-card search-card new-eco-card">
<a href="/content/sih/en/profile.Startup.6ae8386ee4b06076ed33cb26.html" target="_blank" class="img-wrap"><div class="top clearfix"><div class="events-details">
<h3>NAVIGOSURG PRIVATE LIMITED</h3><ul><li><span class="highlighted-text">Early Traction</span></li>
<li class="location"><span>Nagpur,</span><span>Maharashtra</span></li></ul></div></div>
<div class="down-dept"><span class="dept">Healthcare &amp; Lifesciences</span></div></a></div></div>
<div class="col-md-4 col-sm-6 col-space20"><div class="category-card search-card new-eco-card">
<a href="/content/sih/en/profile.Startup.6b16625fe4b0a0a9ec8b0099.html" class="img-wrap"><div class="events-details">
<h3>KANRIVO SPACES PRIVATE LIMITED</h3><ul><li><span class="highlighted-text">Scaling</span></li>
<li class="location"><span>Nagpur,</span><span>Maharashtra</span></li></ul></div>
<div class="down-dept"><span class="dept">IT Services</span></div></a></div></div></div>`;

const SI_PROFILE = `<div class="company-name"><p class="pStartupName"> NAVIGOSURG PRIVATE LIMITED</p>
<span class="telephone"><i class="fa fa-mobile fa-1x"></i> 0000000000</span>
<span class="mail"><i class="fa fa-envelope-o fa-1x"></i> XXXXXXX@gmail.com</span>
<span><i class="fas fa-globe fa-1x"></i><a class="website" target="_blank" href="http://navigosurg.com">navigosurg.com</a></span></div>
<div class="read margin-t20">NavigoSurg turns a standard CT scan into a 3D map of the liver for surgeons.</div>
<div class="bottom-content clearfix startup-grid"> <span class="content-section"> <span class="title">STAGE</span> <span class="content">Early Traction</span> </span>
<span class="content-section focusSection"> <span class="title">FOCUS SECTOR</span> <span class="content">Healthcare Technology </span></span>
<span class="content-section"> <span class="title">NO OF ACTIVE YEARS</span> <span class="content"> <p class="numberofyears">0-1 Years</p> </span> </span></div>`;

test("Startup India: an all-India search address, the list and a startup's own page", () => {
  assert.equal(startupIndiaUrl(2), "https://www.startupindia.gov.in/content/sih/en/search.html?stages=scaling%20earlytraction&roles=Startup&page=2");
  assert.doesNotMatch(startupIndiaUrl(), /cities=/);
  const list = parseStartupIndiaList(SI_LIST);
  assert.equal(list.length, 2);
  assert.deepEqual(
    { name: list[0].name, stage: list[0].stage, city: list[0].city, industry: list[0].industry, id: list[0].id },
    { name: "NAVIGOSURG PRIVATE LIMITED", stage: "Early Traction", city: "Nagpur", industry: "Healthcare & Lifesciences", id: "6ae8386ee4b06076ed33cb26" },
  );
  const p = parseStartupIndiaProfile(SI_PROFILE);
  assert.equal(p.website, "http://navigosurg.com");
  assert.match(p.about, /3D map of the liver/);
  assert.equal(p.sector, "Healthcare Technology");
  assert.equal(p.years, "0-1 Years");
  // The page before it's drawn holds template code, not a website.
  assert.equal(parseStartupIndiaProfile(`<a class="website" href="{{{getValidLink user.startup.website}}}">x</a>`).website, null);
});

test("registered names read the way people say them", () => {
  assert.equal(tidyStartupName("NAVIGOSURG PRIVATE LIMITED"), "Navigosurg");
  assert.equal(tidyStartupName("KANRIVO SPACES PRIVATE LIMITED"), "Kanrivo Spaces");
  assert.equal(tidyStartupName("ProSAR EcoTech Pvt Ltd"), "ProSAR EcoTech");
  assert.equal(isStartupKind("Startups"), true);
  assert.equal(isStartupKind("Health"), false);
});

test("YC: the India list, a company page, and city names", () => {
  const html = `<a class="!py-4 _company_1w0aw_370" href="/companies/groww"><div><span class="_coName_1w0aw_485">Groww</span><span class="_coLocation_1w0aw_501">Bengaluru, KA, India</span></div><div class="mb-1.5 text-sm"><span>Making financial services simple.</span></div><div class="_pillWrapper_1w0aw_33"><a href="/companies?batch=Winter 2018"><span class="pill flex _pill_1w0aw_33 ">Winter 2018</span></a><a href="/companies?industry=Fintech"><span class="pill _pill_1w0aw_33 ">Fintech</span></a></div></a>`;
  const [g] = parseYcList(html);
  assert.deepEqual({ id: g.id, name: g.name, city: g.city, stage: g.stage, industry: g.industry }, { id: "groww", name: "Groww", city: "Bengaluru, KA, India", stage: "Winter 2018", industry: "Fintech" });
  assert.equal(ycCity("Bengaluru, KA, India"), "Bengaluru");
  assert.equal(ycCity(null), null);
  const page = `<div id="app" data-page="{&quot;props&quot;:{&quot;company&quot;:{&quot;website&quot;:&quot;https://groww.in&quot;,&quot;team_size&quot;:1050,&quot;one_liner&quot;:&quot;Investing made simple&quot;,&quot;location&quot;:&quot;Bengaluru, India&quot;,&quot;founders&quot;:[{&quot;full_name&quot;:&quot;Lalit Keshre&quot;}]}}}"></div>`;
  assert.deepEqual(parseYcCompany(page), { website: "https://groww.in", teamSize: 1050, about: "Investing made simple", location: "Bengaluru, India", founders: ["Lalit Keshre"] });
});

test("asking for work: a careers box is fine, a person still comes first", () => {
  const emails = ["info@kanrivo.com", "careers@kanrivo.com", "rahul@kanrivo.com", "noreply@kanrivo.com"];
  assert.deepEqual(rankEmails(emails, "https://kanrivo.com", { forWork: true }), ["rahul@kanrivo.com", "careers@kanrivo.com", "info@kanrivo.com"]);
  // A website pitch still never writes to careers@.
  assert.deepEqual(rankEmails(emails, "https://kanrivo.com"), ["rahul@kanrivo.com", "info@kanrivo.com"]);
});

test("a startup's follow-up asks again about helping, not about a website", () => {
  const d = followUpDraft({ kind: "followup_1", firstSubject: "Can I help Kanrivo?", contactName: "Rahul Shah", companyName: "Kanrivo", studentName: "Asha", problem: "About this startup", evidence: "", forWork: true });
  assert.match(d.body, /^Hi Rahul,/);
  assert.match(d.body, /small task/);
  assert.doesNotMatch(d.body, /website/);
  assert.match(d.body, /reply "no"/);
});

test("NCS: job cards are read, 'earn from home' posts are left out", async () => {
  const { parseNcs, ncsUrl, sourceOf, isListingId, SOURCE_LABEL } = await import("../lib/more-sources.ts");
  const card = (title, org, about, type, extra = "") =>
    `<div _ngcontent-ng-c1="" class="card mb-3 shadow-sm ng-star-inserted"><div class="card-body p-3"><div class="row"><div class="col-md-10"><h6 _ngcontent-ng-c1="" class="mb-1 fw-bold job-title">${title}</h6><div class="d-flex flex-wrap gap-3 location mb-2 mt-2"><span><i class="bi bi-geo-alt-fill"></i> NAGPUR</span><span><i class="bi bi-buildings-fill"></i> ${org}</span><span><i class="bi bi-briefcase-fill"></i> 0 years - 1 years experience </span></div><p class="primary-skill-list mb-2 mt-2">What do you need for this opportunity?</p><div class="primary-skill-list mb-2 mt-2">${about}</div><div class="badges-wrapper"><div class="badges-container mt-3"><span class="custom-badge">${type}</span><span class="custom-badge">IT</span><span class="custom-badge">N/A</span><span class="custom-badge ng-star-inserted">Web Developer</span><span class="custom-badge ng-star-inserted">React</span>${extra}</div></div><div class="d-flex gap-3"><small class="post-date">6 days ago</small><small class="location">59 applicants</small><small class="salary ng-star-inserted"> ₹2.0 - ₹4.0 LPA </small></div></div></div></div></div>`;
  const html =
    card("Web Developer Intern", "Zipflo Private Limited", "Build pages for our store in React.", "INTERNSHIP") +
    card("Frontend Developer", "Acme Tech", "Work on our dashboard.", "FULL_TIME") +
    card("Executive Assistant", "Yasmin interprises", "EARNING FROM HOME – OPPORTUNITY • Freshers Can Apply • DM FOR MORE DETAILS", "PART_TIME");
  const list = parseNcs(html);
  assert.equal(list.length, 2);
  const [a, b] = list;
  assert.equal(a.kind, "internships");
  assert.equal(b.kind, "jobs");
  assert.equal(a.title, "Web Developer Intern");
  assert.equal(a.org, "Zipflo Private Limited");
  assert.deepEqual(a.places, ["Nagpur"]);
  assert.equal(a.applicants, 59);
  assert.deepEqual(a.eligible, ["Freshers"]);
  assert.ok(a.skills.includes("React"));
  assert.equal(a.url, "https://ncs.gov.in/job-listing?keyword=Web%20Developer%20Intern");
  assert.equal(sourceOf(a), "ncs");
  assert.equal(isListingId(a.id), true);
  assert.equal(SOURCE_LABEL.ncs, "NCS");
  assert.equal(ncsUrl(""), "https://ncs.gov.in/job-listing");
});

test("a lowercase name from a website is capitalised for the greeting", async () => {
  const { niceName } = await import("../lib/business-filter.ts");
  assert.equal(niceName("shubham sharma"), "Shubham Sharma");
  assert.equal(niceName("McDonald"), "McDonald");
  assert.equal(niceName(null), null);
});
