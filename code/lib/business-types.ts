// The business types a student can pick in a search, and how each one maps
// to a Crustdata company search. The phone app shows the same labels
// (mobile/lib/data/models.dart, businessTypes) and saves the label in
// searches.sector, so the label is the key here.
//
// industries: values for the Crustdata filter basic_info.industries. LinkedIn
// renamed many industries, so both the old and the new name are listed.
// keyword: extra word to look for in the company name or description, for
// types that share a broad industry (dentists sit under "Medical Practices").
//
// Every industry value below was confirmed with Crustdata's free
// autocomplete on 22 Nov 2026, so no credits go on searches that match nothing.
// "Other" (free text typed by the student) has no mapping: the find step
// falls back to an Olostep web search for "<text> in <city>".

// Types added on 5 Dec (Aarryan wanted many more industries in the
// drop-down) have no Crustdata mapping (industries: []). That's fine:
// Olostep is the business finder, and it searches the web for the label.
export const GROUPS = ["All types", "Health", "Food and stays", "Beauty and fitness", "Education", "Shops and brands", "Professional services", "Home and property", "Travel and auto", "Events and media", "Tech and online"] as const;

export type BusinessType = {
  label: string;
  group: (typeof GROUPS)[number];
  industries: string[];
  keyword?: string;
};

const health = ["Hospitals and Health Care", "Hospital & Health Care", "Medical Practices", "Medical Practice", "Mental Health Care"];
const software = ["Software Development", "Computer Software"];
const itServices = ["IT Services and IT Consulting", "Information Technology & Services"];
const fitness = ["Wellness and Fitness Services", "Health, Wellness & Fitness"];

export const businessTypes: BusinessType[] = [
  // Health
  { label: "Clinics and hospitals", group: "Health", industries: health },
  { label: "Dental clinics", group: "Health", industries: health, keyword: "dental" },
  { label: "Physiotherapy clinics", group: "Health", industries: health, keyword: "physiotherapy" },
  { label: "Eye clinics and opticians", group: "Health", industries: [] },
  { label: "Skin and hair clinics", group: "Health", industries: [] },
  { label: "Diagnostic labs", group: "Health", industries: [] },
  { label: "Pharmacies", group: "Health", industries: [] },
  { label: "Veterinary clinics", group: "Health", industries: [] },
  { label: "Therapists and counsellors", group: "Health", industries: [] },
  // Food and stays
  { label: "Cafes and restaurants", group: "Food and stays", industries: ["Restaurants", "Food and Beverage Services", "Food & Beverages"] },
  { label: "Bakeries and sweet shops", group: "Food and stays", industries: [] },
  { label: "Cloud kitchens and caterers", group: "Food and stays", industries: [] },
  { label: "Hotels", group: "Food and stays", industries: ["Hospitality", "Hotels and Motels"] },
  { label: "Homestays and resorts", group: "Food and stays", industries: [] },
  // Beauty and fitness
  { label: "Salons and spas", group: "Beauty and fitness", industries: [...fitness, "Personal Care Services", "Cosmetics"], keyword: "salon" },
  { label: "Gyms and fitness", group: "Beauty and fitness", industries: fitness },
  { label: "Yoga studios", group: "Beauty and fitness", industries: [] },
  { label: "Dance and music classes", group: "Beauty and fitness", industries: [] },
  // Education
  { label: "Coaching institutes", group: "Education", industries: ["Education Administration Programs", "Education Management", "Professional Training and Coaching", "Professional Training & Coaching"] },
  { label: "Schools", group: "Education", industries: ["Primary and Secondary Education", "Education Management"] },
  { label: "Preschools and daycares", group: "Education", industries: [] },
  { label: "Colleges", group: "Education", industries: [] },
  { label: "Language and test-prep classes", group: "Education", industries: [] },
  // Shops and brands
  { label: "Retail shops", group: "Shops and brands", industries: ["Retail"] },
  { label: "Clothing boutiques", group: "Shops and brands", industries: [] },
  { label: "Jewellers", group: "Shops and brands", industries: [] },
  { label: "Furniture and home decor stores", group: "Shops and brands", industries: [] },
  { label: "Electronics and mobile shops", group: "Shops and brands", industries: [] },
  { label: "Florists and gift shops", group: "Shops and brands", industries: [] },
  { label: "E-commerce and D2C brands", group: "Shops and brands", industries: ["Retail", "Online and Mail Order Retail", "Consumer Goods", "Retail Apparel and Fashion", "Personal Care Product Manufacturing"], keyword: "online" },
  { label: "Manufacturers and exporters", group: "Shops and brands", industries: [] },
  // Professional services
  { label: "CA and accounting firms", group: "Professional services", industries: ["Accounting"] },
  { label: "Law firms", group: "Professional services", industries: ["Law Practice", "Legal Services"] },
  { label: "Insurance agents", group: "Professional services", industries: [] },
  { label: "Recruitment agencies", group: "Professional services", industries: [] },
  { label: "Printing shops", group: "Professional services", industries: [] },
  { label: "NGOs and charities", group: "Professional services", industries: [] },
  // Home and property
  { label: "Real estate", group: "Home and property", industries: ["Real Estate"] },
  { label: "Architects and interior designers", group: "Home and property", industries: ["Architecture and Planning", "Interior Design"] },
  { label: "Builders and contractors", group: "Home and property", industries: [] },
  { label: "Packers and movers", group: "Home and property", industries: [] },
  { label: "Pest control and cleaning", group: "Home and property", industries: [] },
  { label: "Solar installers", group: "Home and property", industries: [] },
  // Travel and auto
  { label: "Travel agencies", group: "Travel and auto", industries: ["Travel Arrangements", "Leisure, Travel & Tourism"] },
  { label: "Car dealers and garages", group: "Travel and auto", industries: [] },
  { label: "Driving schools", group: "Travel and auto", industries: [] },
  // Events and media
  { label: "Event planners", group: "Events and media", industries: ["Events Services"] },
  { label: "Wedding photographers", group: "Events and media", industries: [] },
  { label: "Banquet halls", group: "Events and media", industries: [] },
  { label: "Marketing and design agencies", group: "Events and media", industries: ["Advertising Services", "Marketing & Advertising", "Design Services", "Graphic Design"] },
  // Tech and online
  { label: "Tech startups", group: "Tech and online", industries: [...software, "Technology, Information and Internet", "Internet"] },
  { label: "IT services and software agencies", group: "Tech and online", industries: itServices },
  { label: "SaaS and software products", group: "Tech and online", industries: software, keyword: "SaaS" },
  { label: "Edtech", group: "Tech and online", industries: ["E-Learning Providers", "E-learning"] },
  { label: "Fintech", group: "Tech and online", industries: ["Financial Services"], keyword: "fintech" },
];

// 6 Dec (Aarryan: "let's just use Health… everything should come under
// that"): the drop-down now shows only these broad kinds. Each one searches
// the web for its smaller kinds in turn (one new web search per run at most,
// to save Olostep credits), and keeps only small, owner-run local businesses:
// no big hospitals, colleges or chains, whose emails nobody reads.
export type Group = (typeof GROUPS)[number];
export const BROAD: Record<Group, { hint: string; searches: string[] }> = {
  Health: { hint: "Clinics, dentists, physios, vets, labs, pharmacies, therapists", searches: ["Dental clinics", "Physiotherapy clinics", "Veterinary clinics", "Diagnostic labs", "Skin and hair clinics", "Eye clinics and opticians", "Private clinics", "Therapists and counsellors", "Pharmacies"] },
  "Food and stays": { hint: "Cafes, restaurants, bakeries, caterers, hotels, homestays", searches: ["Cafes", "Restaurants", "Bakeries and sweet shops", "Cloud kitchens and caterers", "Homestays and resorts", "Hotels"] },
  "Beauty and fitness": { hint: "Salons, spas, gyms, yoga, dance and music classes", searches: ["Salons and spas", "Gyms and fitness studios", "Yoga studios", "Dance and music classes"] },
  Education: { hint: "Coaching, tuition, preschools, language and test-prep classes", searches: ["Coaching institutes", "Preschools and daycares", "Language and test-prep classes", "Tuition classes"] },
  "Shops and brands": { hint: "Boutiques, jewellers, furniture, electronics, florists, D2C brands", searches: ["Clothing boutiques", "Jewellers", "Furniture and home decor stores", "Florists and gift shops", "Electronics and mobile shops", "D2C brands"] },
  "Professional services": { hint: "CAs, lawyers, insurance, recruiters, printers, NGOs", searches: ["CA and accounting firms", "Law firms", "Insurance agents", "Recruitment agencies", "Printing shops", "NGOs"] },
  "Home and property": { hint: "Real estate, architects, interiors, builders, movers, solar", searches: ["Architects and interior designers", "Real estate agents", "Builders and contractors", "Packers and movers", "Pest control and cleaning", "Solar installers"] },
  "Travel and auto": { hint: "Travel agents, car dealers, garages, driving schools", searches: ["Travel agencies", "Car garages", "Car dealers", "Driving schools"] },
  "Events and media": { hint: "Event planners, photographers, banquet halls, agencies", searches: ["Event planners", "Wedding photographers", "Banquet halls"] },
  "Tech and online": { hint: "Small tech startups, IT services, SaaS, edtech", searches: ["Tech startups", "IT services companies", "Edtech startups"] },
  // 8 Dec (Aarryan): "All types" is the default. It takes turns through the
  // kinds above (a dentist, then a cafe, then a salon...), so one run still
  // costs at most one new Maps search and one new web search, the same as any
  // other kind. Tech is left out: they build websites themselves.
  "All types": { hint: "Any small local business: clinics, cafes, salons, coaching, shops and more", searches: [] },
};
{
  const lists = GROUPS.filter((g) => g !== "All types" && g !== "Tech and online").map((g) => BROAD[g].searches);
  for (let i = 0; i < Math.max(...lists.map((l) => l.length)); i++) for (const l of lists) if (l[i]) BROAD["All types"].searches.push(l[i]);
}

// How a kind is described to the AI that checks each website.
export const aboutGroup = (g: Group) => (g === "All types" ? `small local business (${BROAD[g].hint.toLowerCase()})` : `${g.toLowerCase()} business (${BROAD[g].hint.toLowerCase()})`);

export const isGroup = (label: string): label is Group => (GROUPS as readonly string[]).includes(label);

// Every saved "sector" that belongs to a pick: a broad kind takes its old
// smaller kinds too, so businesses found before 6 Dec are still reused.
export function sectorsFor(label: string): string[] {
  if (!isGroup(label)) return [label];
  if (label === "All types") {
    const tech = (t: string) => t === "Tech and online" || groupOf(t) === "Tech and online";
    return [...new Set([...GROUPS, ...businessTypes.map((t) => t.label), ...BROAD[label].searches, ...Object.values(BROAD).flatMap((b) => b.searches)])].filter((t) => !tech(t));
  }
  return [...new Set([label, ...businessTypes.filter((t) => t.group === label).map((t) => t.label), ...BROAD[label].searches])];
}

// What to search the web for, in order. Typed-in kinds search for themselves.
export function searchesFor(label: string): string[] {
  return isGroup(label) ? BROAD[label].searches : [label];
}

// A broad kind for an older, smaller kind ("Colleges" -> "Education").
export function groupOf(label: string): Group | null {
  if (isGroup(label)) return label;
  return businessTypes.find((t) => t.label === label)?.group ?? (Object.keys(BROAD) as Group[]).find((g) => BROAD[g].searches.includes(label)) ?? null;
}

export function businessTypeFor(label: string): BusinessType | undefined {
  if (isGroup(label)) {
    const kinds = businessTypes.filter((t) => t.group === label);
    return { label, group: label, industries: [...new Set(kinds.flatMap((t) => t.industries))] };
  }
  return businessTypes.find((t) => t.label === label);
}
