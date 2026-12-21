import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.resolve("data");
const OUT_FILE = path.join(OUT_DIR, "words.json");

const CURATED_MODISMOS = [
  { word: "che",           meaning: "hey buddy",         suit: "slang", tier: 1, region: "AR",    pool: "starter", note: "Argentina greeting" },
  { word: "chido",         meaning: "cool",              suit: "slang", tier: 1, region: "MX",    pool: "starter", note: "Mexico — awesome" },
  { word: "chamba",        meaning: "job / hustle",      suit: "slang", tier: 2, region: "MX",    pool: "starter", note: "Mexico — work" },
  { word: "chévere",       meaning: "great / awesome",   suit: "slang", tier: 2, region: "CO",    pool: "starter", note: "Colombia & Caribbean" },
  { word: "parcero",       meaning: "close friend",      suit: "slang", tier: 3, region: "CO",    pool: "starter", note: "Colombia — buddy" },
  { word: "buena onda",    meaning: "good vibes",        suit: "slang", tier: 3, region: "LATAM", pool: "starter", note: "Pan-Latin America" },
  { word: "laburo",        meaning: "work / grind",      suit: "slang", tier: 4, region: "AR",    pool: "starter", note: "Argentina — job" },
  { word: "de volada",     meaning: "super fast",        suit: "slang", tier: 4, region: "MX",    pool: "starter", note: "Mexico — right away" },
  { word: "al tiro",       meaning: "right away",        suit: "slang", tier: 5, region: "CL",    pool: "starter", note: "Chile — instantly" },
  { word: "echarle ganas", meaning: "give it your all",  suit: "slang", tier: 5, region: "MX",    pool: "starter", note: "Mexico — push hard" },
  { word: "crack",         meaning: "a total pro",       suit: "slang", tier: 1, region: "AR",    pool: "shop",    note: "Argentina / Pan-LatAm" },
  { word: "bacán",         meaning: "awesome",           suit: "slang", tier: 2, region: "CL",    pool: "shop",    note: "Chile — super cool" },
  { word: "compa",         meaning: "trusted buddy",     suit: "slang", tier: 2, region: "MX",    pool: "shop",    note: "Mexico — compadre" },
  { word: "pilas",         meaning: "stay sharp",        suit: "slang", tier: 3, region: "LATAM", pool: "shop",    note: "Watch out / stay alert" },
  { word: "cachai",        meaning: "you know?",         suit: "slang", tier: 4, region: "CL",    pool: "shop",    note: "Chile — you get me?" },
  { word: "bacano",        meaning: "super cool",        suit: "slang", tier: 3, region: "CO",    pool: "shop",    note: "Colombia — great" },
];

function guessSuit(word) {
  const w = word.toLowerCase();
  if (/(ar|er|ir)$/.test(w) && w.length >= 4) return "verb";
  if (/(oso|osa|ico|ica|ble|nte|ivo|iva|ado|ada|ido|ida)$/.test(w) && w.length >= 5) return "adj";
  return "noun";
}

function tierFromRank(rank, total) {
  const ratio = rank / total;
  if (ratio < 0.15) return 1;
  if (ratio < 0.35) return 2;
  if (ratio < 0.60) return 3;
  if (ratio < 0.82) return 4;
  return 5;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const FREQ_URL = "https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/es/es_50k.txt";
  console.log("Fetching Spanish frequency list...");
  const res = await fetch(FREQ_URL);
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching frequency list`);
  const text = await res.text();

  const lines = text.split("\n");
  const seen = new Set(CURATED_MODISMOS.map((m) => m.word.toLowerCase()));
  const words = [...CURATED_MODISMOS];
  const TARGET_COUNT = 5200;
  let kept = 0;

  for (let i = 0; i < lines.length && kept < TARGET_COUNT; i++) {
    const raw = lines[i].trim().split(/\s+/)[0];
    if (!raw) continue;
    const w = raw.toLowerCase();
    if (!/^[a-záéíóúüñ]{3,16}$/.test(w) || seen.has(w)) continue;
    seen.add(w);
    const suit = guessSuit(w);
    const tier = tierFromRank(kept, TARGET_COUNT);
    words.push({
      word: w,
      meaning: "",
      suit,
      tier,
      pool: tier <= 2 ? "starter" : "shop",
      note: suit === "verb" ? "Verb" : suit === "adj" ? "Adjective" : "Noun",
    });
    kept++;
  }

  fs.writeFileSync(OUT_FILE, JSON.stringify({ version: 3, count: words.length, words }, null, 2));
  console.log(`Done! Wrote ${words.length} entries to ${OUT_FILE}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
