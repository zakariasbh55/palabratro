// Latin American Spanish (es-419) vocabulary deck for PALABRATRO
// Suits: noun (Sustantivo), verb (Verbo), adj (Adjetivo), slang (Modismo es-419)

const SUIT_META = {
  noun:  { id: "noun",  label: "SUSTANTIVO", short: "NOUN",  icon: "●", order: 0 },
  verb:  { id: "verb",  label: "VERBO",      short: "VERB",  icon: "▲", order: 1 },
  adj:   { id: "adj",   label: "ADJETIVO",   short: "ADJ",   icon: "◆", order: 2 },
  slang: { id: "slang", label: "MODISMO",    short: "SLANG", icon: "★", order: 3 },
};

const ALL_WORDS = [
  // === NOUNS (Sustantivos) — 10 starter, 4 shop ===
  { word: "sol",          meaning: "sun",          suit: "noun", syllables: 1, pool: "starter", note: "Universal" },
  { word: "red",          meaning: "network / web",suit: "noun", syllables: 1, pool: "starter", note: "Also: net" },
  { word: "carro",        meaning: "car",          suit: "noun", syllables: 2, pool: "starter", note: "es-419 (vs coche)" },
  { word: "cuarto",       meaning: "room",         suit: "noun", syllables: 2, pool: "starter", note: "Also: quarter" },
  { word: "boleto",       meaning: "ticket",       suit: "noun", syllables: 3, pool: "starter", note: "es-419 (vs billete)" },
  { word: "mesero",       meaning: "waiter",       suit: "noun", syllables: 3, pool: "starter", note: "es-419 (vs camarero)" },
  { word: "elevador",     meaning: "elevator",     suit: "noun", syllables: 4, pool: "starter", note: "es-419 (vs ascensor)" },
  { word: "pasaporte",    meaning: "passport",     suit: "noun", syllables: 4, pool: "starter", note: "Universal" },
  { word: "computadora",  meaning: "computer",     suit: "noun", syllables: 5, pool: "starter", note: "es-419 (vs ordenador)" },
  { word: "departamento", meaning: "apartment",    suit: "noun", syllables: 5, pool: "starter", note: "es-419 (vs piso)" },
  { word: "llave",        meaning: "key",          suit: "noun", syllables: 2, pool: "shop",    note: "Also: faucet (LatAm)" },
  { word: "refresco",     meaning: "soda",         suit: "noun", syllables: 3, pool: "shop",    note: "es-419 soft drink" },
  { word: "bicicleta",    meaning: "bicycle",      suit: "noun", syllables: 4, pool: "shop",    note: "Universal" },
  { word: "universidad",  meaning: "university",   suit: "noun", syllables: 5, pool: "shop",    note: "Universal" },

  // === VERBS (Verbos) — 10 starter, 4 shop ===
  { word: "ir",           meaning: "to go",                suit: "verb", syllables: 1, pool: "starter", note: "Core irregular verb" },
  { word: "ver",          meaning: "to see",               suit: "verb", syllables: 1, pool: "starter", note: "Also: to watch" },
  { word: "sacar",        meaning: "to take out",          suit: "verb", syllables: 2, pool: "starter", note: "Also: to get / withdraw" },
  { word: "jalar",        meaning: "to pull / work",       suit: "verb", syllables: 2, pool: "starter", note: "es-419; slang: I'm in!" },
  { word: "platicar",     meaning: "to chat",              suit: "verb", syllables: 3, pool: "starter", note: "MX / Central Am." },
  { word: "agarrar",      meaning: "to grab",              suit: "verb", syllables: 3, pool: "starter", note: "Very common in es-419" },
  { word: "aprovechar",   meaning: "to make the most of",  suit: "verb", syllables: 4, pool: "starter", note: "To take advantage of" },
  { word: "desconectar",  meaning: "to disconnect",        suit: "verb", syllables: 4, pool: "starter", note: "Cyberpunk classic" },
  { word: "identificar",  meaning: "to identify",          suit: "verb", syllables: 5, pool: "starter", note: "Cognate" },
  { word: "desaparecer",  meaning: "to disappear",         suit: "verb", syllables: 5, pool: "starter", note: "Ghost out" },
  { word: "tocar",        meaning: "to touch / play music",suit: "verb", syllables: 2, pool: "shop",    note: "Also: to be one's turn" },
  { word: "manejar",      meaning: "to drive",             suit: "verb", syllables: 3, pool: "shop",    note: "es-419 (vs conducir)" },
  { word: "averiguar",    meaning: "to find out",          suit: "verb", syllables: 4, pool: "shop",    note: "To investigate" },
  { word: "necesitar",    meaning: "to need",              suit: "verb", syllables: 4, pool: "shop",    note: "Essential verb" },

  // === ADJECTIVES (Adjetivos) — 10 starter, 4 shop ===
  { word: "gris",         meaning: "gray",         suit: "adj", syllables: 1, pool: "starter", note: "Invariant gender" },
  { word: "fiel",         meaning: "loyal",        suit: "adj", syllables: 1, pool: "starter", note: "Faithful / loyal" },
  { word: "raro",         meaning: "weird / rare", suit: "adj", syllables: 2, pool: "starter", note: "Context decides!" },
  { word: "fuerte",       meaning: "strong",       suit: "adj", syllables: 2, pool: "starter", note: "Also: loud" },
  { word: "oscuro",       meaning: "dark",         suit: "adj", syllables: 3, pool: "starter", note: "Also: obscure" },
  { word: "rápido",       meaning: "fast",         suit: "adj", syllables: 3, pool: "starter", note: "Quick / rapid" },
  { word: "peligroso",    meaning: "dangerous",    suit: "adj", syllables: 4, pool: "starter", note: "High threat" },
  { word: "eléctrico",    meaning: "electric",     suit: "adj", syllables: 4, pool: "starter", note: "High voltage" },
  { word: "inteligente",  meaning: "intelligent",  suit: "adj", syllables: 5, pool: "starter", note: "Smart" },
  { word: "automático",   meaning: "automatic",    suit: "adj", syllables: 5, pool: "starter", note: "Automated" },
  { word: "libre",        meaning: "free",         suit: "adj", syllables: 2, pool: "shop",    note: "Liberty / available" },
  { word: "seguro",       meaning: "safe / sure",  suit: "adj", syllables: 3, pool: "shop",    note: "Also: insurance (n)" },
  { word: "brillante",    meaning: "bright",       suit: "adj", syllables: 3, pool: "shop",    note: "Shiny / brilliant" },
  { word: "silencioso",   meaning: "silent",       suit: "adj", syllables: 4, pool: "shop",    note: "Stealth mode" },

  // === MODISMOS / SLANG (es-419 Wild Suit) — 10 starter, 4 shop ===
  { word: "che",               meaning: "hey / buddy",          suit: "slang", syllables: 1, pool: "starter", note: "AR / UY greeting" },
  { word: "crack",             meaning: "a pro / legend",       suit: "slang", syllables: 1, pool: "starter", note: "Pan-LatAm praise" },
  { word: "chamba",            meaning: "job / hustle",         suit: "slang", syllables: 2, pool: "starter", note: "MX / Central Am." },
  { word: "compa",             meaning: "close friend / buddy", suit: "slang", syllables: 2, pool: "starter", note: "Short for compadre" },
  { word: "chévere",           meaning: "great / cool",         suit: "slang", syllables: 3, pool: "starter", note: "CO / VE / Caribbean / EC" },
  { word: "parcero",           meaning: "close friend",         suit: "slang", syllables: 3, pool: "starter", note: "CO (short: parce)" },
  { word: "buena onda",        meaning: "good vibes / cool",    suit: "slang", syllables: 4, pool: "starter", note: "Pan-LatAm" },
  { word: "de volada",         meaning: "super fast",           suit: "slang", syllables: 4, pool: "starter", note: "MX — right away" },
  { word: "echarle ganas",     meaning: "give it your all",     suit: "slang", syllables: 5, pool: "starter", note: "MX / LatAm encouragement" },
  { word: "al cien por ciento",meaning: "at 100% / top shape",  suit: "slang", syllables: 5, pool: "starter", note: "Pan-LatAm" },
  { word: "neta",              meaning: "for real / honestly",  suit: "slang", syllables: 2, pool: "shop",    note: "MX slang" },
  { word: "bacán",             meaning: "awesome / cool",       suit: "shop",    syllables: 2, pool: "shop",    note: "CL / PE / EC / CO" },
  { word: "al tiro",           meaning: "right away / alert",   suit: "slang", syllables: 3, pool: "shop",    note: "MX / CL" },
  { word: "cotorrear",         meaning: "to hang out / joke",   suit: "slang", syllables: 4, pool: "shop",    note: "MX — banter with friends" },
];

const IMPLANTS_POOL = [
  { id: "callejero",   name: "CALLEJERO CHIP", cost: 5, desc: "Each Modismo played gives +3 Mult." },
  { id: "sintax_mod",  name: "GRAMMAR CORTEX", cost: 6, desc: "Sintaxis combos add +35 Chips & +2 Mult." },
  { id: "verb_drive",  name: "VERB OVERDRIVE", cost: 5, desc: "Each Verb played gives +22 Chips." },
  { id: "noun_cache",  name: "DATA ARCHIVE",   cost: 5, desc: "Each Noun played gives +18 Chips & +1 Mult." },
  { id: "adj_prism",   name: "NEON PRISM",     cost: 6, desc: "Each Adjective played gives +2 Mult." },
  { id: "reflex_cpu",  name: "REFLEX CPU",     cost: 7, desc: "+2.5s Decode time & +0.5× Perfect bonus." },
  { id: "long_word",   name: "LEXICON AMP",    cost: 6, desc: "4–5 syllable words give +28 Chips." },
  { id: "short_burst", name: "MICRO-PACKET",   cost: 5, desc: "1–2 syllable words give +3 Mult." },
  { id: "extra_disc",  name: "SCRAP RAM",      cost: 5, desc: "+1 Discard on every Firewall Node." },
  { id: "pair_bot",    name: "ECHO DAEMON",    cost: 6, desc: "Pair, 2 Pair, Full House & Quads: +4 Mult." },
];

const MOD_META = {
  holo:  { id: "holo",  label: "HOLO",  desc: "+35 Chips" },
  neon:  { id: "neon",  label: "NEON",  desc: "+4 Mult" },
  glass: { id: "glass", label: "GLASS", desc: "×1.5 Mult (25% break)" },
};