// Which web search results are a real local business's own website, and what
// that business is called (6 Dec: "Why is it searching MakeMyTrip for a
// cafe?", and names like "Contact Us", "Portfolio" or "Syllabus").
// Plain rules, no network and no "@/" imports, so the tests load this file
// directly. lib/olostep-find.ts then asks Gemini about whatever is left.

// Sites that are never one small business's own website: listings and
// directories, booking, travel, food delivery and review apps, college
// finders, job and property portals, social networks, marketplaces, news,
// blogs and site builders' shared addresses.
const NOT_A_BUSINESS = [
  // directories and listings
  "justdial", "sulekha", "indiamart", "tradeindia", "asklaila", "grotal", "yellowpages", "threebestrated", "top10", "joonsquare",
  "nearbuy", "yelp", "foursquare", "mapquest", "mapcarta", "mapsofindia", "wikimapia", "wanderlog", "lbb", "so.city", "whatshot",
  "localo", "cybo", "hotfrog", "zaubacorp", "tofler", "crunchbase", "clutch", "goodfirms", "designrush", "sortlist",
  // food, travel and stays
  "zomato", "swiggy", "magicpin", "eazydiner", "dineout", "restaurantguru", "burrp", "zomaland", "eatsure", "dunzo",
  "tripadvisor", "makemytrip", "goibibo", "cleartrip", "yatra", "ixigo", "easemytrip", "booking", "agoda", "expedia", "trivago",
  "airbnb", "oyorooms", "oyo", "treebo", "fabhotels", "holidify", "thrillophilia", "tripoto", "traveltriangle", "hotels",
  // health
  "practo", "lybrate", "clinicspots", "credihealth", "medifee", "hexahealth", "bajajfinservhealth", "apollo247", "1mg",
  "pristyncare", "mfine", "docprime", "whatclinic",
  // college and course finders
  "shiksha", "collegedunia", "careers360", "collegedekho", "getmyuni", "jagranjosh", "edufever", "targetstudy",
  "indiastudychannel", "studyguideindia", "universitykart", "collegesearch", "collegebatch", "kollegeapply", "aglasem",
  "embibe", "byjus", "unacademy", "leverageedu", "campusoption", "zollege", "indcareer", "careerindia", "successcds",
  "admissionindia", "collegeduniya", "eduvidya", "minglebox", "schoolmykids", "edustoke", "yellowslate",
  // jobs and property
  "naukri", "indeed", "glassdoor", "internshala", "ambitionbox", "apna", "shine", "monsterindia", "foundit",
  "housing", "99acres", "magicbricks", "nobroker", "commonfloor", "squareyards",
  // social, search, marketplaces, publishing
  "google", "goo.gl", "facebook", "fb", "instagram", "linkedin", "youtube", "twitter", "x", "threads", "pinterest",
  "wikipedia", "wikimedia", "quora", "reddit", "medium", "blogspot", "wordpress", "tumblr", "substack", "scribd",
  "slideshare", "issuu", "amazon", "flipkart", "myntra", "meesho", "apple", "play",
  // news
  "timesofindia", "indiatimes", "hindustantimes", "ndtv", "thehindu", "indianexpress", "news18", "lokmat", "dnaindia",
  "deccanherald", "livemint", "economictimes", "thebetterindia", "scoopwhoop", "zeenews", "abplive", "bhaskar",
  "navbharattimes", "thehitavada", "nagpurtoday", "patrika", "loksatta", "maharashtratimes",
  // public transport
  "mahametro", "metrorailnagpur",
];
const BLOCKED = new RegExp(`(^|\\.)(${NOT_A_BUSINESS.map((d) => d.replace(/\./g, "\\.")).join("|")})\\.[a-z.]+$`, "i");
const GOVERNMENT = /\.(gov|nic|gov\.in|nic\.in|gov\.uk|mil)$|(^|\.)gov\.[a-z]{2}$/i;

export function siteDomain(url: string): string | null {
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}

// A listing, app, portal, news or government site (never a business to pitch).
export function notABusinessSite(url: string): boolean {
  const domain = siteDomain(url);
  return !domain || BLOCKED.test(domain) || GOVERNMENT.test(domain);
}

// "Top 10 cafes in Nagpur", "List of colleges", "near me": a page that lists
// many businesses, not one business's own page.
const LISTING_TITLE = /\b(top|best)\s+\d+\b|\b\d+\s+(best|top|must|popular|famous|cheap|amazing|great)\b|\blist of\b|\bnear me\b|\bdirectory\b|\bthings to do\b|\bplaces to (eat|visit|stay)\b|\bphone numbers?\b.*\breviews?\b/i;
const LISTING_PATH = /\/(search|list|listing|listings|directory|category|categories|top-\d+|best-[a-z-]+-in-)/i;
export function looksLikeListing(title: string, url: string): boolean {
  let path = "";
  try {
    path = new URL(url).pathname;
  } catch {}
  return LISTING_TITLE.test(title) || LISTING_PATH.test(path);
}

// Page titles that name a page, not a business.
const PAGE_WORDS = new Set(
  [
    "home", "homepage", "home page", "welcome", "index", "main", "contact", "contact us", "contacts", "get in touch", "reach us",
    "about", "about us", "who we are", "our story", "portfolio", "our work", "work", "projects", "gallery", "photos", "photo gallery",
    "menu", "our menu", "food menu", "services", "our services", "products", "our products", "blog", "news", "events", "careers",
    "jobs", "faq", "faqs", "reviews", "testimonials", "book a table", "reservations", "reservation", "order online", "locations",
    "location", "find us", "privacy policy", "terms", "terms and conditions", "login", "log in", "sign in", "register",
    "admissions", "admission", "syllabus", "courses", "programs", "programmes", "faculty", "departments", "department", "results",
    "notices", "notice board", "downloads", "fees", "fee structure", "placements", "placement", "facilities", "infrastructure",
    "education institutes", "institutes", "colleges", "schools", "restaurants", "cafes", "page not found", "404", "not found",
    "untitled", "coming soon", "under construction", "default page", "just another wordpress site", "my blog", "shop", "store",
    "cart", "checkout", "team", "our team", "pricing", "offers", "deals", "media", "press",
  ],
);
const tidy = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
export function isPageWord(text: string): boolean {
  return PAGE_WORDS.has(tidy(text));
}

// "Intelligence built around your business": a slogan, not a name. Names
// are mostly capitalised words; slogans are mostly small words.
export function looksLikeSlogan(text: string): boolean {
  const words = text.split(/\s+/).filter((w) => /[a-z]/i.test(w));
  if (words.length < 4) return false;
  const small = words.filter((w) => /^[a-z]/.test(w)).length;
  return small >= words.length / 2 || words.length > 8;
}

// A name we shouldn't show as the business's name.
export function badName(name: string): boolean {
  const n = name.trim();
  return !n || n.length > 60 || isPageWord(n) || looksLikeSlogan(n) || LISTING_TITLE.test(n);
}

// "maujicafe.com" -> "Mauji Cafe", "centrepointhospitality.in" ->
// "Centrepoint Hospitality". Only longer, telling words are split off, so
// "innovation" doesn't turn into "inn ovation".
const SPLIT_WORDS = [
  "technologies", "hospitality", "restaurant", "photography", "consultants", "associates", "institute", "interiors", "solutions",
  "academy", "kitchen", "bakery", "bistro", "coffee", "lounge", "resort", "clinic", "dental", "hospital", "physio", "studio",
  "design", "digital", "beauty", "fitness", "school", "college", "classes", "coaching", "travels", "realty", "motors", "pharma",
  "boutique", "jewellers", "foods", "house", "hotel", "grill", "salon", "media", "india", "group", "tours", "homes", "store",
  "labs", "tech", "yoga", "cafe", "chai",
].sort((a, b) => b.length - a.length);
export function nameFromDomain(domain: string, city = ""): string {
  const base = domain.replace(/^www\./, "").split(".")[0] ?? domain;
  const words = [...SPLIT_WORDS, ...(city.trim().length >= 4 ? [city.trim().toLowerCase()] : [])];
  const spaced = base
    .replace(/[-_]+/g, " ")
    .replace(new RegExp(`(${words.join("|")})`, "gi"), " $1 ")
    .replace(/\s+/g, " ")
    .trim();
  return spaced
    .split(" ")
    .map((w) => (w.length <= 4 && !/[aeiou]/i.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// The business's name from a search result's page title, or from its web
// address when the title is a page name ("Contact Us") or a slogan.
// Parts that match the web address win ("SIBM" for sibmnagpur.edu.in).
export function nameFromTitle(title: string, domain: string, city: string): string {
  const parts = title
    .split(/\s+[|–—-]\s+|\s*\|\s*|:\s+|\s+[·•]\s+/)
    .map((p) => p.trim().replace(/^(welcome to|home of|official (website|site) of)\s+/i, ""))
    .filter(Boolean);
  const cityOnly = new RegExp(`^${city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i");
  const ok = parts.filter((p) => !badName(p) && !cityOnly.test(p) && !/\b(best|top|near me|official (site|website))\b/i.test(p));
  const base = squash(domain.split(".")[0] ?? "");
  const matches = (p: string) => {
    const s = squash(p);
    const initials = squash(p.split(/\s+/).map((w) => w[0] ?? "").join(""));
    return s.length >= 3 && (base.includes(s) || s.includes(base) || (initials.length >= 3 && base.startsWith(initials)));
  };
  return ok.find(matches) ?? ok[0] ?? nameFromDomain(domain, city);
}

// ---------- Who to write to (6 Dec: "nobody's going to read my email") ----------

// Addresses nobody reads, or that reach the wrong person (the web designer
// credited in the footer, the admissions office, a no-reply robot).
const NEVER_WRITE = /^(no-?reply|do-?not-?reply|donotreply|mailer-daemon|postmaster|webmaster|hostmaster|abuse|privacy|dpo|gdpr|legal|security|unsubscribe|bounces?|careers?|jobs?|hr|recruit\w*|placements?|tpo|admissions?|exams?|examination\w*|results?|grievances?|complaints?|billing|invoices?|accounts?|test|user|name|email|you|your\w*|someone|example)@/i;
const PLACEHOLDER = /@(example|domain|email|yourdomain|yourcompany|company|website|sentry|wixpress|godaddy)\./i;
const FREE_MAIL = /@(gmail|googlemail|yahoo|ymail|rediffmail|outlook|hotmail|live|icloud|me|protonmail|proton|zoho|zohomail|aol)\.[a-z.]+$/i;
const ROLE_BOX = /^(info|contact|contactus|hello|hi|enquiry|enquiries|inquiry|inquiries|office|admin|support|sales|mail|team|bookings?|reservations?|appointments?|reception|care|help|customercare|marketing|business|general)([._-]?[a-z]*)?@/i;

// The addresses worth writing to, best first: a person at the business
// (dr.joshi@…) first, then the owner's own Gmail-style address, then the
// business's shared inbox (info@…). Addresses at some other company's
// domain are left out: on small sites that's usually the web designer.
// 7 Dec: when asking a startup for work (forWork), its careers, jobs and HR
// boxes are the right place, so they are allowed and come just after a person.
const WORK_BOX = /^(careers?|jobs?|hr|hiring|recruit\w*|talent|people|internships?)([._-]?[a-z]*)?@/i;

export function rankEmails(emails: string[], website: string | null, opts: { forWork?: boolean } = {}): string[] {
  const site = website ? siteDomain(website) : null;
  const siteBase = site?.split(".")[0] ?? "";
  const score = (e: string): number | null => {
    const email = e.trim().toLowerCase();
    const work = Boolean(opts.forWork) && WORK_BOX.test(email);
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email) || (NEVER_WRITE.test(email) && !work) || PLACEHOLDER.test(email)) return null;
    const domain = email.split("@")[1];
    const own = Boolean(site) && (domain === site || domain.endsWith(`.${site}`) || site!.endsWith(`.${domain}`) || (siteBase.length >= 4 && domain.split(".")[0] === siteBase));
    const free = FREE_MAIL.test(email);
    if (!own && !free) return null;
    if (work) return own ? 3.5 : 2.5;
    const role = ROLE_BOX.test(email);
    const institution = /\.(edu|ac)(\.[a-z]{2})?$/.test(domain);
    return (own ? 2 : 1) + (role ? 0 : 2) - (institution && role ? 1 : 0);
  };
  const scored = [...new Set(emails.map((e) => e.trim().toLowerCase()))].map((e) => ({ e, s: score(e) })).filter((x): x is { e: string; s: number } => x.s !== null);
  return scored.sort((a, b) => b.s - a.s).map((x) => x.e);
}

// The owner or lead person named on their own site, to greet by name.
export function ownerName(people: { name?: string; role?: string }[] | null | undefined): string | null {
  const ok = (p: { name?: string; role?: string }) => {
    const n = (p.name ?? "").trim();
    return n.length >= 3 && n.length <= 40 && /^[\p{L} .'-]+$/u.test(n) && n.split(/\s+/).length <= 5 && !/\b(team|our|staff|admin|management|contact|us|clinic|cafe|hospital|services)\b/i.test(n);
  };
  const list = (people ?? []).filter(ok);
  const lead = list.find((p) => /owner|founder|director|proprietor|partner|principal|head|chef|doctor|dentist|physio|consultant|ceo|manager/i.test(p.role ?? "") || /^dr\.?\s/i.test(p.name ?? ""));
  return (lead ?? (list.length === 1 ? list[0] : null))?.name?.trim() ?? null;
}

// "shubham sharma" from a website greets them as "Shubham" (7 Dec). Names
// already written with capitals are kept as they are.
export function niceName(name: string | null | undefined): string | null {
  const n = name?.trim();
  if (!n) return null;
  return n === n.toLowerCase() ? n.replace(/(^|[\s'-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase()) : n;
}
