// Canonical names form permanent competition IDs. Add alternate spellings after |.
const entries = [
  ...[
    "Bombay|IITB|IIT Mumbai",
    "Delhi|IITD",
    "Madras|IITM|IIT Chennai",
    "Kanpur|IITK",
    "Kharagpur|IIT KGP",
    "Guwahati|IITG",
    "Roorkee|IITR",
    "Hyderabad|IITH",
    "Indore|IITI",
    "Bhubaneswar|IIT BBS",
    "Patna|IITP",
    "Gandhinagar|IITGN",
    "Jodhpur|IITJ",
    "Ropar|IIT RPR",
    "Mandi",
    "Varanasi|IIT BHU|IIT BHU Varanasi",
    "Dhanbad|IIT ISM|ISM Dhanbad",
    "Tirupati",
    "Palakkad",
    "Bhilai",
    "Goa",
    "Jammu",
    "Dharwad",
  ].map((s) => "IIT " + s),
  ...[
    "Jamshedpur|NIT JSR",
    "Tiruchirappalli|NIT Trichy|NITT",
    "Karnataka|NIT Surathkal|NITK|NIT Karnataka Surathkal",
    "Warangal|NITW",
    "Calicut|NITC|NIT Kozhikode",
    "Rourkela|NIT RKL|NITR",
    "Durgapur|NIT DGP",
    "Silchar|NITS",
    "Patna|NITP",
    "Raipur|NIT RR",
    "Kurukshetra|NIT KKR",
    "Hamirpur|NITH",
    "Jalandhar|NIT J|NITJ",
    "Srinagar",
    "Agartala|NITA",
    "Delhi|NITD",
    "Goa",
    "Puducherry|NIT Pondicherry",
    "Sikkim",
    "Manipur",
    "Meghalaya",
    "Mizoram",
    "Nagaland",
    "Arunachal Pradesh",
    "Uttarakhand",
    "Andhra Pradesh|NIT AP",
    "Jaipur|MNIT Jaipur|MNIT",
    "Allahabad|MNNIT|MNNIT Allahabad|NIT Prayagraj",
    "Surat|SVNIT Surat|SVNIT",
    "Nagpur|VNIT Nagpur|VNIT",
    "Bhopal|MANIT Bhopal|MANIT",
  ].map((s) => "NIT " + s),
  ...[
    "Hyderabad|IIITH",
    "Bangalore|IIITB|IIIT Bengaluru",
    "Delhi|IIITD",
    "Allahabad|IIITA|IIIT Prayagraj",
    "Gwalior|ABV IIITM Gwalior",
    "Jabalpur|IIITDM Jabalpur",
    "Kancheepuram|IIITDM Kancheepuram|IIIT Chennai",
    "Kurnool|IIITDM Kurnool",
    "Guwahati",
    "Kota",
    "Sri City|IIITS",
    "Vadodara",
    "Una",
    "Sonepat|IIIT Sonipat",
    "Kalyani",
    "Lucknow|IIITL",
    "Dharwad",
    "Kottayam",
    "Manipur",
    "Nagpur",
    "Pune",
    "Ranchi",
    "Surat",
    "Bhopal",
    "Bhagalpur",
    "Agartala",
    "Raichur",
    "Tiruchirappalli|IIIT Trichy",
    "Bhubaneswar",
    "Naya Raipur|IIIT NR",
  ].map((s) => "IIIT " + s),
  "BITS Pilani|BITS Pilani Pilani Campus|Birla Institute of Technology and Science Pilani",
  "BITS Goa|BITS Pilani Goa|BITS K K Birla Goa Campus",
  "BITS Hyderabad|BITS Pilani Hyderabad|BITS Hyd",
  "BIT Mesra|BIT Ranchi",
  "DTU|Delhi Technological University|Delhi College of Engineering|DCE",
  "NSUT|NSIT|Netaji Subhas University of Technology",
  "VIT Vellore|Vellore Institute of Technology",
  "VIT Chennai",
  "VIT Bhopal",
  "VIT AP|VIT Amaravati",
  "IISc Bengaluru|IISc Bangalore|Indian Institute of Science",
  "IIEST Shibpur",
  "Jadavpur University|JU Kolkata",
  "Anna University|CEG Chennai",
  "COEP Pune|COEP Technological University",
  "VJTI Mumbai",
  "ICT Mumbai",
  "PEC Chandigarh",
  "HBTU Kanpur",
  "AKGEC Ghaziabad",
  "MMMUT Gorakhpur",
  "BHU|Banaras Hindu University",
  "Delhi University|DU|University of Delhi",
  "SRCC|Shri Ram College of Commerce",
  "Hindu College Delhi",
  "St Stephen’s College Delhi",
  "Miranda House",
  "Hansraj College",
  "Lady Shri Ram College|LSR",
  "JNU|Jawaharlal Nehru University",
  "Jamia Millia Islamia|JMI",
  "Aligarh Muslim University|AMU",
  "University of Hyderabad|UoH",
  "University of Mumbai|Mumbai University",
  "University of Calcutta",
  "Pune University|SPPU",
  "Panjab University Chandigarh",
  "GGSIPU|IP University",
  "Osmania University",
  "University of Madras",
  "CET Trivandrum",
  "CUSAT Kochi",
  "JNTU Hyderabad|JNTUH",
  "IGDTUW Delhi",
  "AIIMS Delhi",
  "AIIMS Patna",
  "KGMU Lucknow",
  "IIM Ahmedabad",
  "IIM Bangalore",
  "IIM Calcutta",
  "IIM Lucknow",
  "IIM Kozhikode",
  "IIM Indore",
  "Thapar Institute|TIET Patiala|Thapar University",
  "MIT Manipal|Manipal Institute of Technology",
  "Manipal University Jaipur|MUJ",
  "SRM Kattankulathur|SRMIST|SRM Chennai",
  "Amity University Noida",
  "Chandigarh University|CU Mohali",
  "LPU|Lovely Professional University",
  "KIIT Bhubaneswar|KIIT University",
  "SOA Bhubaneswar",
  "Shiv Nadar University",
  "Ashoka University",
  "Sharda University",
  "Bennett University",
  "Galgotias University",
  "JIIT Noida|Jaypee Noida",
  "DAIICT Gandhinagar",
  "Nirma University",
  "PES University",
  "RVCE Bangalore|RV College of Engineering",
  "BMSCE Bangalore",
  "MSRIT Bangalore|Ramaiah Institute of Technology",
  "Christ University Bengaluru",
  "Symbiosis Pune",
  "NMIMS Mumbai",
  "KJ Somaiya Mumbai",
  "SPIT Mumbai",
  "MIT WPU Pune",
  "PSG Tech Coimbatore",
  "Amrita Coimbatore",
  "SASTRA University",
  "SSN Chennai",
  "Graphic Era Dehradun",
  "UPES Dehradun",
  "XLRI Jamshedpur",
  "XIM University",
  "St Xavier’s College Mumbai",
  "Fergusson College Pune",
];
export function normalize(value) {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/indian institute of technology/g, "iit")
    .replace(/national institute of technology/g, "nit")
    .replace(
      /(?:indian|international) institute of information technology/g,
      "iiit",
    )
    .replace(/[^a-z0-9]/g, "");
}
export const colleges = entries.map((entry) => {
  const [name, ...aliases] = entry.split("|");
  return { id: normalize(name), name, keys: [name, ...aliases].map(normalize) };
});
const byKey = new Map();
for (const college of colleges) {
  for (const key of college.keys) {
    if (byKey.has(key) && byKey.get(key) !== college)
      throw Error("Conflicting college alias: " + key);
    byKey.set(key, college);
  }
}
export function resolveCollege(value) {
  return typeof value === "string" ? byKey.get(normalize(value)) : undefined;
}
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (const ch of a) {
    const next = [row[0] + 1];
    for (let i = 0; i < b.length; i++)
      next.push(
        Math.min(next[i] + 1, row[i + 1] + 1, row[i] + Number(ch !== b[i])),
      );
    row = next;
  }
  return row[b.length];
}
export function searchColleges(input) {
  const query = normalize(input);
  if (!query) return colleges;
  function score(key) {
    if (key === query) return 0;
    if (key.startsWith(query)) return 1;
    if (key.includes(query)) return 2;
    if (query.length < 4 || query.length > key.length + 2) return Infinity;
    const diff = distance(query, key.slice(0, query.length));
    return diff <= (query.length < 7 ? 1 : 2) ? 3 + diff : Infinity;
  }
  return colleges
    .map((c) => ({ c, score: Math.min(...c.keys.map(score)) }))
    .filter((item) => isFinite(item.score))
    .sort((a, b) => a.score - b.score)
    .map((item) => item.c);
}
