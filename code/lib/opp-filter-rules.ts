// The rules behind the Filters button on Opportunities (8 Dec, his ask: filters
// students actually think about). Kept apart from the screen, with only type
// imports, so the tests can run them.
//
// - How it runs: online, in person, or hybrid (both). Hybrid ones also show
//   under Online and In person, since you can do them either way.
// - Place: in my city, in my state, or outside my city (from the city in your
//   profile). Only listings that name a place and aren't online-only.
// - How many applied: up to a number. Listings that don't say are hidden.
// - Paid or prizes, closes this week, open to college students, and site.

import type { Match } from "./match";
import type { Opportunity } from "./unstop";
import type { SourceName } from "./more-sources";

export type HowItRuns = "online" | "in person" | "hybrid";
export type Near = "" | "city" | "state" | "outside";
export type Filters = { where: "" | HowItRuns; near: Near; maxApplied: number | null; soon: boolean; paid: boolean; students: boolean; site: "" | SourceName };
export const NO_FILTERS: Filters = { where: "", near: "", maxApplied: null, soon: false, paid: false, students: false, site: "" };
export const countOn = (f: Filters) => [f.where, f.near, f.maxApplied !== null, f.soon, f.paid, f.students, f.site].filter(Boolean).length;
export const filtersOn = (f: Filters) => countOn(f) > 0;

// Hybrid: Internshala marks a place "(hybrid)"; the others only say it in words
// ("hybrid", "online and offline", an offline finale after online rounds).
const HYBRID_WORDS = /\bhybrid\b|\bonline\s*(?:and|&|\+|\/|or)\s*offline\b|\boffline\s*(?:and|&|\+|\/|or)\s*online\b|\bfinale?\b[^.\n]{0,60}\b(?:offline|on[- ]campus|in[- ]person)\b/i;
export function howItRuns(o: Pick<Opportunity, "mode" | "places" | "title" | "summary">): HowItRuns | null {
  if (o.places.some((p) => /\(hybrid\)/i.test(p)) || HYBRID_WORDS.test(`${o.title}\n${o.summary}`)) return "hybrid";
  return o.mode;
}

// Cities and the state they're in, for "In my state". Old and new names both.
const STATES: Record<string, string[]> = {
  Maharashtra: ["mumbai", "bombay", "navi mumbai", "thane", "pune", "poona", "nagpur", "nashik", "aurangabad", "chhatrapati sambhajinagar", "solapur", "kolhapur", "amravati", "akola", "nanded", "sangli", "jalgaon", "chandrapur", "vasai-virar", "vasai", "virar", "lonavala", "wardha", "latur", "satara", "ahmednagar", "panvel", "kalyan", "dombivli"],
  Karnataka: ["bengaluru", "bangalore", "mysuru", "mysore", "mangaluru", "mangalore", "hubballi-dharwad", "hubballi", "hubli", "dharwad", "belagavi", "belgaum", "manipal", "udupi", "davangere", "shivamogga"],
  "Tamil Nadu": ["chennai", "madras", "coimbatore", "madurai", "tiruchirappalli", "trichy", "salem", "erode", "vellore", "tirunelveli", "tiruppur", "kanchipuram", "hosur", "thanjavur"],
  Telangana: ["hyderabad", "secunderabad", "warangal", "karimnagar", "nizamabad"],
  "Andhra Pradesh": ["visakhapatnam", "vizag", "vijayawada", "guntur", "nellore", "tirupati", "kakinada", "kurnool", "rajahmundry", "amaravati"],
  Kerala: ["kochi", "cochin", "ernakulam", "thiruvananthapuram", "trivandrum", "kozhikode", "calicut", "thrissur", "kollam", "kannur", "palakkad", "kottayam"],
  Delhi: ["delhi", "new delhi"],
  Haryana: ["gurugram", "gurgaon", "faridabad", "panipat", "ambala", "karnal", "sonipat", "hisar", "rohtak", "kurukshetra"],
  "Uttar Pradesh": ["noida", "greater noida", "ghaziabad", "lucknow", "kanpur", "agra", "varanasi", "allahabad", "prayagraj", "meerut", "aligarh", "bareilly", "gorakhpur", "moradabad", "mathura", "jhansi"],
  Gujarat: ["ahmedabad", "surat", "vadodara", "baroda", "rajkot", "gandhinagar", "bhavnagar", "jamnagar", "anand", "junagadh"],
  Rajasthan: ["jaipur", "jodhpur", "udaipur", "kota", "ajmer", "bikaner", "pilani", "alwar"],
  "Madhya Pradesh": ["indore", "bhopal", "jabalpur", "gwalior", "ujjain", "sagar"],
  Chhattisgarh: ["raipur", "bhilai", "bilaspur", "durg"],
  "West Bengal": ["kolkata", "calcutta", "durgapur", "siliguri", "howrah", "asansol", "kharagpur"],
  Odisha: ["bhubaneswar", "cuttack", "rourkela", "raurkela", "berhampur", "sambalpur"],
  Bihar: ["patna", "gaya", "muzaffarpur", "bhagalpur"],
  Jharkhand: ["ranchi", "jamshedpur", "dhanbad", "bokaro"],
  Punjab: ["ludhiana", "amritsar", "jalandhar", "patiala", "mohali", "bathinda", "phagwara"],
  Chandigarh: ["chandigarh"],
  "Himachal Pradesh": ["shimla", "mandi", "dharamshala", "solan"],
  Uttarakhand: ["dehradun", "roorkee", "haridwar", "haldwani", "rishikesh"],
  "Jammu and Kashmir": ["jammu", "srinagar"],
  Assam: ["guwahati", "silchar", "dibrugarh"],
  Meghalaya: ["shillong"],
  Manipur: ["imphal"],
  Goa: ["goa", "panaji", "panjim", "margao", "vasco da gama", "mapusa", "sanquelim", "ponda"],
  Puducherry: ["puducherry", "pondicherry"],
};
const ALIAS: Record<string, string> = {
  bombay: "mumbai", bangalore: "bengaluru", gurgaon: "gurugram", calcutta: "kolkata", madras: "chennai", "new delhi": "delhi", poona: "pune",
  trivandrum: "thiruvananthapuram", cochin: "kochi", ernakulam: "kochi", mysore: "mysuru", mangalore: "mangaluru", baroda: "vadodara", raurkela: "rourkela",
  vizag: "visakhapatnam", allahabad: "prayagraj", hubli: "hubballi", belgaum: "belagavi", calicut: "kozhikode", trichy: "tiruchirappalli", panjim: "panaji", pondicherry: "puducherry",
};

// "Allahabad (Prayagraj)" → ["prayagraj"], "Nagpur, Maharashtra" → ["nagpur"],
// "Bangalore (hybrid)" → ["bengaluru"].
function cityNames(place: string): string[] {
  const p = place.toLowerCase().replace(/\((?:hybrid|remote|on-?site)\)/g, "").trim();
  const first = p.split(",")[0].trim();
  const parts = [first.replace(/\s*\(.*\)\s*/, "").trim(), ...[...first.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].trim())].filter(Boolean);
  return [...new Set(parts.map((x) => ALIAS[x] ?? x))];
}
function stateOfName(name: string): string | null {
  for (const [state, cities] of Object.entries(STATES)) {
    if (state.toLowerCase() === name || cities.some((c) => (ALIAS[c] ?? c) === name || c === name)) return state;
  }
  return null;
}
export function stateOf(place: string): string | null {
  const whole = place.toLowerCase();
  for (const n of cityNames(place)) {
    const s = stateOfName(n);
    if (s) return s;
  }
  // "Pune, Maharashtra" or a place that is just a state.
  for (const state of Object.keys(STATES)) if (new RegExp(`\\b${state.toLowerCase()}\\b`).test(whole)) return state;
  return null;
}
function sameCity(place: string, city: string): boolean {
  const mine = cityNames(city);
  const theirs = cityNames(place);
  // "Navi Mumbai" and "Delhi NCR" count for Mumbai and Delhi.
  return theirs.some((t) => mine.some((m) => t === m || new RegExp(`\\b${m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(t)));
}

export function nearYou(o: Pick<Opportunity, "mode" | "places" | "title" | "summary">, near: Near, city: string | null): boolean {
  if (!near) return true;
  if (!city || !o.places.length || howItRuns(o) === "online") return false;
  const inCity = o.places.some((p) => sameCity(p, city));
  if (near === "city") return inCity;
  if (near === "outside") return !inCity;
  const state = stateOf(city);
  return inCity || (!!state && o.places.some((p) => stateOf(p) === state));
}

// Who can apply (Unstop's list): kept when it names college students, or says
// nothing. Hidden when it's only for school students or working people.
const COLLEGE = /undergrad|postgrad|graduate|engineering|management|mba|arts|commerce|science|college|university|fresher|\ball\b|everyone|anyone|students?/i;
const NOT_COLLEGE = /school|experienced|working professional|professionals? only/i;
export function openToStudents(o: Pick<Opportunity, "eligible">): boolean {
  return !o.eligible.length || o.eligible.some((e) => !NOT_COLLEGE.test(e) && COLLEGE.test(e));
}

const daysLeft = (deadline: string | null, now: number) => {
  const t = deadline ? Date.parse(deadline) : NaN;
  return Number.isNaN(t) ? null : Math.ceil((t - now) / 86_400_000);
};
const siteOf = (id: string): SourceName => {
  const s = id.split(":")[0];
  return s === "internshala" || s === "devfolio" || s === "wellfound" || s === "ncs" ? s : "unstop";
};

export function applyFilters(list: Match[], f: Filters, city: string | null = null, now = Date.now()): Match[] {
  if (!filtersOn(f)) return list;
  return list.filter(({ opportunity: o }) => {
    if (f.where) {
      const how = howItRuns(o);
      if (how !== f.where && how !== "hybrid") return false;
    }
    if (!nearYou(o, f.near, city)) return false;
    if (f.maxApplied !== null && (o.applicants === null || o.applicants > f.maxApplied)) return false;
    if (f.soon) {
      const left = daysLeft(o.deadline, now);
      if (left === null || left < 0 || left > 7) return false;
    }
    if (f.paid && (!o.pay || /unpaid/i.test(o.pay))) return false;
    if (f.students && !openToStudents(o)) return false;
    if (f.site && siteOf(o.id) !== f.site) return false;
    return true;
  });
}
