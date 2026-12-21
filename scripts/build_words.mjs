// scripts/build_words.mjs
// Run from project root: node scripts/build_words.mjs
// Builds a clean data/words.json using Universal Dependencies (UD_Spanish-AnCora).
// Filters out proper nouns, capitalized words, past participles (VerbForm=Part), and rare typos.

import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.resolve("data");
const OUT_FILE = path.join(OUT_DIR, "words.json");

const UD_URLS = [
  "https://raw.githubusercontent.com/UniversalDependencies/UD_Spanish-AnCora/master/es_ancora-ud-train.conllu",
  "https://raw.githubusercontent.com/UniversalDependencies/UD_Spanish-AnCora/master/es_ancora-ud-dev.conllu",
  "https://raw.githubusercontent.com/UniversalDependencies/UD_Spanish-AnCora/master/es_ancora-ud-test.conllu",
];

const CURATED_MODISMOS = [
  { word: "che",           meaning: "hey buddy",        suit: "slang", pos: "expr", tier: 1, region: "AR",    pool: "starter", note: "Argentina greeting" },
  { word: "chido",         meaning: "cool",             suit: "slang", pos: "adj",  tier: 1, region: "MX",    pool: "starter", note: "Mexico — awesome", fem: "chida" },
  { word: "chamba",        meaning: "job / hustle",     suit: "slang", pos: "noun", tier: 2, region: "MX",    pool: "starter", note: "Mexico — work", gender: "f", number: "s" },
  { word: "chévere",       meaning: "great / awesome",  suit: "slang", pos: "adj",  tier: 2, region: "CO",    pool: "starter", note: "Colombia & Caribbean", fem: "chévere" },
  { word: "parcero",       meaning: "close friend",     suit: "slang", pos: "noun", tier: 3, region: "CO",    pool: "starter", note: "Colombia — buddy", gender: "m", number: "s" },
  { word: "buena onda",    meaning: "good vibes",       suit: "slang", pos: "adj",  tier: 3, region: "LATAM", pool: "starter", note: "Pan-Latin America", fem: "buena onda" },
  { word: "laburo",        meaning: "work / grind",     suit: "slang", pos: "noun", tier: 4, region: "AR",    pool: "starter", note: "Argentina — job", gender: "m", number: "s" },
  { word: "de volada",     meaning: "super fast",       suit: "slang", pos: "adv",  tier: 4, region: "MX",    pool: "starter", note: "Mexico — right away" },
  { word: "al tiro",       meaning: "right away",       suit: "slang", pos: "adv",  tier: 5, region: "CL",    pool: "starter", note: "Chile — instantly" },
  { word: "echarle ganas", meaning: "give it your all", suit: "slang", pos: "expr", tier: 5, region: "MX",    pool: "starter", note: "Mexico — push hard" },
  { word: "crack",         meaning: "a total pro",      suit: "slang", pos: "noun", tier: 1, region: "AR",    pool: "shop",    note: "Argentina / Pan-LatAm", gender: "m", number: "s" },
  { word: "bacán",         meaning: "awesome",          suit: "slang", pos: "adj",  tier: 2, region: "CL",    pool: "shop",    note: "Chile — super cool", fem: "bacán" },
  { word: "compa",         meaning: "trusted buddy",    suit: "slang", pos: "noun", tier: 2, region: "MX",    pool: "shop",    note: "Mexico — compadre", gender: "m", number: "s" },
  { word: "pilas",         meaning: "stay sharp",       suit: "slang", pos: "expr", tier: 3, region: "LATAM", pool: "shop",    note: "Watch out / stay alert" },
  { word: "cachai",        meaning: "you know?",        suit: "slang", pos: "expr", tier: 4, region: "CL",    pool: "shop",    note: "Chile — you get me?" },
  { word: "bacano",        meaning: "super cool",       suit: "slang", pos: "adj",  tier: 3, region: "CO",    pool: "shop",    note: "Colombia — great", fem: "bacana" },
];

// Manual overrides & blocklist for playtesting polish
const POS_OVERRIDES = {
  entrada: "noun",
  ensalada: "noun",
  comida: "noun",
  bebida: "noun",
  estado: "noun",
  mercado: "noun",
  llamada: "noun",
  llegada: "noun",
  salida: "noun",
  partido: "noun",
  pasado: "noun",
};

const BLOCKLIST = new Set([
  "etc", "etcétera", "mismo", "propio", "tal", "cual", "demás", "otro", "poco",
  "mucho", "todo", "tanto", "cierto", "varios", "diverso", "siguiente", "anterior",
  "primer", "primero", "segundo", "tercero", "cuarto", "quinto", "sexto", "último",
  "mayor", "menor", "mejor", "peor", "gran", "buen", "mal", "san", "santo",
]);

const POS_MAP = { NOUN: "noun", VERB: "verb", ADJ: "adj" };
const CLEAN_WORD_RE = /^[a-záéíóúüñ]{3,15}$/;

function tierFromRank(rank, total) {
  const ratio = rank / total;
  if (ratio < 0.15) return 1;
  if (ratio < 0.35) return 2;
  if (ratio < 0.60) return 3;
  if (ratio < 0.82) return 4;
  return 5;
}

function parseFeats(featsStr) {
  const out = {};
  if (!featsStr || featsStr === "_") return out;
  for (const pair of featsStr.split("|")) {
    const [k, v] = pair.split("=");
    if (k && v) out[k] = v;
  }
  return out;
}

function pickTopKey(obj) {
  let bestKey = null;
  let bestVal = -1;
  for (const [k, v] of Object.entries(obj)) {
    if (v > bestVal) {
      bestVal = v;
      bestKey = k;
    }
  }
  return bestKey;
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  const stats = new Map();

  for (const url of UD_URLS) {
    const name = url.split("/").pop();
    console.log(`Fetching ${name}...`);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${url}`);
    const text = await res.text();

    for (const line of text.split("\n")) {
      if (!line || line[0] === "#") continue;
      const cols = line.split("\t");
      if (cols.length < 6) continue;

      const id = cols[0];
      if (id.includes("-") || id.includes(".")) continue;

      const rawForm = cols[1].trim();
      const rawLemma = cols[2].trim();
      const upos = cols[3];
      const suit = POS_MAP[upos];
      if (!suit) continue;

      // Skip capitalized lemmas (proper nouns, acronyms, English names)
      if (rawLemma !== rawLemma.toLowerCase()) continue;
      // Skip mid-sentence capitalized forms (likely proper nouns mistagged as NOUN)
      if (id !== "1" && rawForm !== rawForm.toLowerCase()) continue;

      const lemma = rawLemma.toLowerCase();
      if (!CLEAN_WORD_RE.test(lemma) || BLOCKLIST.has(lemma)) continue;

      const feats = parseFeats(cols[5]);

      // Skip past participles tagged as ADJ (like "salido", "dicho", "visto")
      if (suit === "adj" && feats.VerbForm === "Part") continue;
      // Skip ordinal numbers tagged as ADJ
      if (suit === "adj" && feats.NumType === "Ord") continue;
      // Only accept true infinitives for verbs (never conjugated forms like "quedó")
      if (suit === "verb" && !/(ar|er|ir)$/.test(lemma)) continue;
      // Reject conjugated verb endings that somehow got tagged as NOUN (e.g., -ó, -ió, -ábamos)
      if (suit === "noun" && /(ió|aban|íamos|emos)$/.test(lemma)) continue;

      let entry = stats.get(lemma);
      if (!entry) {
        entry = {
          total: 0,
          posCounts: { noun: 0, verb: 0, adj: 0 },
          genderCounts: { m: 0, f: 0 },
        };
        stats.set(lemma, entry);
      }

      entry.total++;
      entry.posCounts[suit]++;
      if (feats.Gender === "Masc") entry.genderCounts.m++;
      if (feats.Gender === "Fem") entry.genderCounts.f++;
    }
  }

  console.log(`Collected ${stats.size} clean Spanish lemmas. Filtering & ranking...`);

  const curatedSet = new Set(CURATED_MODISMOS.map((m) => m.word.toLowerCase()));

  // Require at least 2 occurrences so rare corpus typos/foreign words never sneak in
  const ranked = [...stats.entries()]
    .filter(([lemma, s]) => !curatedSet.has(lemma) && s.total >= 2)
    .sort((a, b) => b[1].total - a[1].total);

  const TARGET_COUNT = 4500;
  const selected = ranked.slice(0, TARGET_COUNT);

  const words = [...CURATED_MODISMOS];
  const counts = { noun: 0, verb: 0, adj: 0 };

  for (let i = 0; i < selected.length; i++) {
    const [lemma, s] = selected[i];
    const suit = POS_OVERRIDES[lemma] || pickTopKey(s.posCounts);
    const tier = tierFromRank(i, selected.length);
    counts[suit]++;

    const item = {
      word: lemma,
      meaning: "",
      suit,
      tier,
      pool: tier <= 2 ? "starter" : "shop",
      note: suit === "verb" ? "Verb" : suit === "adj" ? "Adjective" : "Noun",
    };

    if (suit === "noun") {
      if (s.genderCounts.m > 0 || s.genderCounts.f > 0) {
        item.gender = s.genderCounts.f > s.genderCounts.m ? "f" : "m";
      }
      item.number = "s";
    }

    words.push(item);
  }

  fs.writeFileSync(
    OUT_FILE,
    JSON.stringify({ version: 5, source: "UD_Spanish-AnCora-clean", count: words.length, words }, null, 2)
  );

  console.log(`Done! Wrote ${words.length} entries to ${OUT_FILE}`);
  console.log(`Breakdown -> Nouns: ${counts.noun}, Verbs: ${counts.verb}, Adjs: ${counts.adj}, Modismos: ${CURATED_MODISMOS.length}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
