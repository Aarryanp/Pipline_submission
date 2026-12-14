// Choices on the setup questions and the Profile screen, in one place.

export const SKILL_OPTIONS = [
  { value: "web", label: "Web development", hint: "Fast, simple websites" },
  { value: "design", label: "Design", hint: "Logos, layouts, brand basics" },
  { value: "seo", label: "SEO", hint: "Getting found on Google" },
  { value: "chatbot", label: "Chatbots", hint: "WhatsApp and website chat" },
  { value: "content", label: "Content writing", hint: "Website and blog copy" },
  { value: "social", label: "Social media", hint: "Instagram and Facebook pages" },
  { value: "video", label: "Video editing", hint: "Reels and short videos" },
  { value: "app", label: "App development", hint: "Phone apps" },
] as const;

export const GOAL_OPTIONS = [
  { value: "freelance", label: "Freelance work", hint: "Paid projects for businesses" },
  { value: "internship", label: "An internship", hint: "Learn on the job" },
  { value: "job", label: "A job", hint: "A full-time role" },
] as const;

export const YEAR_OPTIONS = ["1st year", "2nd year", "3rd year", "4th year", "5th year", "Master's student", "PhD student", "Graduate", "Working professional", "Not a student"];

// Indian cities first (most students and businesses are here). Screens add
// cities around the world after these for search (cityChoices in lib/cities.ts).
export const CITY_OPTIONS = [
  "Nagpur", "Mumbai", "Pune", "Delhi", "Bengaluru", "Hyderabad", "Chennai", "Kolkata", "Ahmedabad", "Jaipur",
  "Lucknow", "Indore", "Bhopal", "Chandigarh", "Kochi", "Coimbatore", "Surat", "Vadodara", "Nashik", "Aurangabad",
  "Raipur", "Bhubaneswar", "Patna", "Guwahati", "Dehradun", "Noida", "Gurugram", "Thane", "Navi Mumbai", "Visakhapatnam",
];
export const OTHER_CITY = "Somewhere else";

// Several goals are saved together as "freelance,internship".
export function goalList(goal: string | null | undefined): string[] {
  return (goal ?? "").split(",").map((g) => g.trim()).filter((g) => GOAL_OPTIONS.some((o) => o.value === g));
}

// ---------- Professions (the "What do you do?" step) ----------
// Two levels: first "I'm a…" (Student, Developer, Designer…), then the
// specific kind under it (Backend, UI/UX…). Both are saved in
// students.skill_types (the first eight skills keep their old values, so
// matching and the skill packs still work). Anything typed under "Add your
// own" is saved as the student's own words.
// role: how the one-line bio names them. does: what they do, for the bio.
export type Profession = { value: string; label: string; role: string; does: string };
export type ProfessionGroup = Profession & { ask: string; items: Profession[] };

export const PROFESSION_GROUPS: ProfessionGroup[] = [
  {
    value: "student", label: "Student", role: "Student", does: "study and build things on the side", ask: "What are you studying?",
    items: [
      { value: "study-cs", label: "Computer science", role: "Computer science student", does: "study computer science" },
      { value: "study-it", label: "Information technology", role: "IT student", does: "study information technology" },
      { value: "study-ai", label: "AI and data science", role: "AI and data science student", does: "study AI and data science" },
      { value: "study-ece", label: "Electronics", role: "Electronics student", does: "study electronics" },
      { value: "study-ee", label: "Electrical", role: "Electrical engineering student", does: "study electrical engineering" },
      { value: "study-mech", label: "Mechanical", role: "Mechanical engineering student", does: "study mechanical engineering" },
      { value: "study-civil", label: "Civil", role: "Civil engineering student", does: "study civil engineering" },
      { value: "study-chem", label: "Chemical", role: "Chemical engineering student", does: "study chemical engineering" },
      { value: "study-business", label: "Business and management", role: "Business student", does: "study business and management" },
      { value: "study-commerce", label: "Commerce and finance", role: "Commerce student", does: "study commerce and finance" },
      { value: "study-design", label: "Design", role: "Design student", does: "study design" },
      { value: "study-media", label: "Media and communication", role: "Media student", does: "study media and communication" },
      { value: "study-arts", label: "Arts and humanities", role: "Arts student", does: "study arts and humanities" },
      { value: "study-science", label: "Science", role: "Science student", does: "study science" },
      { value: "study-medicine", label: "Medicine and health", role: "Medical student", does: "study medicine and health" },
      { value: "study-law", label: "Law", role: "Law student", does: "study law" },
      { value: "study-arch", label: "Architecture", role: "Architecture student", does: "study architecture" },
    ],
  },
  {
    value: "developer", label: "Developer", role: "Developer", does: "build software", ask: "What do you build?",
    items: [
      { value: "web", label: "Websites", role: "Web developer", does: "build fast, simple websites" },
      { value: "fullstack", label: "Full stack", role: "Full stack developer", does: "build web apps end to end" },
      { value: "frontend", label: "Frontend", role: "Frontend developer", does: "build clean, fast interfaces" },
      { value: "backend", label: "Backend", role: "Backend developer", does: "build APIs and the systems behind apps" },
      { value: "app", label: "Phone apps", role: "App developer", does: "build phone apps" },
      { value: "ai", label: "AI and machine learning", role: "AI and ML builder", does: "build things with AI and machine learning" },
      { value: "chatbot", label: "Chatbots and automation", role: "Automation builder", does: "set up chatbots and automations" },
      { value: "data", label: "Data science and analytics", role: "Data analyst", does: "turn data into clear answers" },
      { value: "devops", label: "Cloud and DevOps", role: "Cloud engineer", does: "deploy and run apps in the cloud" },
      { value: "security", label: "Cybersecurity", role: "Security engineer", does: "find and fix security holes" },
      { value: "game", label: "Games", role: "Game developer", does: "make games" },
      { value: "blockchain", label: "Blockchain and Web3", role: "Web3 developer", does: "build on blockchains" },
    ],
  },
  {
    value: "designer", label: "Designer or creator", role: "Designer", does: "design and make things people enjoy", ask: "What do you make?",
    items: [
      { value: "design", label: "UI/UX design", role: "UI/UX designer", does: "design apps and websites people enjoy using" },
      { value: "graphic", label: "Graphic design", role: "Graphic designer", does: "design logos, posters and brands" },
      { value: "video", label: "Video editing", role: "Video editor", does: "edit reels and videos" },
      { value: "motion", label: "Motion and 3D", role: "Motion designer", does: "make motion graphics and 3D" },
      { value: "photo", label: "Photography", role: "Photographer", does: "take photos for brands and events" },
    ],
  },
  {
    value: "marketer", label: "Marketer or writer", role: "Marketer", does: "help brands reach the right people", ask: "What kind?",
    items: [
      { value: "marketing", label: "Digital marketing", role: "Digital marketer", does: "help businesses get customers online" },
      { value: "seo", label: "SEO", role: "SEO specialist", does: "get businesses found on Google" },
      { value: "social", label: "Social media", role: "Social media manager", does: "run Instagram and other social pages" },
      { value: "content", label: "Content writing", role: "Content writer", does: "write website and blog copy" },
    ],
  },
  {
    value: "business", label: "Business or finance", role: "Business student", does: "work on real business problems", ask: "What kind?",
    items: [
      { value: "product", label: "Product management", role: "Product manager", does: "plan and ship products" },
      { value: "sales", label: "Sales and business development", role: "Business developer", does: "find and win customers" },
      { value: "finance", label: "Finance and accounting", role: "Finance student", does: "work with numbers and money" },
      { value: "consulting", label: "Consulting and strategy", role: "Strategy consultant", does: "solve business problems" },
      { value: "hr", label: "HR and recruiting", role: "HR and recruiting student", does: "find and look after great people" },
      { value: "operations", label: "Operations", role: "Operations lead", does: "keep things running smoothly" },
    ],
  },
  {
    value: "engineer", label: "Engineer", role: "Engineer", does: "build and fix real things", ask: "Which field?",
    items: [
      { value: "mechanical", label: "Mechanical", role: "Mechanical engineer", does: "design machines and parts" },
      { value: "electrical", label: "Electrical", role: "Electrical engineer", does: "work on power and electrical systems" },
      { value: "electronics", label: "Electronics and embedded", role: "Electronics engineer", does: "build electronics and embedded systems" },
      { value: "civil", label: "Civil", role: "Civil engineer", does: "design buildings and structures" },
      { value: "robotics", label: "Robotics", role: "Robotics engineer", does: "build robots" },
      { value: "chemical", label: "Chemical", role: "Chemical engineer", does: "work on chemical processes" },
    ],
  },
  {
    // Not saved itself: picking it opens the list and "Add your own".
    value: "other", label: "Something else", role: "", does: "", ask: "What do you do?",
    items: [
      { value: "law", label: "Law", role: "Law student", does: "work on legal questions" },
      { value: "healthcare", label: "Healthcare", role: "Healthcare student", does: "look after people's health" },
      { value: "teaching", label: "Teaching and tutoring", role: "Tutor", does: "teach and explain things clearly" },
      { value: "research", label: "Research", role: "Researcher", does: "do careful research" },
      { value: "architecture", label: "Architecture", role: "Architecture student", does: "design spaces and buildings" },
      { value: "biotech", label: "Biotech", role: "Biotech student", does: "work in biotech" },
    ],
  },
];
// The kinds (Backend, UI/UX…) and the "I'm a…" answers (Student, Developer…).
export const PROFESSIONS: Profession[] = PROFESSION_GROUPS.flatMap((g) => g.items);
const GROUP_ANSWERS: Profession[] = PROFESSION_GROUPS.filter((g) => g.value !== "other");
export const MAX_PROFESSIONS = 8;
export const isGroupAnswer = (value: string) => GROUP_ANSWERS.some((g) => g.value === value);

// A saved value to its profession. Words the student typed come back as is.
export function professionFor(value: string): Profession {
  return PROFESSIONS.find((p) => p.value === value) ?? GROUP_ANSWERS.find((g) => g.value === value) ?? { value, label: value, role: value, does: `work in ${value.toLowerCase()}` };
}
export const professionLabel = (value: string) => professionFor(value).label;

// ---------- Interests (the "What are you into?" step) ----------
// Short words, because they are matched against Unstop listings as they are.
export const INTEREST_OPTIONS = [
  "AI", "Fintech", "Startups", "E-commerce", "Healthcare", "Edtech", "Gaming", "Climate",
  "Social impact", "Data", "Open source", "Cybersecurity", "Media", "Travel", "Sports",
] as const;
export const MAX_INTERESTS = 8;

// The cities shown first on the city step.
export const POPULAR_CITIES = CITY_OPTIONS.slice(0, 12);

// ---------- One-line bio ideas (the "Describe yourself" step) ----------
// Plain sentences built from the earlier answers, no AI: the student picks
// one and edits it. Nothing in them is made up beyond what they told us.
export function bioIdeas(a: { professions: string[]; year: string; city: string; goals: string[]; interests: string[] }): string[] {
  // The most specific pick says the most ("Backend" over "Developer").
  const pick = a.professions.find((p) => !isGroupAnswer(p)) ?? a.professions[0];
  const first = pick ? professionFor(pick) : null;
  const city = a.city.split(",")[0].trim();
  const who = /year$/i.test(a.year) ? `${a.year} student` : ["Master's student", "PhD student", "Graduate", "Working professional"].includes(a.year) ? a.year : a.year === "Not a student" ? "" : a.year ? "Student" : "";
  const goalWords: Record<string, string> = { freelance: "freelance work", internship: "an internship", job: "a full-time job" };
  const wants = a.goals.map((g) => goalWords[g]).filter((w): w is string => Boolean(w));
  const topics = a.interests.slice(0, 2);
  const and = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(", ")} and ${l[l.length - 1]}` : (l[0] ?? ""));
  const ideas: string[] = [];
  if (first) {
    const start = who ? `${who}${city ? ` in ${city}` : ""}` : city ? `Based in ${city}` : "";
    ideas.push(`${start ? `${start}. ` : ""}I ${first.does}.`);
    if (wants.length) ideas.push(`${first.role}${city ? ` from ${city}` : ""}, looking for ${and(wants).replace(" and ", " or ")}.`);
    if (topics.length) ideas.push(`I ${first.does}, and I'm into ${and(topics)}.`);
    else if (!wants.length) ideas.push(`${first.role} who learns fast and finishes what I start.`);
  } else if (who || city || topics.length) {
    const start = who ? `${who}${city ? ` in ${city}` : ""}` : `Based in ${city}`;
    if (who || city) ideas.push(`${start}. I learn fast and finish what I start.`);
    if (topics.length) ideas.push(`Curious about ${and(topics)}, and always building something.`);
  }
  return [...new Set(ideas)].map((s) => s.slice(0, 160)).slice(0, 3);
}
