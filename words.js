// Spanish vocabulary, regional modismos & Sentence Blueprints for PALABRATRO v5
// Ranks = Difficulty Tiers (1 = Easy -> 5 = Advanced)

const SUIT_META = {
  noun:  { id: "noun",  label: "NOUN",    short: "NOUN",  icon: "●", order: 0 },
  verb:  { id: "verb",  label: "VERB",    short: "VERB",  icon: "▲", order: 1 },
  adj:   { id: "adj",   label: "ADJ",     short: "ADJ",   icon: "◆", order: 2 },
  slang: { id: "slang", label: "MODISMO", short: "SLANG", icon: "★", order: 3 },
};

const TIER_CHIPS = { 1: 8, 2: 16, 3: 26, 4: 38, 5: 52 };

// === SENTENCE BLUEPRINTS ("MAD LIBS" TEMPLATES) ===
// Slot types: "noun", "verb", "adj", "slang" (modismo), "any" (wild)
// Auto-grammar handles articles (def/indef), verb conjugations, and adj gender/plurality!
const SENTENCE_TEMPLATES = [
  // --- 3-SLOT BLUEPRINTS (Fast & Punchy) ---
  {
    id: "quiero_v_n_a",
    name: "MISSION BRIEF",
    parts: [
      { es: "Hoy quiero", en: "Today I want" },
      { slot: 0, type: "verb", conj: "inf", label: "VERB" },
      { slot: 1, type: "noun", art: "indef", label: "NOUN" },
      { slot: 2, type: "adj", ref: 1, label: "ADJ" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "el_n_es_a_v",
    name: "STREET REPORT",
    parts: [
      { slot: 0, type: "noun", art: "def", label: "NOUN" },
      { slot: 1, type: "adj", ref: 0, label: "ADJ" },
      { es: "siempre", en: "always" },
      { slot: 2, type: "verb", conj: "el", ref: 0, label: "VERB" },
      { es: "en la noche.", en: "at night." },
    ],
  },
  {
    id: "yo_v_con_n_a",
    name: "NIGHT RUN",
    parts: [
      { es: "Yo", en: "I" },
      { slot: 0, type: "verb", conj: "yo", label: "VERB" },
      { es: "con", en: "with" },
      { slot: 1, type: "noun", art: "indef", label: "NOUN" },
      { es: "muy", en: "very" },
      { slot: 2, type: "adj", ref: 1, label: "ADJ" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "nunca_v_n_a",
    name: "NO TRACE",
    parts: [
      { es: "Nunca debemos", en: "We should never" },
      { slot: 0, type: "verb", conj: "inf", label: "VERB" },
      { slot: 1, type: "noun", art: "def", label: "NOUN" },
      { slot: 2, type: "adj", ref: 1, label: "ADJ" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "ella_v_n_a",
    name: "GHOST PROTOCOL",
    parts: [
      { es: "Ella", en: "She" },
      { slot: 0, type: "verb", conj: "el", label: "VERB" },
      { es: "sin", en: "without" },
      { slot: 1, type: "noun", art: "indef", label: "NOUN" },
      { slot: 2, type: "adj", ref: 1, label: "ADJ" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "mi_n_v_n",
    name: "DOUBLE NOUN",
    parts: [
      { es: "En", en: "In" },
      { slot: 0, type: "noun", art: "def", label: "NOUN" },
      { es: "nosotros", en: "we" },
      { slot: 1, type: "verb", conj: "nos", label: "VERB" },
      { slot: 2, type: "noun", art: "indef", label: "NOUN" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "n_y_n_son_a",
    name: "DUO SCAN",
    parts: [
      { slot: 0, type: "noun", art: "def", label: "NOUN" },
      { es: "y", en: "and" },
      { slot: 1, type: "noun", art: "def", label: "NOUN" },
      { es: "son demasiado", en: "are too" },
      { slot: 2, type: "adj", num: "p", label: "ADJ" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "tu_v_y_v_n",
    name: "DOUBLE ACTION",
    parts: [
      { es: "Tú", en: "You" },
      { slot: 0, type: "verb", conj: "tu", label: "VERB" },
      { es: "y luego", en: "and then" },
      { slot: 1, type: "verb", conj: "tu", label: "VERB" },
      { slot: 2, type: "noun", art: "def", label: "NOUN" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "que_a_y_a_n",
    name: "NEON CRITIQUE",
    parts: [
      { es: "¡Qué", en: "What a" },
      { slot: 0, type: "noun", art: null, label: "NOUN" },
      { es: "tan", en: "so" },
      { slot: 1, type: "adj", ref: 0, label: "ADJ" },
      { es: "y", en: "and" },
      { slot: 2, type: "adj", ref: 0, label: "ADJ" },
      { es: "!", en: "!", punct: true },
    ],
  },
  {
    id: "slang_v_n",
    name: "STREET CALL",
    parts: [
      { es: "Oye,", en: "Hey," },
      { slot: 0, type: "slang", label: "★ MODISMO" },
      { es: ", vamos a", en: ", let's", punctLeft: true },
      { slot: 1, type: "verb", conj: "inf", label: "VERB" },
      { slot: 2, type: "noun", art: "def", label: "NOUN" },
      { es: ".", en: ".", punct: true },
    ],
  },

  // --- 4-SLOT BLUEPRINTS (Great for Mini-Flush, Mini-Straight, Two Pair, Quads) ---
  {
    id: "4_n_a_v_n",
    name: "FULL BREACH",
    parts: [
      { slot: 0, type: "noun", art: "def", label: "NOUN" },
      { slot: 1, type: "adj", ref: 0, label: "ADJ" },
      { slot: 2, type: "verb", conj: "el", ref: 0, label: "VERB" },
      { slot: 3, type: "noun", art: "indef", label: "NOUN" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "4_yo_v_n_a_y_a",
    name: "STYLE CHECK",
    parts: [
      { es: "Yo quiero", en: "I want" },
      { slot: 0, type: "verb", conj: "inf", label: "VERB" },
      { slot: 1, type: "noun", art: "indef", label: "NOUN" },
      { slot: 2, type: "adj", ref: 1, label: "ADJ" },
      { es: "y", en: "and" },
      { slot: 3, type: "adj", ref: 1, label: "ADJ" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "4_ellos_v_n_con_n_a",
    name: "CREW HEIST",
    parts: [
      { es: "Ellos", en: "They" },
      { slot: 0, type: "verb", conj: "ellos", label: "VERB" },
      { slot: 1, type: "noun", art: "def", label: "NOUN" },
      { es: "con", en: "with" },
      { slot: 2, type: "noun", art: "indef", label: "NOUN" },
      { slot: 3, type: "adj", ref: 2, label: "ADJ" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "4_nos_v_y_v_n_a",
    name: "COMBO SCRIPT",
    parts: [
      { es: "Nosotros", en: "We" },
      { slot: 0, type: "verb", conj: "nos", label: "VERB" },
      { es: "y", en: "and" },
      { slot: 1, type: "verb", conj: "nos", label: "VERB" },
      { slot: 2, type: "noun", art: "def", label: "NOUN" },
      { slot: 3, type: "adj", ref: 2, label: "ADJ" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "4_slang_n_v_a",
    name: "BARRIO SIGNAL",
    parts: [
      { slot: 0, type: "noun", art: "def", label: "NOUN" },
      { slot: 1, type: "verb", conj: "el", ref: 0, label: "VERB" },
      { es: "muy", en: "very" },
      { slot: 2, type: "adj", ref: 0, label: "ADJ" },
      { es: "— ¡", en: "—" },
      { slot: 3, type: "slang", label: "★ MODISMO" },
      { es: "!", en: "!", punct: true },
    ],
  },
  {
    id: "4_wild_v_n_a",
    name: "OVERCLOCK",
    parts: [
      { es: "En el futuro,", en: "In the future," },
      { slot: 0, type: "noun", art: "def", label: "NOUN" },
      { slot: 1, type: "verb", conj: "el", ref: 0, label: "VERB" },
      { es: "algo", en: "something" },
      { slot: 2, type: "adj", gender: "m", num: "s", label: "ADJ" },
      { es: "y", en: "and" },
      { slot: 3, type: "any", label: "★ ANY" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "4_all_nouns_list",
    name: "DATA CARGO",
    parts: [
      { es: "En mi mochila llevo", en: "In my backpack I carry" },
      { slot: 0, type: "noun", art: "indef", label: "NOUN" },
      { es: ",", en: ",", punct: true },
      { slot: 1, type: "noun", art: "indef", label: "NOUN" },
      { es: ",", en: ",", punct: true },
      { slot: 2, type: "noun", art: "indef", label: "NOUN" },
      { es: "y", en: "and" },
      { slot: 3, type: "noun", art: "indef", label: "NOUN" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "4_all_verbs_plan",
    name: "ACTION CHAIN",
    parts: [
      { es: "Mi plan es", en: "My plan is" },
      { slot: 0, type: "verb", conj: "inf", label: "VERB" },
      { es: ",", en: ",", punct: true },
      { slot: 1, type: "verb", conj: "inf", label: "VERB" },
      { es: ",", en: ",", punct: true },
      { slot: 2, type: "verb", conj: "inf", label: "VERB" },
      { es: "y", en: "and" },
      { slot: 3, type: "verb", conj: "inf", label: "VERB" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "4_all_adjs_vibe",
    name: "SYSTEM VIBE",
    parts: [
      { es: "Esta ciudad es", en: "This city is" },
      { slot: 0, type: "adj", gender: "f", num: "s", label: "ADJ" },
      { es: ",", en: ",", punct: true },
      { slot: 1, type: "adj", gender: "f", num: "s", label: "ADJ" },
      { es: ",", en: ",", punct: true },
      { slot: 2, type: "adj", gender: "f", num: "s", label: "ADJ" },
      { es: "y", en: "and" },
      { slot: 3, type: "adj", gender: "f", num: "s", label: "ADJ" },
      { es: ".", en: ".", punct: true },
    ],
  },

  // --- 5-SLOT BLUEPRINTS (Max Payout: Full House, 5-Card Straight, Flush) ---
  {
    id: "5_mega_story",
    name: "5-SLOT CYBER STORY",
    parts: [
      { slot: 0, type: "noun", art: "def", label: "NOUN" },
      { slot: 1, type: "adj", ref: 0, label: "ADJ" },
      { slot: 2, type: "verb", conj: "el", ref: 0, label: "VERB" },
      { slot: 3, type: "noun", art: "indef", label: "NOUN" },
      { slot: 4, type: "adj", ref: 3, label: "ADJ" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "5_mega_action",
    name: "5-SLOT HEIST",
    parts: [
      { es: "Hoy quiero", en: "Today I want" },
      { slot: 0, type: "verb", conj: "inf", label: "VERB" },
      { slot: 1, type: "noun", art: "def", label: "NOUN" },
      { slot: 2, type: "adj", ref: 1, label: "ADJ" },
      { es: "y", en: "and" },
      { slot: 3, type: "verb", conj: "inf", label: "VERB" },
      { slot: 4, type: "noun", art: "indef", label: "NOUN" },
      { es: ".", en: ".", punct: true },
    ],
  },
  {
    id: "5_mega_slang",
    name: "5-SLOT STREET VIP",
    parts: [
      { slot: 0, type: "noun", art: "def", label: "NOUN" },
      { slot: 1, type: "verb", conj: "el", ref: 0, label: "VERB" },
      { slot: 2, type: "noun", art: "indef", label: "NOUN" },
      { slot: 3, type: "adj", ref: 2, label: "ADJ" },
      { es: "— ¡", en: "—" },
      { slot: 4, type: "slang", label: "★ MODISMO" },
      { es: "!", en: "!", punct: true },
    ],
  },
  {
    id: "5_mega_double_slang",
    name: "5-SLOT REGIONAL",
    parts: [
      { slot: 0, type: "slang", label: "★ MODISMO" },
      { es: ":", en: ":", punct: true },
      { slot: 1, type: "noun", art: "def", label: "NOUN" },
      { slot: 2, type: "verb", conj: "el", ref: 1, label: "VERB" },
      { slot: 3, type: "adj", ref: 1, label: "ADJ" },
      { es: "y", en: "and" },
      { slot: 4, type: "slang", label: "★ MODISMO" },
      { es: "!", en: "!", punct: true },
    ],
  },
  {
    id: "5_mega_wild",
    name: "5-SLOT FREEWAY",
    parts: [
      { es: "Anoche", en: "Last night" },
      { slot: 0, type: "noun", art: "indef", label: "NOUN" },
      { slot: 1, type: "verb", conj: "el", ref: 0, label: "VERB" },
      { es: "con", en: "with" },
      { slot: 2, type: "noun", art: "def", label: "NOUN" },
      { slot: 3, type: "adj", ref: 2, label: "ADJ" },
      { es: "y", en: "and" },
      { slot: 4, type: "any", label: "★ ANY" },
      { es: ".", en: ".", punct: true },
    ],
  },
];

const REGION_META = {
  MX: {
    code: "MX",
    name: "Mexico",
    flag: "🇲🇽",
    facts: [
      "Mexico City's Metro uses custom pictorial icons for every station so riders can navigate without reading.",
      "Everyday Spanish words like chocolate, aguacate, and tomate come directly from Nahuatl in central Mexico.",
      "Mexico is home to the world's largest Spanish-speaking population—over 130 million speakers.",
    ],
  },
  CO: {
    code: "CO",
    name: "Colombia",
    flag: "🇨🇴",
    facts: [
      "Colombia is the second most biodiverse country on Earth and borders both the Pacific Ocean and the Caribbean Sea.",
      "Colombian Spanish is famous for its melodic rhythm and warm diminutives like 'ahorita' and 'cafecito'.",
      "Medellín built the world's first public cable-car system integrated directly into a city metro network.",
    ],
  },
  AR: {
    code: "AR",
    name: "Argentina",
    flag: "🇦🇷",
    facts: [
      "Buenos Aires has more bookstores per capita than almost any other city on Earth.",
      "Argentine Spanish uses 'voseo' (vos sos) and 'Lunfardo'—slang born in 19th-century Buenos Aires ports.",
      "Many Argentine slang words invert syllables (vesre): 'café' becomes 'feca' and 'amigo' becomes 'gomía'.",
    ],
  },
  CL: {
    code: "CL",
    name: "Chile",
    flag: "🇨🇱",
    facts: [
      "Chile's Atacama Desert is one of the driest places on Earth—home to some of the world's most powerful telescopes.",
      "Chilean Spanish is legendary for its rapid-fire cadence and playful endings like 'cachai' (you get me?).",
      "The expression 'al tiro' (immediately) comes from miners who started shifts right after the dynamite blast.",
    ],
  },
  LATAM: {
    code: "LATAM",
    name: "Latin America",
    flag: "🌎",
    facts: [
      "Over 400 million people speak Spanish across Latin America, weaving in words from Quechua, Nahuatl, and Taíno.",
      "Across the Americas, 'ustedes' replaces 'vosotros' for every plural 'you'—formal and casual alike.",
      "Words like 'buena onda' traveled via music, cinema, and internet culture until almost every country adopted them.",
    ],
  },
};

const ALL_WORDS = [
  // === NOUNS (10 starter: 2 per tier 1-5, + 4 shop) ===
  { word: "sol",          meaning: "sun",           suit: "noun", tier: 1, gender: "m", number: "s", pool: "starter", note: "Core noun" },
  { word: "carro",        meaning: "car",           suit: "noun", tier: 1, gender: "m", number: "s", pool: "starter", note: "Car / ride" },
  { word: "cuarto",       meaning: "room",          suit: "noun", tier: 2, gender: "m", number: "s", pool: "starter", note: "Also: quarter" },
  { word: "red",          meaning: "network",       suit: "noun", tier: 2, gender: "f", number: "s", pool: "starter", note: "Web / net" },
  { word: "boleto",       meaning: "ticket",        suit: "noun", tier: 3, gender: "m", number: "s", pool: "starter", note: "Transit / show ticket" },
  { word: "mesero",       meaning: "waiter",        suit: "noun", tier: 3, gender: "m", number: "s", pool: "starter", note: "Restaurant server" },
  { word: "llave",        meaning: "key",           suit: "noun", tier: 4, gender: "f", number: "s", pool: "starter", note: "Also: faucet" },
  { word: "pasaporte",    meaning: "passport",      suit: "noun", tier: 4, gender: "m", number: "s", pool: "starter", note: "Travel ID" },
  { word: "elevador",     meaning: "elevator",      suit: "noun", tier: 5, gender: "m", number: "s", pool: "starter", note: "Lift" },
  { word: "departamento", meaning: "apartment",     suit: "noun", tier: 5, gender: "m", number: "s", pool: "starter", note: "Also: department" },
  { word: "computadora",  meaning: "computer",      suit: "noun", tier: 3, gender: "f", number: "s", pool: "shop",    note: "Machine / terminal" },
  { word: "refresco",     meaning: "soda",          suit: "noun", tier: 3, gender: "m", number: "s", pool: "shop",    note: "Cold soft drink" },
  { word: "clave",        meaning: "password",      suit: "noun", tier: 4, gender: "f", number: "s", pool: "shop",    note: "Key code / clue" },
  { word: "esquina",      meaning: "street corner", suit: "noun", tier: 5, gender: "f", number: "s", pool: "shop",    note: "City intersection" },

  // === VERBS (10 starter: 2 per tier 1-5, + 4 shop) ===
  { word: "ir",          meaning: "to go",               pres3: "va",         en3: "goes",              suit: "verb", tier: 1, pool: "starter", note: "Core irregular verb" },
  { word: "ver",         meaning: "to see",              pres3: "ve",         en3: "sees",              suit: "verb", tier: 1, pool: "starter", note: "To see / watch" },
  { word: "sacar",       meaning: "to take out",         pres3: "saca",       en3: "takes out",         suit: "verb", tier: 2, pool: "starter", note: "Also: to get" },
  { word: "manejar",     meaning: "to drive",            pres3: "maneja",     en3: "drives",            suit: "verb", tier: 2, pool: "starter", note: "To drive / handle" },
  { word: "agarrar",     meaning: "to grab",             pres3: "agarra",     en3: "grabs",             suit: "verb", tier: 3, pool: "starter", note: "To catch / grab" },
  { word: "platicar",    meaning: "to chat",             pres3: "platica",    en3: "chats",             suit: "verb", tier: 3, pool: "starter", note: "Casual conversation" },
  { word: "jalar",       meaning: "to pull",             pres3: "jala",       en3: "pulls",             suit: "verb", tier: 4, pool: "starter", note: "Also slang: to work / I'm in" },
  { word: "desconectar", meaning: "to disconnect",       pres3: "desconecta", en3: "disconnects",       suit: "verb", tier: 4, pool: "starter", note: "Cut the link" },
  { word: "aprovechar",  meaning: "to make the most of", pres3: "aprovecha",  en3: "makes the most of", suit: "verb", tier: 5, pool: "starter", note: "Seize the moment" },
  { word: "averiguar",   meaning: "to find out",         pres3: "averigua",   en3: "finds out",         suit: "verb", tier: 5, pool: "starter", note: "To investigate" },
  { word: "tocar",       meaning: "to touch",            pres3: "toca",       en3: "touches",           suit: "verb", tier: 2, pool: "shop",    note: "Also: play music" },
  { word: "buscar",      meaning: "to search for",       pres3: "busca",      en3: "searches for",      suit: "verb", tier: 2, pool: "shop",    note: "Scan / look for" },
  { word: "lograr",      meaning: "to achieve",          pres3: "logra",      en3: "achieves",          suit: "verb", tier: 4, pool: "shop",    note: "To manage to do" },
  { word: "desaparecer", meaning: "to disappear",        pres3: "desaparece", en3: "disappears",        suit: "verb", tier: 5, pool: "shop",    note: "Ghost out" },

  // === ADJECTIVES (10 starter: 2 per tier 1-5, + 4 shop) ===
  { word: "rápido",     fem: "rápida",     meaning: "fast",      suit: "adj", tier: 1, pool: "starter", note: "Quick / rapid" },
  { word: "gris",       fem: "gris",       meaning: "gray",      suit: "adj", tier: 1, pool: "starter", note: "Same for m/f" },
  { word: "fuerte",     fem: "fuerte",     meaning: "strong",    suit: "adj", tier: 2, pool: "starter", note: "Also: loud" },
  { word: "oscuro",     fem: "oscura",     meaning: "dark",      suit: "adj", tier: 2, pool: "starter", note: "Shadowy / dim" },
  { word: "raro",       fem: "rara",       meaning: "weird",     suit: "adj", tier: 3, pool: "starter", note: "Strange or rare" },
  { word: "seguro",     fem: "segura",     meaning: "safe",      suit: "adj", tier: 3, pool: "starter", note: "Also: sure" },
  { word: "peligroso",  fem: "peligrosa",  meaning: "dangerous", suit: "adj", tier: 4, pool: "starter", note: "High threat" },
  { word: "eléctrico",  fem: "eléctrica",  meaning: "electric",  suit: "adj", tier: 4, pool: "starter", note: "High voltage" },
  { word: "silencioso", fem: "silenciosa", meaning: "silent",    suit: "adj", tier: 5, pool: "starter", note: "Stealth mode" },
  { word: "fiel",       fem: "fiel",       meaning: "loyal",     suit: "adj", tier: 5, pool: "starter", note: "Faithful / trusted" },
  { word: "libre",      fem: "libre",      meaning: "free",      suit: "adj", tier: 2, pool: "shop",    note: "Unrestricted" },
  { word: "brillante",  fem: "brillante",  meaning: "bright",    suit: "adj", tier: 3, pool: "shop",    note: "Glowing / smart" },
  { word: "automático", fem: "automática", meaning: "automatic", suit: "adj", tier: 4, pool: "shop",    note: "Self-running" },
  { word: "oculto",     fem: "oculta",     meaning: "hidden",    suit: "adj", tier: 5, pool: "shop",    note: "Concealed" },

  // === MODISMOS / REGIONAL SLANG ===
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

const IMPLANTS_POOL = [
  { id: "callejero",    name: "CALLEJERO CHIP", cost: 5, desc: "Each Modismo played gives +3 Mult." },
  { id: "regional_amp", name: "BORDER SIGNAL",  cost: 6, desc: "Regional Vibe Bonuses add +45 Chips & +3 Mult." },
  { id: "sintax_mod",   name: "GRAMMAR CORTEX", cost: 6, desc: "Completed Blueprints add +40 Chips & +2 Mult." },
  { id: "verb_drive",   name: "VERB OVERDRIVE", cost: 5, desc: "Each Verb played gives +24 Chips." },
  { id: "noun_cache",   name: "DATA ARCHIVE",   cost: 5, desc: "Each Noun played gives +20 Chips & +1 Mult." },
  { id: "adj_prism",    name: "NEON PRISM",     cost: 6, desc: "Each Adjective played gives +2 Mult." },
  { id: "reflex_cpu",   name: "REFLEX CPU",     cost: 7, desc: "+2.5s Decode time & +0.5× Perfect/Sync bonus." },
  { id: "hard_mode",    name: "TIER-5 AMP",     cost: 6, desc: "Tier 4–5 words give +32 Chips each." },
  { id: "easy_burst",   name: "MICRO-PACKET",   cost: 5, desc: "Tier 1–2 words give +3 Mult each." },
  { id: "extra_disc",   name: "SCRAP RAM",      cost: 5, desc: "+1 Discard on every Firewall Node." },
  { id: "pair_bot",     name: "ECHO DAEMON",    cost: 6, desc: "Pair, 2 Pair, Full House & Quads: +4 Mult." },
];

const MOD_META = {
  holo:  { id: "holo",  label: "HOLO",  desc: "+35 Chips" },
  neon:  { id: "neon",  label: "NEON",  desc: "+4 Mult" },
  glass: { id: "glass", label: "GLASS", desc: "×1.5 Mult (25% break)" },
};
