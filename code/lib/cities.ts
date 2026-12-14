// Cities a student can search in (Clients > Find businesses). The agent only
// takes a city from this list, so a typo like "Nagpr" can't waste a search.
// India first (big cities, then the rest A to Z), then the world by region.
export const BIG_CITIES = ["Mumbai", "Delhi", "Bengaluru", "Hyderabad", "Chennai", "Kolkata", "Pune", "Ahmedabad", "Nagpur", "Jaipur", "Lucknow", "Surat", "Gurugram", "Noida"];

export const MORE_CITIES = [
  "Agra", "Ajmer", "Akola", "Aligarh", "Allahabad (Prayagraj)", "Amravati", "Amritsar", "Anand", "Aurangabad (Chhatrapati Sambhajinagar)", "Bareilly", "Belagavi",
  "Bhavnagar", "Bhilai", "Bhopal", "Bhubaneswar", "Bikaner", "Bilaspur", "Chandigarh", "Chandrapur", "Coimbatore", "Cuttack", "Dehradun", "Dhanbad",
  "Durgapur", "Erode", "Faridabad", "Gandhinagar", "Ghaziabad", "Goa (Panaji)", "Gorakhpur", "Guntur", "Guwahati", "Gwalior", "Hubballi-Dharwad",
  "Imphal", "Indore", "Jabalpur", "Jalandhar", "Jalgaon", "Jammu", "Jamnagar", "Jamshedpur", "Jodhpur", "Kanpur", "Kochi", "Kolhapur", "Kota",
  "Kozhikode", "Ludhiana", "Madurai", "Mangaluru", "Meerut", "Mohali", "Moradabad", "Mysuru", "Nanded", "Nashik", "Navi Mumbai", "Nellore",
  "Panipat", "Patiala", "Patna", "Puducherry", "Raipur", "Rajkot", "Ranchi", "Rourkela", "Salem", "Sangli", "Shillong", "Shimla", "Siliguri",
  "Solapur", "Srinagar", "Thane", "Thiruvananthapuram", "Thrissur", "Tiruchirappalli", "Tirupati", "Udaipur", "Ujjain", "Vadodara", "Varanasi",
  "Vasai-Virar", "Vellore", "Vijayawada", "Visakhapatnam", "Warangal",
];

// Cities around the world (6 Dec: "it should cover all global cities"),
// by region, each with its country so the search finds the right one
// (Birmingham, UK and not Birmingham, USA). Searching a region's name in
// the picker ("Europe") lists all of its cities.
export const WORLD_CITIES: { label: string; items: string[] }[] = [
  {
    label: "Asia",
    items: [
      "Tokyo, Japan", "Osaka, Japan", "Seoul, South Korea", "Busan, South Korea", "Beijing, China", "Shanghai, China", "Shenzhen, China", "Guangzhou, China",
      "Hong Kong", "Taipei, Taiwan", "Singapore", "Kuala Lumpur, Malaysia", "Penang, Malaysia", "Bangkok, Thailand", "Chiang Mai, Thailand", "Jakarta, Indonesia",
      "Surabaya, Indonesia", "Bali (Denpasar), Indonesia", "Manila, Philippines", "Cebu City, Philippines", "Ho Chi Minh City, Vietnam", "Hanoi, Vietnam",
      "Da Nang, Vietnam", "Phnom Penh, Cambodia", "Yangon, Myanmar", "Dhaka, Bangladesh", "Chittagong, Bangladesh", "Karachi, Pakistan", "Lahore, Pakistan",
      "Islamabad, Pakistan", "Kathmandu, Nepal", "Colombo, Sri Lanka", "Malé, Maldives", "Thimphu, Bhutan", "Almaty, Kazakhstan", "Tashkent, Uzbekistan",
    ],
  },
  {
    label: "Middle East",
    items: [
      "Dubai, UAE", "Abu Dhabi, UAE", "Sharjah, UAE", "Doha, Qatar", "Riyadh, Saudi Arabia", "Jeddah, Saudi Arabia", "Dammam, Saudi Arabia", "Kuwait City, Kuwait",
      "Manama, Bahrain", "Muscat, Oman", "Amman, Jordan", "Beirut, Lebanon", "Tel Aviv, Israel", "Istanbul, Türkiye", "Ankara, Türkiye", "Izmir, Türkiye",
    ],
  },
  {
    label: "Europe",
    items: [
      "London, UK", "Manchester, UK", "Birmingham, UK", "Leeds, UK", "Liverpool, UK", "Bristol, UK", "Leicester, UK", "Edinburgh, UK", "Glasgow, UK", "Belfast, UK",
      "Dublin, Ireland", "Paris, France", "Lyon, France", "Marseille, France", "Berlin, Germany", "Munich, Germany", "Hamburg, Germany", "Frankfurt, Germany",
      "Cologne, Germany", "Amsterdam, Netherlands", "Rotterdam, Netherlands", "Brussels, Belgium", "Zurich, Switzerland", "Geneva, Switzerland", "Vienna, Austria",
      "Madrid, Spain", "Barcelona, Spain", "Valencia, Spain", "Lisbon, Portugal", "Porto, Portugal", "Rome, Italy", "Milan, Italy", "Naples, Italy", "Turin, Italy",
      "Athens, Greece", "Stockholm, Sweden", "Oslo, Norway", "Copenhagen, Denmark", "Helsinki, Finland", "Warsaw, Poland", "Kraków, Poland", "Prague, Czechia",
      "Budapest, Hungary", "Bucharest, Romania", "Sofia, Bulgaria", "Belgrade, Serbia", "Zagreb, Croatia", "Kyiv, Ukraine", "Vilnius, Lithuania", "Riga, Latvia",
      "Tallinn, Estonia",
    ],
  },
  {
    label: "North America",
    items: [
      "New York, USA", "Los Angeles, USA", "Chicago, USA", "Houston, USA", "Dallas, USA", "Austin, USA", "San Antonio, USA", "Phoenix, USA", "Philadelphia, USA",
      "San Diego, USA", "San Jose, USA", "San Francisco, USA", "Seattle, USA", "Portland, USA", "Denver, USA", "Boston, USA", "Atlanta, USA", "Miami, USA",
      "Orlando, USA", "Washington, D.C., USA", "Las Vegas, USA", "Detroit, USA", "Minneapolis, USA", "Nashville, USA", "Charlotte, USA", "Raleigh, USA",
      "Salt Lake City, USA", "Toronto, Canada", "Vancouver, Canada", "Montreal, Canada", "Calgary, Canada", "Ottawa, Canada", "Edmonton, Canada",
      "Mexico City, Mexico", "Guadalajara, Mexico", "Monterrey, Mexico", "Cancún, Mexico",
    ],
  },
  {
    label: "South and Central America",
    items: [
      "São Paulo, Brazil", "Rio de Janeiro, Brazil", "Brasília, Brazil", "Belo Horizonte, Brazil", "Buenos Aires, Argentina", "Córdoba, Argentina", "Santiago, Chile",
      "Lima, Peru", "Bogotá, Colombia", "Medellín, Colombia", "Quito, Ecuador", "Montevideo, Uruguay", "Asunción, Paraguay", "La Paz, Bolivia", "Caracas, Venezuela",
      "Panama City, Panama", "San José, Costa Rica", "Guatemala City, Guatemala", "Santo Domingo, Dominican Republic", "San Juan, Puerto Rico", "Kingston, Jamaica",
    ],
  },
  {
    label: "Africa",
    items: [
      "Lagos, Nigeria", "Abuja, Nigeria", "Nairobi, Kenya", "Mombasa, Kenya", "Johannesburg, South Africa", "Cape Town, South Africa", "Durban, South Africa",
      "Pretoria, South Africa", "Cairo, Egypt", "Alexandria, Egypt", "Casablanca, Morocco", "Marrakesh, Morocco", "Accra, Ghana", "Addis Ababa, Ethiopia",
      "Kampala, Uganda", "Dar es Salaam, Tanzania", "Kigali, Rwanda", "Dakar, Senegal", "Abidjan, Côte d'Ivoire", "Tunis, Tunisia", "Algiers, Algeria",
      "Lusaka, Zambia", "Harare, Zimbabwe", "Kinshasa, DR Congo", "Luanda, Angola", "Port Louis, Mauritius",
    ],
  },
  {
    label: "Australia and the Pacific",
    items: [
      "Sydney, Australia", "Melbourne, Australia", "Brisbane, Australia", "Perth, Australia", "Adelaide, Australia", "Canberra, Australia", "Gold Coast, Australia",
      "Auckland, New Zealand", "Wellington, New Zealand", "Christchurch, New Zealand", "Suva, Fiji",
    ],
  },
];

export const ALL_CITIES = [...BIG_CITIES, ...MORE_CITIES, ...WORLD_CITIES.flatMap((g) => g.items)];

// A list to search your own city in: `first` (e.g. the popular ones), then
// every other city here, without repeats.
export function cityChoices(first: string[]): string[] {
  return [...first, ...ALL_CITIES.filter((c) => !first.some((f) => c === f || c.startsWith(`${f} (`)))];
}

export function isKnownCity(name: string): boolean {
  const n = name.trim().toLowerCase();
  return ALL_CITIES.some((c) => c.toLowerCase() === n);
}

// What the agent searches with: "Allahabad (Prayagraj)" → "Prayagraj",
// "Bali (Denpasar), Indonesia" → "Denpasar, Indonesia".
export function searchCity(name: string): string {
  return name.replace(/[^,(]*\(([^)]+)\)/, "$1").trim();
}
