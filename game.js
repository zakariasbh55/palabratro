(() => {
  "use strict";

  // === AUDIO (WEB AUDIO SYNTH) ===
  let audioCtx = null;
  let muted = false;

  function ensureAudio() {
    if (muted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function beep(freq = 440, dur = 0.08, type = "sine", vol = 0.055, slideTo = null) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  const sfx = {
    select:   () => beep(540, 0.05, "triangle", 0.05, 700),
    unselect: () => beep(360, 0.05, "triangle", 0.04, 270),
    conn:     () => beep(640, 0.04, "sine", 0.04, 780),
    discard:  () => beep(210, 0.14, "sawtooth", 0.04, 110),
    execute:  () => { beep(440, 0.09, "square", 0.04, 860); setTimeout(() => beep(660, 0.11, "triangle", 0.05, 1020), 60); },
    correct:  () => beep(680, 0.09, "triangle", 0.07, 1040),
    wrong:    () => beep(180, 0.18, "sawtooth", 0.06, 92),
    breach:   () => {
      beep(392, 0.11, "square", 0.06);
      setTimeout(() => beep(523.25, 0.11, "square", 0.06), 90);
      setTimeout(() => beep(783.99, 0.24, "triangle", 0.08), 180);
    },
    buy:      () => beep(740, 0.07, "sine", 0.06, 1100),
    fail:     () => beep(230, 0.22, "sawtooth", 0.06, 88),
  };

  // === CONSTANTS & DIFFICULTY MODES ===
  const DIFF_MODES = {
    starter:  { id: "starter",  label: "STARTER (T1–2)",  maxTier: 2, targetScale: 0.8 },
    balanced: { id: "balanced", label: "BALANCED (T1–4)", maxTier: 4, targetScale: 1.0 },
    full:     { id: "full",     label: "FULL (T1–5)",     maxTier: 5, targetScale: 1.0 },
  };

  const BASE_NODES = [
    { name: "GATEWAY-01",  target: 280,  reward: 6,  bossRule: "none",         bossLabel: "" },
    { name: "PROXY-02",    target: 620,  reward: 7,  bossRule: "none",         bossLabel: "" },
    { name: "ICE-BREAKER", target: 1100, reward: 9,  bossRule: "no_slang",     bossLabel: "BOSS: NO SLANG BONUS OR WILD SUIT" },
    { name: "CIPHER-04",   target: 1750, reward: 10, bossRule: "none",         bossLabel: "" },
    { name: "PULSE-WALL",  target: 2700, reward: 12, bossRule: "time_crunch",  bossLabel: "BOSS: -2.0s DECODE TIMER" },
    { name: "CORE NEXUS",  target: 4200, reward: 15, bossRule: "heavy_filter", bossLabel: "BOSS: TIER 1–2 CARDS HALVED" },
  ];

  const BOSS_ROTATION = [
    { bossRule: "no_slang",     bossLabel: "BOSS: NO SLANG BONUS OR WILD SUIT" },
    { bossRule: "time_crunch",  bossLabel: "BOSS: -2.0s DECODE TIMER" },
    { bossRule: "heavy_filter", bossLabel: "BOSS: TIER 1–2 CARDS HALVED" },
  ];

  const CONJ_CYCLE = ["inf", "yo", "tu", "el", "nos", "ellos"];
  const CONJ_LABELS = { inf: "↻", yo: "yo", tu: "tú", el: "él", nos: "nos", ellos: "ellos" };

  const SINGULAR_S_WORDS = new Set([
    "país", "mes", "dios", "gris", "lunes", "martes", "miércoles", "jueves",
    "viernes", "crisis", "virus", "campus", "bus", "gas", "estrés", "interés",
    "atrás", "detrás", "después", "antes", "más", "menos", "dos", "tres", "seis",
    "análisis", "tesis", "dosis", "oasis", "atlas", "cactus", "status", "tenis",
  ]);

  const IRREG_CONJ = {
    ir:    { yo: "voy",   tu: "vas",    el: "va",    nos: "vamos",   ellos: "van" },
    ver:   { yo: "veo",   tu: "ves",    el: "ve",    nos: "vemos",   ellos: "ven" },
    ser:   { yo: "soy",   tu: "eres",   el: "es",    nos: "somos",   ellos: "son" },
    estar: { yo: "estoy", tu: "estás",  el: "está",  nos: "estamos", ellos: "están" },
    tener: { yo: "tengo", tu: "tienes", el: "tiene", nos: "tenemos", ellos: "tienen" },
    hacer: { yo: "hago",  tu: "haces",  el: "hace",  nos: "hacemos", ellos: "hacen" },
  };

  const COPULA_FORMS = {
    es:   { yo: "soy",   tu: "eres",  el: "es",   nos: "somos",   ellos: "son" },
    esta: { yo: "estoy", tu: "estás", el: "está", nos: "estamos", ellos: "están" },
  };

  const COPULA_EN = { yo: "am", tu: "are", el: "is", nos: "are", ellos: "are" };
  const POS_SHORT = { noun: "NOUN", verb: "VERB", adj: "ADJ", adv: "ADV", expr: "EXPR" };

  const MAX_HAND_SIZE = 8;
  const MAX_SELECT = 5;
  const MAX_CONNS = 6;
  const MAX_IMPLANTS = 4;

  let uidCounter = 1;
  let runCounter = 0;
  let wordBank = ALL_WORDS.slice();
  let selectedDiff = "balanced";
  let bootReady = false;
  let busyMT = false;

  let state = null;
  let pendingExecution = null;
  let decodeState = null;
  let shopState = null;
  let studyShowAll = false;
  let toastTimer = null;
  let animateDeal = false;

  const $ = (id) => document.getElementById(id);

  function loadStorage() {
    try {
      return {
        bestScore: Number(localStorage.getItem("palabratro_v4_best_score") || 0),
        bestNode: Number(localStorage.getItem("palabratro_v4_best_node") || 0),
      };
    } catch { return { bestScore: 0, bestNode: 0 }; }
  }

  function saveRecord(score, nodeIdx) {
    try {
      const prev = loadStorage();
      if (score > prev.bestScore) localStorage.setItem("palabratro_v4_best_score", String(score));
      if (nodeIdx > prev.bestNode) localStorage.setItem("palabratro_v4_best_node", String(nodeIdx));
    } catch {}
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function makeCard(def) { return { ...def, uid: uidCounter++, mod: null }; }
  function hasImplant(id) { return state.implants.some((imp) => imp.id === id); }
  function getConnDef(id) { return CONNECTORS.find((c) => c.id === id); }
  function getPos(card) { return card.suit === "slang" ? (card.pos || "noun") : card.suit; }

  function getNodeConfig(nodeIndex) {
    const scale = DIFF_MODES[state ? state.difficulty : selectedDiff].targetScale;
    if (nodeIndex < BASE_NODES.length) {
      const b = BASE_NODES[nodeIndex];
      return { ...b, target: Math.round((b.target * scale) / 10) * 10 };
    }
    const extra = nodeIndex - BASE_NODES.length + 1;
    const baseMax = BASE_NODES[BASE_NODES.length - 1].target * scale;
    const target = Math.round((baseMax * Math.pow(1.55, extra)) / 50) * 50;
    const boss = BOSS_ROTATION[(extra - 1) % BOSS_ROTATION.length];
    return { name: `OVERCLOCK-0${extra}`, target, reward: 12 + extra * 2, bossRule: boss.bossRule, bossLabel: boss.bossLabel };
  }

  function showToast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add("hidden"), 2100);
  }

  function shakeEl(el) { if (!el) return; el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); }
  function popEl(el) { if (!el) return; el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); }

  function animateNumber(el, targetVal, prefix = "", duration = 420) {
    const start = performance.now();
    function step(now) {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = `${prefix}${Math.round(targetVal * eased).toLocaleString()}`;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function updateLoaderUI(pct, label, isDone = false) {
    $("ai-loader-pct").textContent = `${pct}%`;
    $("ai-loader-label").textContent = label;
    $("ai-loader-fill").style.width = `${pct}%`;
    if (isDone) $("ai-loader").classList.add("ready");
  }

  async function loadWordDatabase() {
    const curatedMap = new Map();
    for (const w of ALL_WORDS) curatedMap.set(w.word.toLowerCase(), w);
    try {
      const res = await fetch("data/words.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = await res.json();
      const merged = ALL_WORDS.slice();
      const list = Array.isArray(payload.words) ? payload.words : [];
      for (const item of list) {
        if (!item || !item.word) continue;
        const key = item.word.toLowerCase();
        if (curatedMap.has(key)) continue;
        merged.push({
          word: item.word,
          meaning: item.meaning || "",
          suit: SUIT_META[item.suit] ? item.suit : "noun",
          pos: item.pos || null,
          tier: Math.min(5, Math.max(1, Number(item.tier) || 3)),
          pool: item.pool || "starter",
          note: item.note || SUIT_META[item.suit]?.label || "Spanish",
          region: item.region || null,
        });
      }
      wordBank = merged;
    } catch (err) {
      console.warn("Using built-in words.js lexicon (data/words.json unavailable):", err);
      wordBank = ALL_WORDS.slice();
    }
  }

  async function bootApp() {
    updateLoaderUI(4, "Loading Spanish lexicon…");
    await loadWordDatabase();
    const translator = window.PalabratroTranslator;
    if (translator) {
      await translator.init(({ pct, label }) => { updateLoaderUI(pct, label, false); });
    }
    const aiOnline = translator && translator.isReady();
    const usableCount = aiOnline ? wordBank.length : wordBank.filter((w) => w.meaning && w.meaning.trim()).length;
    updateLoaderUI(100, aiOnline ? `Neural MT online · ${usableCount.toLocaleString()} words ready` : `Offline engine · ${usableCount.toLocaleString()} words ready`, true);
    bootReady = true;
    const startBtn = $("btn-start");
    startBtn.disabled = false;
    startBtn.textContent = "JACK IN";
  }

  async function ensureCardMeaning(card) {
    if (card.meaning && card.meaning.trim()) return card.meaning;
    const translator = window.PalabratroTranslator;
    if (!translator || !translator.isReady()) { card.meaning = card.word; return card.meaning; }
    const raw = await translator.translate(card.word, card.word);
    const cleaned = raw.replace(/[.!?¡¿]+$/g, "").trim().toLowerCase();
    card.meaning = cleaned || card.word;
    return card.meaning;
  }

  async function warmDeckMeanings(myRunId) {
    const translator = window.PalabratroTranslator;
    if (!translator || !translator.isReady() || !state) return;
    const queue = [...state.hand, ...state.deck.filter((c) => !state.hand.some((h) => h.uid === c.uid))];
    for (const card of queue) {
      if (myRunId !== runCounter || !state) return;
      if (!card.meaning) { await ensureCardMeaning(card); await new Promise((r) => setTimeout(r, 15)); }
    }
  }

  function sampleRunDeck(diffId) {
    const maxTier = DIFF_MODES[diffId].maxTier;
    const aiOnline = window.PalabratroTranslator && window.PalabratroTranslator.isReady();
    const eligible = wordBank.filter((w) => aiOnline || (w.meaning && w.meaning.trim()));
    const deck = [];
    const used = new Set();

    function pickForSuit(suit, count) {
      const inTier = shuffle(eligible.filter((w) => w.suit === suit && w.tier <= maxTier && !used.has(w.word)));
      const curated = inTier.filter((w) => w.meaning && w.meaning.trim());
      const bulk = inTier.filter((w) => !w.meaning || !w.meaning.trim());
      const picked = [];
      const wantCurated = suit === "slang" ? count : Math.min(curated.length, Math.ceil(count * 0.35));
      for (const w of curated.slice(0, wantCurated)) { picked.push(w); used.add(w.word); }
      for (const w of bulk) { if (picked.length >= count) break; picked.push(w); used.add(w.word); }
      for (const w of curated) { if (picked.length >= count) break; if (!used.has(w.word)) { picked.push(w); used.add(w.word); } }
      if (picked.length < count) {
        const overflow = eligible.filter((w) => w.suit === suit && !used.has(w.word)).sort((a, b) => a.tier - b.tier);
        for (const w of overflow) { if (picked.length >= count) break; picked.push(w); used.add(w.word); }
      }
      for (const w of picked) deck.push(makeCard(w));
    }

    pickForSuit("noun", 10);
    pickForSuit("verb", 10);
    pickForSuit("adj", 10);
    pickForSuit("slang", 10);
    return deck;
  }

  function guessNumber(card) {
    if (card.number) return card.number;
    const w = card.word.toLowerCase();
    if (w.length <= 3 || SINGULAR_S_WORDS.has(w)) return "s";
    if (w.endsWith("s") && /(as|os|es)$/.test(w)) return "p";
    return "s";
  }

  function guessGender(card) {
    if (card.gender) return card.gender;
    const w = card.word.toLowerCase();
    if (/(a|as|ión|iones|dad|dades|tad|tades|tud|tudes|umbre|umbres)$/.test(w)) return "f";
    return "m";
  }

  function inflectAdj(card, gender, number) {
    if (card.word.includes(" ")) return card.word;
    let w = gender === "f" && card.fem ? card.fem : card.word;
    const lower = w.toLowerCase();
    if (gender === "f" && !card.fem && lower.endsWith("o") && lower.length > 2) w = w.slice(0, -1) + "a";
    if (number === "p" && !w.toLowerCase().endsWith("s")) w = /[aeiouáéíóú]$/i.test(w) ? `${w}s` : `${w}es`;
    return w;
  }

  function conjugateVerb(card, form) {
    if (!form || form === "inf") return card.word;
    const w = card.word.toLowerCase();
    if (card.conj && card.conj[form]) return card.conj[form];
    if (IRREG_CONJ[w] && IRREG_CONJ[w][form]) return IRREG_CONJ[w][form];
    if (form === "el" && card.pres3) return card.pres3;
    if (w.length <= 3) return card.word;
    const stem = w.slice(0, -2);
    if (w.endsWith("ar")) {
      if (form === "yo") return stem + "o";
      if (form === "tu") return stem + "as";
      if (form === "el") return stem + "a";
      if (form === "nos") return stem + "amos";
      if (form === "ellos") return stem + "an";
    } else if (w.endsWith("er")) {
      if (form === "yo") return stem + "o";
      if (form === "tu") return stem + "es";
      if (form === "el") return stem + "e";
      if (form === "nos") return stem + "emos";
      if (form === "ellos") return stem + "en";
    } else if (w.endsWith("ir")) {
      if (form === "yo") return stem + "o";
      if (form === "tu") return stem + "es";
      if (form === "el") return stem + "e";
      if (form === "nos") return stem + "imos";
      if (form === "ellos") return stem + "en";
    }
    return card.word;
  }

  function resolveSequenceItems(sequence) {
    return sequence.map((item, idx) => {
      if (item.type === "card") {
        const card = state.hand.find((c) => c.uid === item.uid);
        return card ? { type: "card", card, conj: item.conj || "inf", seqIndex: idx } : null;
      }
      const conn = getConnDef(item.id);
      return conn ? { type: "conn", conn, seqIndex: idx } : null;
    }).filter(Boolean);
  }

  function getSelectedCards() { return resolveSequenceItems(state.sequence).filter((it) => it.type === "card").map((it) => it.card); }

  function isAllowedConnPair(a, b) {
    if (a.kind === "pron" && (b.kind === "neg" || b.kind === "copula")) return true;
    if (a.kind === "neg" && (b.kind === "copula" || b.kind === "art" || b.kind === "adv")) return true;
    if (a.kind === "copula" && (b.kind === "adv" || b.kind === "art" || b.kind === "neg")) return true;
    if ((a.kind === "prep" || a.kind === "conj") && (b.kind === "art" || b.kind === "pron")) return true;
    return false;
  }

  function validatePhrase(items) {
    const cards = items.filter((it) => it.type === "card").map((it) => it.card);
    const verbFlags = new Map();
    const empty = { valid: false, reason: "", warning: "", canAutoFix: false, structure: "none", usedConn: false, verbFlags, agreementCount: 0, mismatchedSeqs: new Set() };
    if (cards.length === 0) return empty;
    if (cards.length === 1) {
      const pos = getPos(cards[0]);
      if (cards[0].suit === "slang" && (pos === "expr" || pos === "adv")) return { ...empty, valid: true, structure: "exclam" };
      return { ...empty, reason: "Add at least 1 more card to build a Spanish phrase." };
    }
    const first = items[0], last = items[items.length - 1];
    if (first.type === "conn" && ["conj", "copula"].includes(first.conn.kind)) return { ...empty, reason: `Don't start a phrase with "${first.conn.es}".`, canAutoFix: true };
    if (last.type === "conn") return { ...empty, reason: `Add a word after "${last.conn.es}" (or tap it to remove).`, canAutoFix: false };

    for (let i = 0; i < items.length - 1; i++) {
      const cur = items[i], nxt = items[i + 1];
      if (cur.type === "conn" && nxt.type === "conn" && !isAllowedConnPair(cur.conn, nxt.conn)) return { ...empty, reason: `Can't stack "${cur.conn.es}" + "${nxt.conn.es}".`, canAutoFix: true };
      if (cur.type === "conn" && cur.conn.kind === "art" && nxt.type === "card" && getPos(nxt.card) !== "noun") return { ...empty, reason: `Article "${cur.conn.label}" goes before a Noun.`, canAutoFix: true };
    }

    let activeSubject = null, hasNounBeforeVerb = false, firstWarning = "", agreementCount = 0;
    const mismatchedSeqs = new Set();

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.type === "conn") {
        if (it.conn.kind === "pron") { activeSubject = { person: it.conn.person, isPron: true }; hasNounBeforeVerb = true; }
        else if (it.conn.kind === "conj") { activeSubject = null; }
        continue;
      }
      const pos = getPos(it.card);
      if (pos === "verb" && activeSubject) {
        const conj = it.conj || "inf";
        if (activeSubject.isPron && conj === "inf") {
          verbFlags.set(it.seqIndex, "err");
          return { ...empty, reason: `Tap "${it.card.word}" to conjugate it for the pronoun.`, canAutoFix: true, verbFlags };
        }
        if (conj !== "inf") {
          if (conj === activeSubject.person) { verbFlags.set(it.seqIndex, "ok"); agreementCount++; }
          else {
            verbFlags.set(it.seqIndex, "warn");
            mismatchedSeqs.add(it.seqIndex);
            if (!firstWarning) firstWarning = `Tap "${it.card.word}" to match subject (${CONJ_LABELS[activeSubject.person]}) for +12 Chips & +1 Mult.`;
          }
        }
      }
      if (pos === "noun") {
        hasNounBeforeVerb = true;
        if (!activeSubject) activeSubject = { person: guessNumber(it.card) === "p" ? "ellos" : "el", isPron: false };
      }
      let j = i + 1, hasBridge = false;
      while (j < items.length && items[j].type === "conn") {
        if (["conj", "prep", "copula"].includes(items[j].conn.kind)) hasBridge = true;
        j++;
      }
      if (j < items.length && !hasBridge) {
        const nextPos = getPos(items[j].card);
        if (pos === "adj" && nextPos === "noun") return { ...empty, reason: `Spanish order: put Adjective after Noun (${items[j].card.word} ${it.card.word}).`, canAutoFix: true };
        if (pos === "adj" && nextPos === "verb" && !hasNounBeforeVerb) return { ...empty, reason: "Place Verb before Adjective, or start with a Noun.", canAutoFix: true };
      }
    }

    const posList = cards.map(getPos);
    const hasNoun = posList.includes("noun"), hasVerb = posList.includes("verb"), hasAdj = posList.includes("adj");
    const hasPron = items.some((it) => it.type === "conn" && it.conn.kind === "pron");
    const hasCopula = items.some((it) => it.type === "conn" && it.conn.kind === "copula");
    const hasAnyConn = items.some((it) => it.type === "conn");
    const allSamePos = new Set(posList).size === 1;

    let structure = "phrase";
    if (((hasNoun || hasPron) && hasVerb && (hasAdj || cards.length >= 3)) || ((hasNoun || hasPron) && hasCopula && hasAdj)) structure = "sentence";
    else if (allSamePos && cards.length >= 3) structure = "series";

    return { valid: true, reason: "", warning: firstWarning, canAutoFix: Boolean(firstWarning), structure, usedConn: hasAnyConn, verbFlags, agreementCount, mismatchedSeqs };
  }

  function buildSpanishAndEnglish(items, overrideCards = null) {
    if (!items.length) return { es: "", en: "", rendered: [] };
    const effectiveItems = items.map((it) => (it.type === "card" && overrideCards && overrideCards.has(it.card.uid) ? { ...it, card: overrideCards.get(it.card.uid) } : it));
    const cards = effectiveItems.filter((it) => it.type === "card").map((it) => it.card);
    const allSamePosNoConn = cards.length >= 2 && effectiveItems.every((it) => it.type === "card") && new Set(cards.map(getPos)).size === 1;

    let activeGender = "m", activeNumber = "s", activePerson = "el";
    const rendered = [];

    for (let i = 0; i < effectiveItems.length; i++) {
      const it = effectiveItems[i];
      if (it.type === "conn") {
        let nextGender = "m", nextNumber = "s";
        for (let k = i + 1; k < effectiveItems.length; k++) {
          if (effectiveItems[k].type === "card") { nextGender = guessGender(effectiveItems[k].card); nextNumber = guessNumber(effectiveItems[k].card); break; }
        }
        let esWord = it.conn.es, enWord = it.conn.en;
        if (it.conn.kind === "pron") { activePerson = it.conn.person; activeGender = it.conn.gender; activeNumber = it.conn.number; }
        else if (it.conn.id === "el") { esWord = nextNumber === "p" ? (nextGender === "f" ? "las" : "los") : (nextGender === "f" ? "la" : "el"); }
        else if (it.conn.id === "un") { esWord = nextNumber === "p" ? (nextGender === "f" ? "unas" : "unos") : (nextGender === "f" ? "una" : "un"); }
        else if (it.conn.kind === "copula") { esWord = COPULA_FORMS[it.conn.id][activePerson] || it.conn.es; enWord = COPULA_EN[activePerson] || "is"; }
        else if (it.conn.kind === "neg") {
          const nxt = effectiveItems[i + 1];
          enWord = nxt && nxt.type === "card" && getPos(nxt.card) === "verb" ? "don't" : "not";
        } else if (it.conn.kind === "conj") { activePerson = "el"; }
        rendered.push({ type: "conn", es: esWord, en: enWord, conn: it.conn, seqIndex: it.seqIndex });
        continue;
      }

      const c = it.card, pos = getPos(c), conjForm = it.conj || "inf";
      let esWord = c.word, enWord = c.meaning || c.word;
      if (pos === "noun") { activeGender = guessGender(c); activeNumber = guessNumber(c); activePerson = activeNumber === "p" ? "ellos" : "el"; }
      else if (pos === "verb") {
        esWord = conjugateVerb(c, conjForm);
        if (conjForm !== "inf") { const base = enWord.replace(/^to\s+/i, ""); enWord = conjForm === "el" && c.en3 ? c.en3 : base; }
      } else if (pos === "adj") { esWord = inflectAdj(c, activeGender, activeNumber); }
      rendered.push({ type: "card", es: esWord, en: enWord, card: c, conj: conjForm, seqIndex: it.seqIndex });
    }

    if (allSamePosNoConn) {
      const esWords = rendered.map((r) => r.es), enWords = rendered.map((r) => r.en);
      const esStr = esWords.length === 2 ? `${esWords[0]} y ${esWords[1]}` : `${esWords.slice(0, -1).join(", ")} y ${esWords[esWords.length - 1]}`;
      const enStr = enWords.length === 2 ? `${enWords[0]} and ${enWords[1]}` : `${enWords.slice(0, -1).join(", ")}, and ${enWords[enWords.length - 1]}`;
      return { es: `${capitalize(esStr)}.`, en: `${capitalize(enStr)}.`, rendered };
    }

    const esParts = [];
    for (let i = 0; i < rendered.length; i++) {
      const cur = rendered[i], nxt = rendered[i + 1];
      if (cur.type === "conn" && cur.es === "de" && nxt && nxt.type === "conn" && nxt.es === "el") { esParts.push("del"); i++; }
      else esParts.push(cur.es);
    }

    const enList = [];
    for (let i = 0; i < rendered.length; i++) {
      const cur = rendered[i], nxt = rendered[i + 1];
      if (cur.type === "card" && getPos(cur.card) === "noun" && nxt && nxt.type === "card" && getPos(nxt.card) === "adj") { enList.push(`${nxt.en} ${cur.en}`); i++; }
      else enList.push(cur.en);
    }

    const isExclam = cards.length === 1 && cards[0].suit === "slang";
    return { es: isExclam ? `¡${capitalize(esParts.join(" "))}!` : `${capitalize(esParts.join(" "))}.`, en: isExclam ? `${capitalize(enList.join(" "))}!` : `${capitalize(enList.join(" "))}.`, rendered };
  }

  function capitalize(str) { return str ? str.charAt(0).toUpperCase() + str.slice(1) : ""; }

  function evaluatePoker(cards, bossRule) {
    const n = cards.length;
    if (n === 0) return { name: "BUILD A SPANISH PHRASE", key: "none", baseChips: 0, baseMult: 0, usedWild: false, allSlang: false };
    const countsMap = {};
    for (const c of cards) countsMap[c.tier] = (countsMap[c.tier] || 0) + 1;
    const counts = Object.values(countsMap).sort((a, b) => b - a);
    const uniqueTiers = Object.keys(countsMap).map(Number).sort((a, b) => a - b);
    const isStraight = n === 5 && uniqueTiers.length === 5 && uniqueTiers[4] - uniqueTiers[0] === 4;
    const slangWild = bossRule !== "no_slang";
    const nonSlangSuits = new Set(cards.filter((c) => c.suit !== "slang").map((c) => c.suit));
    const allSlang = n === 5 && nonSlangSuits.size === 0;
    const isFlush = n === 5 && (allSlang || (slangWild && nonSlangSuits.size === 1) || (!slangWild && new Set(cards.map((c) => c.suit)).size === 1));
    const usedWild = isFlush && !allSlang && slangWild && cards.some((c) => c.suit === "slang");

    let name = "HIGH PHRASE", key = "high", baseChips = 8, baseMult = 1;
    if (isStraight && isFlush) { name = allSlang ? "MODISMO ROYALE" : "STRAIGHT FLUSH"; key = "straight_flush"; baseChips = allSlang ? 130 : 105; baseMult = allSlang ? 9 : 8; }
    else if (counts[0] >= 4) { name = "FOUR OF A KIND"; key = "quads"; baseChips = 65; baseMult = 7; }
    else if (counts[0] === 3 && counts[1] === 2) { name = "FULL HOUSE"; key = "full_house"; baseChips = 48; baseMult = 5; }
    else if (isFlush) { name = allSlang ? "SLANG FLUSH" : "FLUSH"; key = "flush"; baseChips = allSlang ? 60 : 40; baseMult = allSlang ? 5 : 4; }
    else if (isStraight) { name = "STRAIGHT"; key = "straight"; baseChips = 38; baseMult = 4; }
    else if (counts[0] === 3) { name = "THREE OF A KIND"; key = "trips"; baseChips = 32; baseMult = 3; }
    else if (counts[0] === 2 && counts[1] === 2) { name = "TWO PAIR"; key = "two_pair"; baseChips = 24; baseMult = 2; }
    else if (counts[0] === 2) { name = "PAIR"; key = "pair"; baseChips = 14; baseMult = 2; }
    return { name, key, baseChips, baseMult, usedWild, allSlang };
  }

  function calculateHandScore(items, bossRule) {
    const cards = items.filter((it) => it.type === "card").map((it) => it.card);
    const validation = validatePhrase(items);
    const evalRes = evaluatePoker(cards, bossRule);
    const phrase = buildSpanishAndEnglish(items);
    if (cards.length === 0) return { evalRes, validation, phrase, chips: 0, mult: 0, glassFactor: 1, tags: [], regionalBonus: null };

    let chips = evalRes.baseChips, mult = evalRes.baseMult, glassFactor = 1;
    const tags = [];
    if (evalRes.usedWild) tags.push({ text: "WILD FLUSH", cls: "gold" });

    if (validation.valid) {
      if (validation.structure === "sentence") {
        chips += 45; mult += 3; tags.push({ text: "ORACIÓN +45/+3", cls: "" });
        if (hasImplant("sintax_mod")) { chips += 40; mult += 2; tags.push({ text: "CORTEX +40/+2", cls: "gold" }); }
      } else if (validation.structure === "phrase") { chips += 15; mult += 1; tags.push({ text: "FRASE +15/+1", cls: "" }); }
      if (validation.usedConn) { chips += 15; mult += 1; tags.push({ text: "CONECTOR +15/+1", cls: "cyan" }); }
    }

    const validConjCount = items.filter((it) => it.type === "card" && getPos(it.card) === "verb" && it.conj && it.conj !== "inf" && !validation.mismatchedSeqs.has(it.seqIndex)).length;
    if (validConjCount > 0) { const cBonus = validConjCount * 12; chips += cBonus; tags.push({ text: `CONJ +${cBonus}`, cls: "cyan" }); }
    if (validation.agreementCount > 0) { mult += validation.agreementCount; tags.push({ text: `AGREE +${validation.agreementCount}M`, cls: "" }); }

    let regionalBonus = null;
    if (bossRule !== "no_slang") {
      const regCounts = {};
      for (const c of cards) if (c.suit === "slang" && c.region) regCounts[c.region] = (regCounts[c.region] || 0) + 1;
      let bestReg = null, bestCount = 0;
      for (const [reg, cnt] of Object.entries(regCounts)) if (cnt >= 2 && cnt > bestCount) { bestReg = reg; bestCount = cnt; }
      if (bestReg) {
        const meta = REGION_META[bestReg], rChips = 30 * (bestCount - 1), rMult = 2 * (bestCount - 1);
        chips += rChips; mult += rMult; regionalBonus = { region: bestReg, count: bestCount, meta };
        tags.push({ text: `${meta.flag} ${meta.code} VIBE +${rChips}/+${rMult}`, cls: "gold" });
        if (hasImplant("regional_amp")) { chips += 45; mult += 3; tags.push({ text: "SIGNAL +45/+3", cls: "gold" }); }
      }
    }

    if (hasImplant("pair_bot") && ["pair", "two_pair", "full_house", "quads"].includes(evalRes.key)) { mult += 4; tags.push({ text: "ECHO +4M", cls: "gold" }); }

    for (const c of cards) {
      let cardChips = TIER_CHIPS[c.tier] || 10;
      if (bossRule === "heavy_filter" && c.tier <= 2) cardChips = Math.floor(cardChips / 2);
      chips += cardChips;
      if (c.suit === "slang" && bossRule !== "no_slang") { mult += 1; if (hasImplant("callejero")) mult += 3; }
      if (c.suit === "verb" && hasImplant("verb_drive")) chips += 24;
      if (c.suit === "noun" && hasImplant("noun_cache")) { chips += 20; mult += 1; }
      if (c.suit === "adj" && hasImplant("adj_prism")) mult += 2;
      if (c.tier >= 4 && hasImplant("hard_mode")) chips += 32;
      if (c.tier <= 2 && hasImplant("easy_burst")) mult += 3;
      if (c.mod === "holo") chips += 35;
      if (c.mod === "neon") mult += 4;
      if (c.mod === "glass") glassFactor *= 1.5;
    }

    if (glassFactor > 1) tags.push({ text: `GLASS ×${glassFactor.toFixed(2).replace(/\.00$/, "")}`, cls: "gold" });
    return { evalRes, validation, phrase, chips, mult, glassFactor, tags, regionalBonus };
  }

  function drawCardMatching(predicate) {
    let idx = state.drawPile.findIndex(predicate);
    if (idx === -1 && state.discardPile.length > 0) {
      state.drawPile = shuffle([...state.discardPile, ...state.drawPile]);
      state.discardPile = [];
      idx = state.drawPile.findIndex(predicate);
    }
    return idx !== -1 ? state.drawPile.splice(idx, 1)[0] : null;
  }

  function drawToFull() {
    const mins = { noun: 2, verb: 2, adj: 2 };
    for (const suit of ["noun", "verb", "adj"]) {
      while (state.hand.length < MAX_HAND_SIZE && state.hand.filter((c) => c.suit === suit).length < mins[suit]) {
        const card = drawCardMatching((c) => c.suit === suit);
        if (!card) break;
        state.hand.push(card);
      }
    }
    while (state.hand.length < MAX_HAND_SIZE) {
      if (state.drawPile.length === 0) {
        if (state.discardPile.length === 0) break;
        state.drawPile = shuffle(state.discardPile);
        state.discardPile = [];
      }
      const next = state.drawPile.pop();
      if (!next) break;
      state.hand.push(next);
    }
  }

  function startNewRun() {
    if (!bootReady) return;
    ensureAudio(); sfx.execute();
    uidCounter = 1; runCounter++;
    const deck = sampleRunDeck(selectedDiff);
    state = { difficulty: selectedDiff, deck, drawPile: [], hand: [], discardPile: [], sequence: [], implants: [], credits: 4, nodeIndex: 0, nodeScore: 0, totalScore: 0, handsLeft: 4, discardsLeft: 3, seenWords: new Set(), correctCount: 0, decodedCount: 0, sortMode: "suit", endless: false };
    $("title-screen").classList.remove("active");
    $("end-overlay").classList.add("hidden");
    $("game-screen").classList.add("active");
    renderConnectorTray();
    startNode(0);
    warmDeckMeanings(runCounter);
  }

  function startNode(idx) {
    state.nodeIndex = idx; state.nodeScore = 0; state.handsLeft = 4; state.discardsLeft = 3 + (hasImplant("extra_disc") ? 1 : 0);
    state.sequence = []; state.drawPile = shuffle(state.deck); state.discardPile = []; state.hand = [];
    drawToFull(); sortHand(state.sortMode, false); animateDeal = true; renderGame(); animateDeal = false;
    const cfg = getNodeConfig(idx);
    if (cfg.bossRule !== "none") showToast(cfg.bossLabel);
  }

  function sortHand(mode, playSound = true) {
    state.sortMode = mode;
    if (playSound) sfx.select();
    state.hand.sort((a, b) => {
      if (mode === "suit") { const diff = SUIT_META[a.suit].order - SUIT_META[b.suit].order; return diff !== 0 ? diff : a.tier - b.tier; }
      const diff = a.tier - b.tier; return diff !== 0 ? diff : SUIT_META[a.suit].order - SUIT_META[b.suit].order;
    });
    renderHand();
  }

  function renderConnectorTray() {
    const tray = $("connector-tray"); tray.innerHTML = "";
    for (const conn of CONNECTORS) {
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "conn-pill"; btn.textContent = `+ ${conn.label}`; btn.title = `Insert "${conn.label}" (${conn.en})`;
      btn.addEventListener("click", () => addConnector(conn.id));
      tray.appendChild(btn);
    }
  }

  function renderGame() {
    const cfg = getNodeConfig(state.nodeIndex);
    const totalLabel = state.endless ? `${state.nodeIndex + 1}` : `${state.nodeIndex + 1}/${BASE_NODES.length}`;
    $("hud-node").textContent = `NODE ${totalLabel}`; $("hud-node-name").textContent = cfg.name;
    const bossEl = $("hud-boss-badge");
    if (cfg.bossRule !== "none") { bossEl.textContent = cfg.bossLabel; bossEl.classList.remove("hidden"); } else { bossEl.classList.add("hidden"); }
    $("hud-credits").textContent = state.credits; $("hud-score-text").textContent = state.nodeScore.toLocaleString(); $("hud-target-text").textContent = cfg.target.toLocaleString();
    $("hud-hands").textContent = state.handsLeft; $("hud-discards").textContent = state.discardsLeft;
    $("hud-hp-fill").style.width = `${Math.min(100, Math.round((state.nodeScore / cfg.target) * 100))}%`;
    $("deck-count").textContent = state.drawPile.length; $("discard-count").textContent = state.discardPile.length;
    const impBar = $("implants-bar"); impBar.innerHTML = "";
    for (const imp of state.implants) {
      const chip = document.createElement("span"); chip.className = "implant-chip"; chip.textContent = imp.name; chip.title = imp.desc;
      chip.addEventListener("click", () => showToast(`${imp.name}: ${imp.desc}`));
      impBar.appendChild(chip);
    }
    renderHand(); renderPreview(false);
  }

  function renderHand() {
    const grid = $("hand-grid"); grid.innerHTML = "";
    const selectedOrder = state.sequence.filter((s) => s.type === "card").map((s) => s.uid);
    state.hand.forEach((card, idx) => {
      const selIdx = selectedOrder.indexOf(card.uid), isSelected = selIdx !== -1, meta = SUIT_META[card.suit];
      const el = document.createElement("button"); el.type = "button"; el.className = "card";
      if (animateDeal) { el.classList.add("deal-in"); el.style.animationDelay = `${idx * 38}ms`; }
      if (isSelected) el.classList.add("selected");
      if (card.mod) el.classList.add(`mod-${card.mod}`);
      el.dataset.suit = card.suit;
      const orderBadge = isSelected ? `<span class="card-order">${selIdx + 1}</span>` : "";
      const modPill = card.mod ? `<span class="card-mod-pill mod-${card.mod}-text">${MOD_META[card.mod].label}</span>` : "";
      let pips = ""; for (let p = 1; p <= 5; p++) pips += `<span class="tier-pip ${p <= card.tier ? "on" : ""}"></span>`;
      const bottomLabel = card.suit === "slang" && card.region && REGION_META[card.region]
        ? `<span class="region-tag">${REGION_META[card.region].flag} ${card.region} · ${POS_SHORT[card.pos || "noun"] || "NOUN"}</span>`
        : `<span>${meta.short}</span>`;
      el.innerHTML = `${orderBadge}<div class="card-top"><span class="card-suit-icon">${meta.icon}</span><div class="tier-wrap"><div class="tier-pips">${pips}</div><span class="card-rank">T${card.tier}</span></div></div><div class="card-word">${card.word}</div><div class="card-bottom">${modPill}${bottomLabel}</div>`;
      el.addEventListener("click", () => toggleCard(card.uid));
      grid.appendChild(el);
    });
  }

  function renderPreview(animatePop = true) {
    const cfg = getNodeConfig(state.nodeIndex), items = resolveSequenceItems(state.sequence);
    const cards = items.filter((it) => it.type === "card").map((it) => it.card);
    const calc = calculateHandScore(items, cfg.bossRule);
    $("hand-name").textContent = calc.evalRes.name; $("hand-chips").textContent = calc.chips;
    $("hand-mult").textContent = calc.glassFactor > 1 ? `${(calc.mult * calc.glassFactor).toFixed(1).replace(/\.0$/, "")}` : `${calc.mult}`;
    if (animatePop && cards.length > 0) { popEl($("hand-chips")); popEl($("hand-mult")); }

    const strip = $("phrase-preview"); strip.innerHTML = ""; strip.classList.remove("empty", "valid", "invalid");
    if (items.length === 0) { strip.classList.add("empty"); strip.innerHTML = `<span class="phrase-placeholder">Tap cards &amp; connectors below to compose…</span>`; }
    else {
      strip.classList.add(calc.validation.valid ? "valid" : "invalid");
      for (const tok of calc.phrase.rendered) {
        const pill = document.createElement("button"); pill.type = "button";
        pill.className = `phrase-token ${tok.type === "card" ? `tok-${tok.card.suit}` : "tok-conn"}`;
        if (tok.type === "card" && getPos(tok.card) === "verb") {
          const flag = calc.validation.verbFlags.get(tok.seqIndex);
          if (flag === "warn") pill.classList.add("warn-mismatch");
          if (flag === "err") pill.classList.add("err-required");
          pill.innerHTML = `${tok.es} <span class="conj-badge">${CONJ_LABELS[tok.conj || "inf"]}</span>`;
          pill.title = "Tap to cycle verb conjugation (inf → yo → tú → él → nos → ellos)";
          pill.addEventListener("click", () => cycleVerbConjugation(tok.seqIndex));
        } else if (tok.type === "conn") {
          pill.textContent = tok.es; pill.title = "Tap to remove connector";
          pill.addEventListener("click", () => removeSequenceIndex(tok.seqIndex));
        } else { pill.textContent = tok.es; pill.title = "Tap the card in your hand to deselect"; }
        strip.appendChild(pill);
      }
    }

    const statusRow = $("phrase-status-row"), statusText = $("phrase-status"), fixBtn = $("btn-fix-order");
    if (items.length === 0) statusRow.classList.add("hidden");
    else if (!calc.validation.valid) { statusRow.classList.remove("hidden"); statusText.className = "phrase-status"; statusText.textContent = calc.validation.reason; fixBtn.classList.toggle("hidden", !calc.validation.canAutoFix); }
    else if (calc.validation.warning) { statusRow.classList.remove("hidden"); statusText.className = "phrase-status warn"; statusText.textContent = `⚠ ${calc.validation.warning}`; fixBtn.classList.toggle("hidden", !calc.validation.canAutoFix); }
    else { statusRow.classList.remove("hidden"); statusText.className = "phrase-status ok"; statusText.textContent = `✓ ${calc.phrase.es}`; fixBtn.classList.add("hidden"); }

    const tagsEl = $("hand-tags"); tagsEl.innerHTML = "";
    for (const tag of calc.tags) { const span = document.createElement("span"); span.className = `tag-pill ${tag.cls}`; span.textContent = tag.text; tagsEl.appendChild(span); }
    $("execute-count").textContent = cards.length;
    $("btn-execute").disabled = busyMT || cards.length === 0 || !calc.validation.valid || state.handsLeft <= 0;
    $("btn-discard").disabled = busyMT || cards.length === 0 || state.discardsLeft <= 0;
  }

  function toggleCard(uid) {
    const idx = state.sequence.findIndex((s) => s.type === "card" && s.uid === uid);
    if (idx !== -1) { state.sequence.splice(idx, 1); sfx.unselect(); }
    else {
      if (state.sequence.filter((s) => s.type === "card").length >= MAX_SELECT) { showToast("Max 5 cards per hand"); return; }
      state.sequence.push({ type: "card", uid, conj: "inf" }); sfx.select();
    }
    renderHand(); renderPreview(true);
  }

  function addConnector(id) {
    if (state.sequence.filter((s) => s.type === "conn").length >= MAX_CONNS) { showToast("Max 6 connectors per phrase"); return; }
    state.sequence.push({ type: "conn", id }); sfx.conn(); renderPreview(false);
  }

  function removeSequenceIndex(seqIndex) {
    if (seqIndex < 0 || seqIndex >= state.sequence.length) return;
    state.sequence.splice(seqIndex, 1); sfx.unselect(); renderHand(); renderPreview(false);
  }

  function cycleVerbConjugation(seqIndex) {
    const entry = state.sequence[seqIndex];
    if (!entry || entry.type !== "card") return;
    const cur = entry.conj || "inf";
    entry.conj = CONJ_CYCLE[(CONJ_CYCLE.indexOf(cur) + 1) % CONJ_CYCLE.length];
    sfx.conn(); renderPreview(true);
  }

  function autoFixOrder() {
    const cards = getSelectedCards(); if (!cards.length) return;
    const existingPron = state.sequence.find((s) => s.type === "conn" && getConnDef(s.id)?.kind === "pron");
    const hasNeg = state.sequence.some((s) => s.type === "conn" && s.id === "no");
    const nouns = cards.filter((c) => getPos(c) === "noun");
    const verbs = cards.filter((c) => getPos(c) === "verb");
    const adjs = cards.filter((c) => getPos(c) === "adj");
    const advs = cards.filter((c) => getPos(c) === "adv");
    const exprs = cards.filter((c) => getPos(c) === "expr");
    const nextSeq = [];
    let subjectPerson = "el";
    if (existingPron) { const def = getConnDef(existingPron.id); nextSeq.push({ type: "conn", id: existingPron.id }); subjectPerson = def.person; }
    else if (nouns.length) { nextSeq.push({ type: "conn", id: "el" }); nextSeq.push({ type: "card", uid: nouns[0].uid, conj: "inf" }); subjectPerson = guessNumber(nouns[0]) === "p" ? "ellos" : "el"; }
    if (hasNeg) nextSeq.push({ type: "conn", id: "no" });
    if (verbs.length) {
      for (let i = 0; i < verbs.length; i++) { if (i > 0) nextSeq.push({ type: "conn", id: "y" }); nextSeq.push({ type: "card", uid: verbs[i].uid, conj: subjectPerson }); }
    }
    const startNoun = existingPron ? 0 : 1;
    for (let i = startNoun; i < nouns.length; i++) {
      if (i === startNoun && verbs.length) nextSeq.push({ type: "conn", id: "el" });
      else if (nextSeq.length) nextSeq.push({ type: "conn", id: "y" });
      nextSeq.push({ type: "card", uid: nouns[i].uid, conj: "inf" });
    }
    if (adjs.length) {
      if ((existingPron || nouns.length) && !verbs.length) nextSeq.push({ type: "conn", id: "es" });
      for (let i = 0; i < adjs.length; i++) { if (i > 0) nextSeq.push({ type: "conn", id: "y" }); nextSeq.push({ type: "card", uid: adjs[i].uid, conj: "inf" }); }
    }
    for (const a of advs) nextSeq.push({ type: "card", uid: a.uid, conj: "inf" });
    for (const e of exprs) nextSeq.push({ type: "card", uid: e.uid, conj: "inf" });
    state.sequence = nextSeq; sfx.select(); renderHand(); renderPreview(true); showToast("Phrase fixed & conjugated!");
  }

  function clearSelection() { if (!state.sequence.length) return; state.sequence = []; sfx.unselect(); renderHand(); renderPreview(false); }

  function discardSelected() {
    const selectedCards = getSelectedCards(); if (!selectedCards.length || state.discardsLeft <= 0) return;
    sfx.discard(); state.discardsLeft--;
    const toRemove = new Set(selectedCards.map((c) => c.uid)), kept = [];
    for (const c of state.hand) { if (toRemove.has(c.uid)) state.discardPile.push(c); else kept.push(c); }
    state.hand = kept; state.sequence = []; drawToFull(); sortHand(state.sortMode, false); animateDeal = true; renderGame(); animateDeal = false;
  }

  async function openModePicker() {
    if (busyMT) return;
    const items = resolveSequenceItems(state.sequence), cfg = getNodeConfig(state.nodeIndex), calc = calculateHandScore(items, cfg.bossRule);
    if (!calc.validation.valid || state.handsLeft <= 0) { shakeEl($("phrase-preview")); return; }
    sfx.execute(); busyMT = true;
    const execBtn = $("btn-execute"); execBtn.disabled = true; execBtn.textContent = "TRANSLATING…";
    const cards = items.filter((it) => it.type === "card").map((it) => it.card);
    for (const c of cards) await ensureCardMeaning(c);
    const freshPhrase = buildSpanishAndEnglish(items);
    const translator = window.PalabratroTranslator, usedNeural = Boolean(translator && translator.isReady());
    const finalEn = usedNeural ? await translator.translate(freshPhrase.es, freshPhrase.en) : freshPhrase.en;
    calc.phrase = { ...freshPhrase, en: finalEn, usedNeural };
    pendingExecution = { items, cards, calc, cfg };
    busyMT = false; execBtn.innerHTML = `EXECUTE (<span id="execute-count">${cards.length}</span>/5)`; renderPreview(false);
    $("mode-phrase-text").textContent = calc.phrase.es;
    const badge = $("mode-engine-badge"); badge.textContent = usedNeural ? "NEURAL MT ACTIVE" : "LOCAL ENGINE"; badge.className = `terminal-pill ${usedNeural ? "" : "amber"}`;
    setModeButtonsBusy(false); $("mode-overlay").classList.remove("hidden");
  }

  function setModeButtonsBusy(busy) { ["btn-mode-sentence", "btn-mode-words", "btn-mode-both", "btn-mode-cancel"].forEach((id) => { $(id).disabled = busy; }); }

  async function buildSentenceChoicesAsync(items, cards, correctEn) {
    const translator = window.PalabratroTranslator, useNeural = Boolean(translator && translator.isReady());
    const knownPool = [...ALL_WORDS, ...state.deck.filter((c) => c.meaning && c.meaning.trim())];
    const options = new Set([correctEn]); let guard = 0;
    while (options.size < 4 && guard < 18) {
      guard++; const overrides = new Map();
      const targets = shuffle(cards).slice(0, Math.min(cards.length, Math.random() < 0.65 ? 1 : 2));
      for (const t of targets) {
        const alts = knownPool.filter((w) => w.suit === t.suit && w.word !== t.word && w.meaning !== t.meaning);
        const pick = alts[Math.floor(Math.random() * alts.length)];
        if (pick) overrides.set(t.uid, { ...pick, uid: t.uid });
      }
      if (!overrides.size) continue;
      const mutated = buildSpanishAndEnglish(items, overrides);
      const candidate = useNeural ? await translator.translate(mutated.es, mutated.en) : mutated.en;
      if (candidate && candidate.toLowerCase() !== correctEn.toLowerCase()) options.add(candidate);
    }
    while (options.size < 4) {
      const overrides = new Map();
      for (const t of cards) {
        const alts = ALL_WORDS.filter((w) => w.suit === t.suit && w.meaning !== t.meaning);
        const pick = alts[Math.floor(Math.random() * alts.length)];
        if (pick) overrides.set(t.uid, { ...pick, uid: t.uid });
      }
      const fallbackEn = buildSpanishAndEnglish(items, overrides).en;
      if (!options.has(fallbackEn)) options.add(fallbackEn); else break;
    }
    return shuffle(Array.from(options));
  }

  async function startDecodeRush(mode) {
    if (!pendingExecution || busyMT) return;
    busyMT = true; setModeButtonsBusy(true);
    const { items, cards, calc, cfg } = pendingExecution;
    let sentenceChoices = null;
    if (mode === "sentence" || mode === "both") sentenceChoices = await buildSentenceChoicesAsync(items, cards, calc.phrase.en);
    pendingExecution = null; busyMT = false; setModeButtonsBusy(false); $("mode-overlay").classList.add("hidden");
    const queue = [];
    if (mode === "words" || mode === "both") for (const c of cards) queue.push({ kind: "word", card: c });
    if (mode === "sentence" || mode === "both") queue.push({ kind: "sentence", items, cards, phrase: calc.phrase, choices: sentenceChoices });
    let totalTime = mode === "sentence" ? 6.8 : mode === "words" ? 3.8 + cards.length * 1.35 : 6.8 + cards.length * 1.35;
    if (hasImplant("reflex_cpu")) totalTime += 2.5;
    if (cfg.bossRule === "time_crunch") totalTime = Math.max(3.5, totalTime - 2.0);
    decodeState = { mode, items, cards, calc, queue, index: 0, wordResults: [], sentenceOk: null, wordCorrect: 0, streak: 0, totalTime, timeLeft: totalTime, timerId: null, busy: false, lastTick: performance.now() };
    $("decode-overlay").querySelector(".modal").classList.remove("urgent"); $("decode-overlay").classList.remove("hidden");
    showDecodePrompt(); decodeState.timerId = setInterval(tickDecodeTimer, 50);
  }

  function computeDecodeMult(d) {
    let m = 1.0; const reflexBonus = hasImplant("reflex_cpu") ? 0.5 : 0;
    if (d.mode === "sentence") { if (d.sentenceOk) m += 0.55 + reflexBonus; }
    else if (d.mode === "words") { m += d.wordCorrect * 0.3; if (d.wordCorrect === d.cards.length && d.cards.length > 0) m += 0.5 + reflexBonus; }
    else { m += d.wordCorrect * 0.3; if (d.wordCorrect === d.cards.length && d.cards.length > 0) m += 0.5; if (d.sentenceOk) m += 0.8 + reflexBonus; }
    if (d.timeLeft > 0 && (d.wordCorrect > 0 || d.sentenceOk === true)) m += Math.min(0.35, (d.timeLeft / d.totalTime) * 0.35);
    return Math.round(m * 100) / 100;
  }

  function tickDecodeTimer() {
    const d = decodeState; if (!d) return;
    const now = performance.now(), dt = (now - d.lastTick) / 1000; d.lastTick = now; d.timeLeft = Math.max(0, d.timeLeft - dt);
    const pct = (d.timeLeft / d.totalTime) * 100;
    $("decode-timer-fill").style.width = `${pct}%`; $("decode-timer-text").textContent = `${d.timeLeft.toFixed(1)}s`;
    $("decode-overlay").querySelector(".modal").classList.toggle("urgent", pct < 30);
    if (d.timeLeft <= 0) {
      while (d.index < d.queue.length) {
        const q = d.queue[d.index];
        if (q.kind === "word") { d.wordResults.push({ card: q.card, ok: false }); state.seenWords.add(q.card.word); state.decodedCount++; }
        else { d.sentenceOk = false; for (const c of d.cards) state.seenWords.add(c.word); state.decodedCount++; }
        d.index++;
      }
      finishDecode();
    }
  }

  function buildWordChoices(card) {
    const pool = [...ALL_WORDS, ...state.deck.filter((w) => w.meaning && w.meaning.trim())].filter((w) => w.suit === card.suit && w.word !== card.word && w.meaning && w.meaning.toLowerCase() !== card.meaning.toLowerCase());
    return shuffle([card.meaning, ...shuffle(Array.from(new Set(pool.map((w) => w.meaning)))).slice(0, 3)]);
  }

  function showDecodePrompt() {
    const d = decodeState; if (!d) return;
    const q = d.queue[d.index];
    $("decode-progress").textContent = `${d.index + 1} / ${d.queue.length}`; $("decode-streak").textContent = d.streak; $("decode-mult-preview").textContent = `×${computeDecodeMult(d).toFixed(2)}`; $("decode-pop").classList.add("hidden");
    const suitEl = $("decode-card-suit"), choicesWrap = $("decode-choices"); choicesWrap.innerHTML = "";
    if (q.kind === "word") {
      const meta = SUIT_META[q.card.suit]; $("decode-phase-badge").textContent = "DECODE // WORD"; suitEl.className = `badge suit-${q.card.suit}`;
      const regTxt = q.card.region && REGION_META[q.card.region] ? ` · ${REGION_META[q.card.region].flag} ${q.card.region} · ${POS_SHORT[q.card.pos || "noun"]}` : "";
      suitEl.textContent = `${meta.icon} ${meta.label}${regTxt}`; $("decode-word").textContent = q.card.word; $("decode-sub").textContent = `Difficulty Tier ${q.card.tier}`;
      choicesWrap.className = "decode-choices grid-2";
      buildWordChoices(q.card).forEach((meaning, idx) => {
        const btn = document.createElement("button"); btn.type = "button"; btn.className = "choice-btn"; btn.dataset.choiceIndex = String(idx); btn.textContent = meaning;
        btn.addEventListener("click", () => handleDecodeAnswer(btn, meaning === q.card.meaning, q));
        choicesWrap.appendChild(btn);
      });
    } else {
      $("decode-phase-badge").textContent = d.mode === "both" ? "FULL SYNC // SENTENCE" : "DECODE // SENTENCE"; suitEl.className = "badge suit-noun"; suitEl.textContent = "TRANSLATE SENTENCE";
      $("decode-word").textContent = q.phrase.es; $("decode-sub").textContent = "Pick the matching English translation";
      choicesWrap.className = "decode-choices";
      q.choices.forEach((opt, idx) => {
        const btn = document.createElement("button"); btn.type = "button"; btn.className = "choice-btn"; btn.dataset.choiceIndex = String(idx); btn.textContent = opt;
        btn.addEventListener("click", () => handleDecodeAnswer(btn, opt === q.phrase.en, q));
        choicesWrap.appendChild(btn);
      });
    }
  }

  function handleDecodeAnswer(btn, ok, q) {
    const d = decodeState; if (!d || d.busy) return; d.busy = true; state.decodedCount++;
    if (q.kind === "word") { state.seenWords.add(q.card.word); d.wordResults.push({ card: q.card, ok }); if (ok) d.wordCorrect++; }
    else { for (const c of d.cards) state.seenWords.add(c.word); d.sentenceOk = ok; }
    if (ok) {
      d.streak++; state.correctCount++; btn.classList.add("correct"); sfx.correct();
      const pop = $("decode-pop"); pop.textContent = q.kind === "sentence" ? (d.mode === "both" ? "+0.80× SYNC!" : "+0.55×") : "+0.30×"; pop.classList.remove("hidden");
    } else { d.streak = 0; btn.classList.add("wrong"); sfx.wrong(); shakeEl($("decode-overlay").querySelector(".modal")); }
    d.index++;
    setTimeout(() => { if (!decodeState) return; d.busy = false; if (d.index >= d.queue.length) finishDecode(); else showDecodePrompt(); }, ok ? 210 : 350);
  }

  function finishDecode() {
    const d = decodeState; if (!d) return; clearInterval(d.timerId); decodeState = null; $("decode-overlay").classList.add("hidden");
    const decodeMult = computeDecodeMult(d), finalScore = Math.max(0, Math.round(d.calc.chips * d.calc.mult * d.calc.glassFactor * decodeMult));
    state.handsLeft--; state.nodeScore += finalScore; state.totalScore += finalScore; saveRecord(state.totalScore, state.nodeIndex + 1);
    const shattered = [], playedUids = new Set(d.cards.map((c) => c.uid)), keptHand = [];
    for (const c of state.hand) {
      if (!playedUids.has(c.uid)) { keptHand.push(c); continue; }
      if (c.mod === "glass" && Math.random() < 0.25) { shattered.push(c.word); state.deck = state.deck.filter((dc) => dc.uid !== c.uid); }
      else state.discardPile.push(c);
    }
    state.hand = keptHand; state.sequence = []; drawToFull(); sortHand(state.sortMode, false);

    $("result-hand-name").textContent = d.calc.evalRes.name; $("result-phrase-es").textContent = d.calc.phrase.es; $("result-phrase-en").textContent = d.calc.phrase.en;
    $("result-mt-tag").textContent = d.calc.phrase.usedNeural ? "TRANSLATED BY ON-DEVICE NEURAL MT" : "TRANSLATED BY LOCAL GRAMMAR ENGINE";
    const glassTxt = d.calc.glassFactor > 1 ? ` × ${d.calc.glassFactor.toFixed(2).replace(/\.00$/, "")} GLASS` : "";
    const modeLabel = d.mode === "both" ? "Full Sync" : d.mode === "sentence" ? "Sentence Decode" : "Word Decode";
    $("result-breakdown").innerHTML = `<div>${d.calc.chips} Chips × ${d.calc.mult} Mult${glassTxt}</div><div>${modeLabel} → <strong>×${decodeMult.toFixed(2)}</strong></div>`;
    const shatterEl = $("result-shatter"); if (shattered.length) { shatterEl.textContent = `GLASS SHATTERED: ${shattered.join(", ")}`; shatterEl.classList.remove("hidden"); } else shatterEl.classList.add("hidden");
    const factBox = $("result-country-fact");
    if (d.calc.regionalBonus) {
      const meta = d.calc.regionalBonus.meta, fact = meta.facts[Math.floor(Math.random() * meta.facts.length)];
      factBox.innerHTML = `<div class="country-fact-head">${meta.flag} ${meta.name.toUpperCase()} VIBE UNLOCKED</div><p>${fact}</p>`;
      factBox.classList.remove("hidden");
    } else factBox.classList.add("hidden");
    const rev = $("result-cards-review"); rev.innerHTML = "";
    for (const c of d.cards) {
      const wr = d.wordResults.find((r) => r.card.uid === c.uid), ok = wr ? wr.ok : d.sentenceOk === true;
      const regBadge = c.region && REGION_META[c.region] ? ` ${REGION_META[c.region].flag}` : "";
      const row = document.createElement("div"); row.className = `review-row ${ok ? "ok" : "bad"}`;
      row.innerHTML = `<div><strong>${c.word}${regBadge}</strong><small>T${c.tier} · ${c.note}</small></div><div style="text-align:right"><span>${ok ? "✓" : "✗"} ${c.meaning}</span></div>`;
      rev.appendChild(row);
    }
    $("result-overlay").classList.remove("hidden"); animateNumber($("result-total"), finalScore, "+", 480); animateDeal = true; renderGame(); animateDeal = false;
  }

  function closeResultAndAdvance() {
    $("result-overlay").classList.add("hidden"); const cfg = getNodeConfig(state.nodeIndex);
    if (state.nodeScore >= cfg.target) {
      sfx.breach(); const earned = cfg.reward + state.handsLeft; state.credits += earned; saveRecord(state.totalScore, state.nodeIndex + 1);
      if (!state.endless && state.nodeIndex === BASE_NODES.length - 1) showEndScreen(true, earned); else openShop(earned);
      return;
    }
    if (state.handsLeft <= 0) { sfx.fail(); showEndScreen(false, 0); }
  }

  async function rollShopInventory() {
    const maxTier = DIFF_MODES[state.difficulty].maxTier, ownedIds = new Set(state.implants.map((i) => i.id)), ownedWords = new Set(state.deck.map((c) => c.word));
    const aiOnline = window.PalabratroTranslator && window.PalabratroTranslator.isReady();
    const availImplants = shuffle(IMPLANTS_POOL.filter((i) => !ownedIds.has(i.id))).slice(0, 2);
    const cardCandidates = wordBank.filter((w) => w.tier <= maxTier && !ownedWords.has(w.word) && (aiOnline || (w.meaning && w.meaning.trim())));
    const pickedCards = [shuffle(cardCandidates.filter((w) => w.suit === "slang"))[0], shuffle(cardCandidates.filter((w) => w.suit !== "slang"))[0]].filter(Boolean).map((item) => ({ ...item, cost: 3, sold: false }));
    for (const c of pickedCards) await ensureCardMeaning(c);
    shopState = { implants: availImplants.map((item) => ({ ...item, sold: false })), cards: pickedCards, upgradeCost: 4 };
  }

  async function openShop(earned) {
    await rollShopInventory(); $("shop-node-cleared").textContent = `${getNodeConfig(state.nodeIndex).name} BREACHED (+₵${earned})`;
    renderShop(); $("shop-overlay").classList.remove("hidden");
  }

  function renderShop() {
    $("shop-credits").textContent = state.credits; $("shop-upgrade-price").textContent = `₵${shopState.upgradeCost}`;
    $("shop-upgrade-btn").disabled = state.credits < shopState.upgradeCost || state.deck.length === 0; $("shop-reroll-btn").disabled = state.credits < 2;
    const impWrap = $("shop-implants"); impWrap.innerHTML = "";
    for (const item of shopState.implants) {
      const card = document.createElement("div"); card.className = `shop-item ${item.sold ? "sold" : ""}`;
      const cantBuy = item.sold || state.credits < item.cost || state.implants.length >= MAX_IMPLANTS;
      card.innerHTML = `<div><strong>${item.name}</strong><p>${item.desc}</p></div><button class="btn btn-sm ${cantBuy ? "btn-ghost" : "btn-amber"}" ${cantBuy ? "disabled" : ""}>${item.sold ? "OWNED" : state.implants.length >= MAX_IMPLANTS ? "FULL" : `BUY ₵${item.cost}`}</button>`;
      card.querySelector("button").addEventListener("click", () => { if (cantBuy) return; state.credits -= item.cost; state.implants.push({ id: item.id, name: item.name, desc: item.desc }); item.sold = true; sfx.buy(); showToast(`${item.name} installed!`); renderShop(); renderGame(); });
      impWrap.appendChild(card);
    }
    const cardWrap = $("shop-cards"); cardWrap.innerHTML = "";
    for (const item of shopState.cards) {
      const meta = SUIT_META[item.suit], regTxt = item.region && REGION_META[item.region] ? ` ${REGION_META[item.region].flag} · ${POS_SHORT[item.pos || "noun"]}` : "";
      const card = document.createElement("div"); card.className = `shop-item ${item.sold ? "sold" : ""}`;
      const cantBuy = item.sold || state.credits < item.cost;
      card.innerHTML = `<div><span class="badge suit-${item.suit}">${meta.icon} T${item.tier}${regTxt}</span><strong style="display:block;margin-top:5px">${item.word}</strong><p>${item.meaning} — ${item.note}</p></div><button class="btn btn-sm ${cantBuy ? "btn-ghost" : "btn-primary"}" ${cantBuy ? "disabled" : ""}>${item.sold ? "ADDED" : `ADD ₵${item.cost}`}</button>`;
      card.querySelector("button").addEventListener("click", () => { if (cantBuy) return; state.credits -= item.cost; state.deck.push(makeCard(item)); item.sold = true; sfx.buy(); showToast(`Added "${item.word}" to deck`); renderShop(); });
      cardWrap.appendChild(card);
    }
  }

  async function openModPicker() {
    if (state.credits < shopState.upgradeCost || !state.deck.length) return;
    const candidates = shuffle(state.deck).slice(0, 4);
    for (const c of candidates) await ensureCardMeaning(c);
    const modType = ["holo", "neon", "glass"][Math.floor(Math.random() * 3)], mod = MOD_META[modType];
    $("pick-title").textContent = `APPLY ${mod.label} (${mod.desc})`; $("pick-subtitle").textContent = `Select 1 card to enhance for ₵${shopState.upgradeCost}.`;
    const grid = $("pick-grid"); grid.innerHTML = "";
    for (const c of candidates) {
      const meta = SUIT_META[c.suit], regTxt = c.region && REGION_META[c.region] ? ` ${REGION_META[c.region].flag}` : "";
      const btn = document.createElement("button"); btn.type = "button"; btn.className = "shop-item"; btn.style.cursor = "pointer";
      btn.innerHTML = `<span class="badge suit-${c.suit}">${meta.icon} T${c.tier}${regTxt}</span><strong>${c.word}</strong><p>${c.meaning}${c.mod ? ` · [was ${MOD_META[c.mod].label}]` : ""}</p>`;
      btn.addEventListener("click", () => { state.credits -= shopState.upgradeCost; c.mod = modType; shopState.upgradeCost += 1; sfx.buy(); $("pick-overlay").classList.add("hidden"); showToast(`${c.word} → ${mod.label}!`); renderShop(); });
      grid.appendChild(btn);
    }
    $("pick-overlay").classList.remove("hidden");
  }

  function renderDeckModal() {
    $("deck-stats").textContent = `${state.deck.length} in deck · ${state.seenWords.size} seen · ${wordBank.length.toLocaleString()} total lexicon`;
    $("deck-study-toggle").textContent = studyShowAll ? "HIDE UNSEEN" : "SHOW ALL MEANINGS";
    const list = $("deck-list"); list.innerHTML = "";
    const sorted = state.deck.slice().sort((a, b) => { const d = SUIT_META[a.suit].order - SUIT_META[b.suit].order; return d !== 0 ? d : a.tier - b.tier; });
    for (const c of sorted) {
      const meta = SUIT_META[c.suit], regTxt = c.region && REGION_META[c.region] ? ` ${REGION_META[c.region].flag}` : "", revealed = studyShowAll || state.seenWords.has(c.word);
      const row = document.createElement("div"); row.className = "deck-row";
      row.innerHTML = `<div><span class="badge suit-${c.suit}">${meta.icon} T${c.tier}${regTxt}</span><strong style="margin-left:6px">${c.word}</strong>${c.mod ? `<span class="mod-${c.mod}-text" style="margin-left:5px;font-family:var(--font-mono);font-size:0.64rem">[${MOD_META[c.mod].label}]</span>` : ""}</div><div style="text-align:right"><div>${revealed ? (c.meaning || "translating…") : "???"}</div><small>${revealed ? c.note : "Decode to reveal"}</small></div>`;
      list.appendChild(row);
    }
  }

  function showEndScreen(victory, earned) {
    const title = $("end-title"), sub = $("end-subtitle"), contBtn = $("btn-end-continue");
    if (victory) { title.innerHTML = `CORE<span> BREACHED</span>`; sub.textContent = `All 6 Firewalls shattered on ${DIFF_MODES[state.difficulty].label}! Earned ₵${earned}.`; contBtn.classList.remove("hidden"); }
    else { title.innerHTML = `FIREWALL<span> HELD</span>`; sub.textContent = `Disconnected at ${getNodeConfig(state.nodeIndex).name}.`; contBtn.classList.add("hidden"); }
    const acc = state.decodedCount > 0 ? Math.round((state.correctCount / state.decodedCount) * 100) : 0;
    $("end-stats").innerHTML = `<div class="stat-box"><span>TOTAL CHIPS</span><strong>${state.totalScore.toLocaleString()}</strong></div><div class="stat-box"><span>NODE REACHED</span><strong>${state.nodeIndex + 1}</strong></div><div class="stat-box"><span>DECODE ACC</span><strong>${acc}%</strong></div><div class="stat-box"><span>WORDS DECODED</span><strong>${state.seenWords.size}</strong></div>`;
    $("end-overlay").classList.remove("hidden");
  }

  function init() {
    const rec = loadStorage();
    if (rec.bestScore > 0) $("title-best").textContent = `BEST RUN: ${rec.bestScore.toLocaleString()} CHIPS · NODE ${rec.bestNode}`;
    $("diff-selector").querySelectorAll(".diff-btn").forEach((btn) => {
      btn.addEventListener("click", () => { selectedDiff = btn.dataset.diff; $("diff-selector").querySelectorAll(".diff-btn").forEach((b) => b.classList.toggle("active", b === btn)); sfx.select(); });
    });
    $("btn-start").addEventListener("click", startNewRun);
    $("btn-sort-suit").addEventListener("click", () => sortHand("suit"));
    $("btn-sort-tier").addEventListener("click", () => sortHand("tier"));
    $("btn-clear").addEventListener("click", clearSelection);
    $("btn-fix-order").addEventListener("click", autoFixOrder);
    $("btn-discard").addEventListener("click", discardSelected);
    $("btn-execute").addEventListener("click", openModePicker);
    $("btn-mode-sentence").addEventListener("click", () => startDecodeRush("sentence"));
    $("btn-mode-words").addEventListener("click", () => startDecodeRush("words"));
    $("btn-mode-both").addEventListener("click", () => startDecodeRush("both"));
    $("btn-mode-cancel").addEventListener("click", () => { if (busyMT) return; pendingExecution = null; $("mode-overlay").classList.add("hidden"); });
    $("btn-result-continue").addEventListener("click", closeResultAndAdvance);
    $("shop-upgrade-btn").addEventListener("click", openModPicker);
    $("shop-reroll-btn").addEventListener("click", async () => { if (state.credits < 2) return; state.credits -= 2; sfx.select(); await rollShopInventory(); renderShop(); });
    $("btn-next-node").addEventListener("click", () => { sfx.execute(); $("shop-overlay").classList.add("hidden"); startNode(state.nodeIndex + 1); });
    $("btn-pick-cancel").addEventListener("click", () => $("pick-overlay").classList.add("hidden"));
    $("btn-deck").addEventListener("click", () => { renderDeckModal(); $("deck-overlay").classList.remove("hidden"); });
    $("deck-study-toggle").addEventListener("click", () => { studyShowAll = !studyShowAll; renderDeckModal(); });
    $("btn-deck-close").addEventListener("click", () => $("deck-overlay").classList.add("hidden"));
    $("btn-rules").addEventListener("click", () => $("rules-overlay").classList.remove("hidden"));
    $("btn-rules-close").addEventListener("click", () => $("rules-overlay").classList.add("hidden"));
    $("btn-mute").addEventListener("click", () => { muted = !muted; $("btn-mute").classList.toggle("muted", muted); $("btn-mute").textContent = muted ? "OFF" : "SFX"; });
    $("btn-end-continue").addEventListener("click", () => { state.endless = true; $("end-overlay").classList.add("hidden"); openShop(0); });
    $("btn-end-restart").addEventListener("click", startNewRun);
    window.addEventListener("keydown", (e) => {
      if (decodeState && ["1", "2", "3", "4"].includes(e.key)) { const btn = $("decode-choices").querySelector(`[data-choice-index="${Number(e.key) - 1}"]`); if (btn) btn.click(); return; }
      if (e.key === "Escape" && !busyMT) { $("mode-overlay").classList.add("hidden"); $("pick-overlay").classList.add("hidden"); $("deck-overlay").classList.add("hidden"); $("rules-overlay").classList.add("hidden"); return; }
      if ((e.key === "Enter" || e.key === " ") && !$("result-overlay").classList.contains("hidden")) { e.preventDefault(); closeResultAndAdvance(); }
    });
    bootApp();
  }

  init();
})();
