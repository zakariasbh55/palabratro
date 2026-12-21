// Spanish vocabulary & regional modismos deck for PALABRATRO v4
// Ranks = Difficulty Tiers (1 = Easy -> 5 = Advanced)

const SUIT_META = {
  noun:  { id: "noun",  label: "NOUN",    short: "NOUN",  icon: "●", order: 0 },
  verb:  { id: "verb",  label: "VERB",    short: "VERB",  icon: "▲", order: 1 },
  adj:   { id: "adj",   label: "ADJ",     short: "ADJ",   icon: "◆", order: 2 },
  slang: { id: "slang", label: "MODISMO", short: "SLANG", icon: "★", order: 3 },
};

const TIER_CHIPS = { 1: 8, 2: 16, 3: 26, 4: 38, 5: 52 };

const CONNECTORS = [
  { id: "yo",       label: "yo",       es: "yo",       en: "I",     kind: "pron",   person: "yo",    gender: "m", number: "s" },
  { id: "tu",       label: "tú",       es: "tú",       en: "you",   kind: "pron",   person: "tu",    gender: "m", number: "s" },
  { id: "el_pron",  label: "él",       es: "él",       en: "he",    kind: "pron",   person: "el",    gender: "m", number: "s" },
  { id: "ella",     label: "ella",     es: "ella",     en: "she",   kind: "pron",   person: "el",    gender: "f", number: "s" },
  { id: "nosotros", label: "nosotros", es: "nosotros", en: "we",    kind: "pron",   person: "nos",   gender: "m", number: "p" },
  { id: "ellos",    label: "ellos",    es: "ellos",    en: "they",  kind: "pron",   person: "ellos", gender: "m", number: "p" },
  { id: "ellas",    label: "ellas",    es: "ellas",    en: "they",  kind: "pron",   person: "ellos", gender: "f", number: "p" },
  { id: "no",       label: "no",       es: "no",       en: "not",   kind: "neg" },
  { id: "el",       label: "el / la",  es: "el",       en: "the",   kind: "art" },
  { id: "un",       label: "un / una", es: "un",       en: "a",     kind: "art" },
  { id: "es",       label: "es",       es: "es",       en: "is",    kind: "copula" },
  { id: "esta",     label: "está",     es: "está",     en: "is",    kind: "copula" },
  { id: "muy",      label: "muy",      es: "muy",      en: "very",  kind: "adv" },
  { id: "con",      label: "con",      es: "con",      en: "with",  kind: "prep" },
  { id: "en",       label: "en",       es: "en",       en: "in",    kind: "prep" },
  { id: "para",     label: "para",     es: "para",     en: "for",   kind: "prep" },
  { id: "de",       label: "de",       es: "de",       en: "of",    kind: "prep" },
  { id: "y",        label: "y",        es: "y",        en: "and",   kind: "conj" },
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

  // === MODISMOS / REGIONAL SLANG (pos = grammar role used in strict validation) ===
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
  { id: "sintax_mod",   name: "GRAMMAR CORTEX", cost: 6, desc: "Full Sentences (ORACIÓN) add +40 Chips & +2 Mult." },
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
