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

  // === CONSTANTS & NODE LADDER ===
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

  const MAX_HAND_SIZE = 8;
  const MAX_SELECT = 5;
  const MAX_CONNS = 5;
  const MAX_IMPLANTS = 4;

  // === STATE ===
  let uidCounter = 1;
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
        bestScore: Number(localStorage.getItem("palabratro_v2_best_score") || 0),
        bestNode: Number(localStorage.getItem("palabratro_v2_best_node") || 0),
      };
    } catch {
      return { bestScore: 0, bestNode: 0 };
    }
  }

  function saveRecord(score, nodeIdx) {
    try {
      const prev = loadStorage();
      if (score > prev.bestScore) localStorage.setItem("palabratro_v2_best_score", String(score));
      if (nodeIdx > prev.bestNode) localStorage.setItem("palabratro_v2_best_node", String(nodeIdx));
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

  function makeCard(def) {
    return { ...def, uid: uidCounter++, mod: null };
  }

  function hasImplant(id) {
    return state.implants.some((imp) => imp.id === id);
  }

  function getConnDef(id) {
    return CONNECTORS.find((c) => c.id === id);
  }

  function getNodeConfig(nodeIndex) {
    if (nodeIndex < BASE_NODES.length) return BASE_NODES[nodeIndex];
    const extra = nodeIndex - BASE_NODES.length + 1;
    const target = Math.round((BASE_NODES[BASE_NODES.length - 1].target * Math.pow(1.55, extra)) / 50) * 50;
    const boss = BOSS_ROTATION[(extra - 1) % BOSS_ROTATION.length];
    return {
      name: `OVERCLOCK-0${extra}`,
      target,
      reward: 12 + extra * 2,
      bossRule: boss.bossRule,
      bossLabel: boss.bossLabel,
    };
  }

  function showToast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add("hidden"), 2100);
  }

  function shakeEl(el) {
    if (!el) return;
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
  }

  function popEl(el) {
    if (!el) return;
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
  }

  function animateNumber(el, targetVal, prefix = "", duration = 420) {
    const start = performance.now();
    function step(now) {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(targetVal * eased);
      el.textContent = `${prefix}${val.toLocaleString()}`;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // === SPANISH PHRASE ENGINE (VALIDATION + TRANSLATION) ===
  function resolveSequenceItems(sequence) {
    return sequence
      .map((item, idx) => {
        if (item.type === "card") {
          const card = state.hand.find((c) => c.uid === item.uid);
          return card ? { type: "card", card, seqIndex: idx } : null;
        }
        const conn = getConnDef(item.id);
        return conn ? { type: "conn", conn, seqIndex: idx } : null;
      })
      .filter(Boolean);
  }

  function getSelectedCards() {
    return resolveSequenceItems(state.sequence)
      .filter((it) => it.type === "card")
      .map((it) => it.card);
  }

  function isAllowedConnPair(a, b) {
    if (a.kind === "copula" && (b.kind === "adv" || b.kind === "art")) return true;
    if ((a.kind === "prep" || a.kind === "conj") && b.kind === "art") return true;
    return false;
  }

  function validatePhrase(items) {
    const cards = items.filter((it) => it.type === "card").map((it) => it.card);
    if (cards.length === 0) {
      return { valid: false, reason: "", canAutoFix: false, structure: "none" };
    }

    if (cards.length === 1 && cards[0].suit !== "slang") {
      return {
        valid: false,
        reason: "Add at least 1 more card to build a Spanish phrase.",
        canAutoFix: false,
        structure: "none",
      };
    }

    // Check connector placement
    const first = items[0];
    const last = items[items.length - 1];
    if (first.type === "conn" && ["conj", "copula"].includes(first.conn.kind)) {
      return { valid: false, reason: `Don't start a phrase with "${first.conn.es}".`, canAutoFix: true, structure: "none" };
    }
    if (last.type === "conn") {
      return { valid: false, reason: `Add a word after "${last.conn.es}" (or tap it to remove).`, canAutoFix: false, structure: "none" };
    }

    for (let i = 0; i < items.length - 1; i++) {
      const cur = items[i];
      const nxt = items[i + 1];
      if (cur.type === "conn" && nxt.type === "conn" && !isAllowedConnPair(cur.conn, nxt.conn)) {
        return { valid: false, reason: `Can't stack "${cur.conn.es}" + "${nxt.conn.es}".`, canAutoFix: true, structure: "none" };
      }
      if (cur.type === "conn" && cur.conn.kind === "art" && nxt.type === "card" && nxt.card.suit !== "noun" && nxt.card.suit !== "slang") {
        return { valid: false, reason: `Article "${cur.conn.label}" goes before a Noun.`, canAutoFix: true, structure: "none" };
      }
    }

    // Check Spanish word order between adjacent cards (when not separated by y / prep / copula)
    let hasNounBeforeVerb = false;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.type !== "card") continue;

      if (it.card.suit === "noun") hasNounBeforeVerb = true;

      // Look for immediate next card without a clause-breaking connector between
      let j = i + 1;
      let hasBridge = false;
      while (j < items.length && items[j].type === "conn") {
        if (["conj", "prep", "copula"].includes(items[j].conn.kind)) hasBridge = true;
        j++;
      }
      if (j < items.length && !hasBridge) {
        const nextCard = items[j].card;
        if (it.card.suit === "adj" && nextCard.suit === "noun") {
          return {
            valid: false,
            reason: `Spanish order: put Adjective after Noun (${nextCard.word} ${it.card.word}).`,
            canAutoFix: true,
            structure: "none",
          };
        }
        if (it.card.suit === "adj" && nextCard.suit === "verb" && !hasNounBeforeVerb) {
          return {
            valid: false,
            reason: `Place Verb before Adjective, or start with a Noun.`,
            canAutoFix: true,
            structure: "none",
          };
        }
      }
    }

    // Determine grammatical richness
    const hasNoun = cards.some((c) => c.suit === "noun");
    const hasVerb = cards.some((c) => c.suit === "verb");
    const hasAdj  = cards.some((c) => c.suit === "adj");
    const hasCopula = items.some((it) => it.type === "conn" && it.conn.kind === "copula");
    const hasAnyConn = items.some((it) => it.type === "conn");
    const allSameSuit = new Set(cards.map((c) => c.suit)).size === 1;

    let structure = "phrase";
    if (cards.length === 1 && cards[0].suit === "slang") {
      structure = "exclam";
    } else if ((hasNoun && hasVerb && (hasAdj || cards.length >= 3)) || (hasNoun && hasCopula && hasAdj)) {
      structure = "sentence";
    } else if (allSameSuit && cards.length >= 3) {
      structure = "series";
    }

    return { valid: true, reason: "", canAutoFix: false, structure, usedConn: hasAnyConn };
  }

  function buildSpanishAndEnglish(items, overrideMeanings = null) {
    if (!items.length) return { es: "", en: "", tokensEs: [] };

    const cards = items.filter((it) => it.type === "card").map((it) => it.card);
    const allSameSuitNoConn = cards.length >= 2 && items.every((it) => it.type === "card") && new Set(cards.map((c) => c.suit)).size === 1;

    // Helper for card display text in Spanish + English
    let activeGender = "m";
    let sawSubject = false;
    const rendered = [];

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (it.type === "conn") {
        // Look ahead to next noun for article gender agreement
        let nextGender = "m";
        for (let k = i + 1; k < items.length; k++) {
          if (items[k].type === "card") {
            if (items[k].card.gender) nextGender = items[k].card.gender;
            break;
          }
        }
        let esWord = it.conn.es;
        if (it.conn.id === "el") esWord = nextGender === "f" ? "la" : "el";
        if (it.conn.id === "un") esWord = nextGender === "f" ? "una" : "un";

        rendered.push({ type: "conn", es: esWord, en: it.conn.en, conn: it.conn, seqIndex: it.seqIndex });
        continue;
      }

      const c = it.card;
      const customEn = overrideMeanings && overrideMeanings.has(c.uid) ? overrideMeanings.get(c.uid) : null;
      let esWord = c.word;
      let enWord = customEn || c.meaning;

      if (c.suit === "noun") {
        activeGender = c.gender || "m";
        sawSubject = true;
      } else if (c.suit === "verb") {
        if (sawSubject && c.pres3) {
          esWord = c.pres3;
          enWord = customEn ? customEn.replace(/^to\s+/i, "") : c.en3;
        }
      } else if (c.suit === "adj") {
        if (activeGender === "f" && c.fem) esWord = c.fem;
      }

      rendered.push({ type: "card", es: esWord, en: enWord, card: c, seqIndex: it.seqIndex });
    }

    // Build Spanish string with natural "de + el = del" contraction & series joining
    let esParts = [];
    if (allSameSuitNoConn) {
      const words = rendered.map((r) => r.es);
      const esStr = words.length === 2
        ? `${words[0]} y ${words[1]}`
        : `${words.slice(0, -1).join(", ")} y ${words[words.length - 1]}`;
      const enWords = rendered.map((r) => r.en);
      const enStr = enWords.length === 2
        ? `${enWords[0]} and ${enWords[1]}`
        : `${enWords.slice(0, -1).join(", ")}, and ${enWords[enWords.length - 1]}`;
      return {
        es: capitalize(esStr),
        en: capitalize(enStr),
        rendered,
      };
    }

    for (let i = 0; i < rendered.length; i++) {
      const cur = rendered[i];
      const nxt = rendered[i + 1];
      if (cur.type === "conn" && cur.es === "de" && nxt && nxt.type === "conn" && nxt.es === "el") {
        esParts.push("del");
        i++;
      } else {
        esParts.push(cur.es);
      }
    }

    // Build natural English string (flip adjacent Noun + Adj -> Adj + Noun for readability)
    const enList = [];
    for (let i = 0; i < rendered.length; i++) {
      const cur = rendered[i];
      const nxt = rendered[i + 1];
      if (cur.type === "card" && cur.card.suit === "noun" && nxt && nxt.type === "card" && nxt.card.suit === "adj") {
        enList.push(`${nxt.en} ${cur.en}`);
        i++;
      } else {
        enList.push(cur.en);
      }
    }

    const esRaw = esParts.join(" ");
    const enRaw = enList.join(" ");
    const isExclam = cards.length === 1 && cards[0].suit === "slang";
    return {
      es: isExclam ? `¡${capitalize(esRaw)}!` : `${capitalize(esRaw)}.`,
      en: isExclam ? `${capitalize(enRaw)}!` : `${capitalize(enRaw)}.`,
      rendered,
    };
  }

  function capitalize(str) {
    if (!str) return "";
    return str.charAt(0).toUpperCase() + str.slice(1);
  }

  // === POKER + GRAMMAR + REGIONAL SCORING ===
  function evaluatePoker(cards, bossRule) {
    const n = cards.length;
    if (n === 0) {
      return { name: "BUILD A SPANISH PHRASE", key: "none", baseChips: 0, baseMult: 0, usedWild: false, allSlang: false };
    }

    const countsMap = {};
    for (const c of cards) countsMap[c.tier] = (countsMap[c.tier] || 0) + 1;
    const counts = Object.values(countsMap).sort((a, b) => b - a);
    const uniqueTiers = Object.keys(countsMap).map(Number).sort((a, b) => a - b);

    const isStraight = n === 5 && uniqueTiers.length === 5 && uniqueTiers[4] - uniqueTiers[0] === 4;
    const slangWild = bossRule !== "no_slang";
    const nonSlangSuits = new Set(cards.filter((c) => c.suit !== "slang").map((c) => c.suit));
    const allSlang = n === 5 && nonSlangSuits.size === 0;
    const isFlush = n === 5 && (
      allSlang ||
      (slangWild && nonSlangSuits.size === 1) ||
      (!slangWild && new Set(cards.map((c) => c.suit)).size === 1)
    );
    const usedWild = isFlush && !allSlang && slangWild && cards.some((c) => c.suit === "slang");

    let name = "HIGH PHRASE";
    let key = "high";
    let baseChips = 8;
    let baseMult = 1;

    if (isStraight && isFlush) {
      name = allSlang ? "MODISMO ROYALE" : "STRAIGHT FLUSH";
      key = "straight_flush";
      baseChips = allSlang ? 130 : 105;
      baseMult = allSlang ? 9 : 8;
    } else if (counts[0] >= 4) {
      name = "FOUR OF A KIND";
      key = "quads";
      baseChips = 65;
      baseMult = 7;
    } else if (counts[0] === 3 && counts[1] === 2) {
      name = "FULL HOUSE";
      key = "full_house";
      baseChips = 48;
      baseMult = 5;
    } else if (isFlush) {
      name = allSlang ? "SLANG FLUSH" : "FLUSH";
      key = "flush";
      baseChips = allSlang ? 60 : 40;
      baseMult = allSlang ? 5 : 4;
    } else if (isStraight) {
      name = "STRAIGHT";
      key = "straight";
      baseChips = 38;
      baseMult = 4;
    } else if (counts[0] === 3) {
      name = "THREE OF A KIND";
      key = "trips";
      baseChips = 32;
      baseMult = 3;
    } else if (counts[0] === 2 && counts[1] === 2) {
      name = "TWO PAIR";
      key = "two_pair";
      baseChips = 24;
      baseMult = 2;
    } else if (counts[0] === 2) {
      name = "PAIR";
      key = "pair";
      baseChips = 14;
      baseMult = 2;
    }

    return { name, key, baseChips, baseMult, usedWild, allSlang };
  }

  function calculateHandScore(items, bossRule) {
    const cards = items.filter((it) => it.type === "card").map((it) => it.card);
    const validation = validatePhrase(items);
    const evalRes = evaluatePoker(cards, bossRule);
    const phrase = buildSpanishAndEnglish(items);

    if (cards.length === 0) {
      return { evalRes, validation, phrase, chips: 0, mult: 0, glassFactor: 1, tags: [], regionalBonus: null };
    }

    let chips = evalRes.baseChips;
    let mult = evalRes.baseMult;
    let glassFactor = 1;
    const tags = [];

    if (evalRes.usedWild) tags.push({ text: "WILD FLUSH", cls: "gold" });

    // Grammar bonuses
    if (validation.valid) {
      if (validation.structure === "sentence") {
        chips += 45;
        mult += 3;
        tags.push({ text: "ORACIÓN +45/+3", cls: "" });
        if (hasImplant("sintax_mod")) {
          chips += 40;
          mult += 2;
          tags.push({ text: "CORTEX +40/+2", cls: "gold" });
        }
      } else if (validation.structure === "phrase") {
        chips += 15;
        mult += 1;
        tags.push({ text: "FRASE +15/+1", cls: "" });
      }
      if (validation.usedConn) {
        chips += 15;
        mult += 1;
        tags.push({ text: "CONECTOR +15/+1", cls: "cyan" });
      }
    }

    // Regional Vibe Bonus (2+ modismos from the same country/region)
    let regionalBonus = null;
    if (bossRule !== "no_slang") {
      const regCounts = {};
      for (const c of cards) {
        if (c.suit === "slang" && c.region) {
          regCounts[c.region] = (regCounts[c.region] || 0) + 1;
        }
      }
      let bestReg = null;
      let bestCount = 0;
      for (const [reg, cnt] of Object.entries(regCounts)) {
        if (cnt >= 2 && cnt > bestCount) {
          bestReg = reg;
          bestCount = cnt;
        }
      }
      if (bestReg) {
        const meta = REGION_META[bestReg];
        const rChips = 30 * (bestCount - 1);
        const rMult = 2 * (bestCount - 1);
        chips += rChips;
        mult += rMult;
        regionalBonus = { region: bestReg, count: bestCount, meta };
        tags.push({ text: `${meta.flag} ${meta.code} VIBE +${rChips}/+${rMult}`, cls: "gold" });
        if (hasImplant("regional_amp")) {
          chips += 45;
          mult += 3;
          tags.push({ text: "SIGNAL +45/+3", cls: "gold" });
        }
      }
    }

    if (hasImplant("pair_bot") && ["pair", "two_pair", "full_house", "quads"].includes(evalRes.key)) {
      mult += 4;
      tags.push({ text: "ECHO +4M", cls: "gold" });
    }

    // Individual card chips, mods & implants
    for (const c of cards) {
      let cardChips = TIER_CHIPS[c.tier] || 10;
      if (bossRule === "heavy_filter" && c.tier <= 2) cardChips = Math.floor(cardChips / 2);
      chips += cardChips;

      if (c.suit === "slang" && bossRule !== "no_slang") {
        mult += 1;
        if (hasImplant("callejero")) mult += 3;
      }
      if (c.suit === "verb" && hasImplant("verb_drive")) chips += 24;
      if (c.suit === "noun" && hasImplant("noun_cache")) { chips += 20; mult += 1; }
      if (c.suit === "adj" && hasImplant("adj_prism")) mult += 2;
      if (c.tier >= 4 && hasImplant("hard_mode")) chips += 32;
      if (c.tier <= 2 && hasImplant("easy_burst")) mult += 3;

      if (c.mod === "holo") chips += 35;
      if (c.mod === "neon") mult += 4;
      if (c.mod === "glass") glassFactor *= 1.5;
    }

    if (glassFactor > 1) {
      tags.push({ text: `GLASS ×${glassFactor.toFixed(2).replace(/\.00$/, "")}`, cls: "gold" });
    }

    return { evalRes, validation, phrase, chips, mult, glassFactor, tags, regionalBonus };
  }

  // === RUN / NODE FLOW ===
  function startNewRun() {
    ensureAudio();
    sfx.execute();
    uidCounter = 1;
    const starter = ALL_WORDS.filter((w) => w.pool === "starter").map(makeCard);
    state = {
      deck: starter,
      drawPile: [],
      hand: [],
      discardPile: [],
      sequence: [],
      implants: [],
      credits: 4,
      nodeIndex: 0,
      nodeScore: 0,
      totalScore: 0,
      handsLeft: 4,
      discardsLeft: 3,
      seenWords: new Set(),
      correctCount: 0,
      decodedCount: 0,
      sortMode: "suit",
      endless: false,
    };

    $("title-screen").classList.remove("active");
    $("end-overlay").classList.add("hidden");
    $("game-screen").classList.add("active");
    renderConnectorTray();
    startNode(0);
  }

  function startNode(idx) {
    state.nodeIndex = idx;
    state.nodeScore = 0;
    state.handsLeft = 4;
    state.discardsLeft = 3 + (hasImplant("extra_disc") ? 1 : 0);
    state.sequence = [];
    state.drawPile = shuffle(state.deck);
    state.discardPile = [];
    state.hand = [];
    drawToFull();
    sortHand(state.sortMode, false);
    animateDeal = true;
    renderGame();
    animateDeal = false;
    const cfg = getNodeConfig(idx);
    if (cfg.bossRule !== "none") showToast(cfg.bossLabel);
  }

  function drawToFull() {
    while (state.hand.length < MAX_HAND_SIZE) {
      if (state.drawPile.length === 0) {
        if (state.discardPile.length === 0) break;
        state.drawPile = shuffle(state.discardPile);
        state.discardPile = [];
      }
      const next = state.drawPile.pop();
      if (next) state.hand.push(next);
    }
  }

  function sortHand(mode, playSound = true) {
    state.sortMode = mode;
    if (playSound) sfx.select();
    state.hand.sort((a, b) => {
      if (mode === "suit") {
        const diff = SUIT_META[a.suit].order - SUIT_META[b.suit].order;
        return diff !== 0 ? diff : a.tier - b.tier;
      }
      const diff = a.tier - b.tier;
      return diff !== 0 ? diff : SUIT_META[a.suit].order - SUIT_META[b.suit].order;
    });
    renderHand();
  }

  // === RENDERING ===
  function renderConnectorTray() {
    const tray = $("connector-tray");
    tray.innerHTML = "";
    for (const conn of CONNECTORS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "conn-pill";
      btn.textContent = `+ ${conn.label}`;
      btn.title = `Insert "${conn.label}" (${conn.en})`;
      btn.addEventListener("click", () => addConnector(conn.id));
      tray.appendChild(btn);
    }
  }

  function renderGame() {
    const cfg = getNodeConfig(state.nodeIndex);
    const totalLabel = state.endless ? `${state.nodeIndex + 1}` : `${state.nodeIndex + 1}/${BASE_NODES.length}`;
    $("hud-node").textContent = `NODE ${totalLabel}`;
    $("hud-node-name").textContent = cfg.name;

    const bossEl = $("hud-boss-badge");
    if (cfg.bossRule !== "none") {
      bossEl.textContent = cfg.bossLabel;
      bossEl.classList.remove("hidden");
    } else {
      bossEl.classList.add("hidden");
    }

    $("hud-credits").textContent = state.credits;
    $("hud-score-text").textContent = state.nodeScore.toLocaleString();
    $("hud-target-text").textContent = cfg.target.toLocaleString();
    $("hud-hands").textContent = state.handsLeft;
    $("hud-discards").textContent = state.discardsLeft;

    const pct = Math.min(100, Math.round((state.nodeScore / cfg.target) * 100));
    $("hud-hp-fill").style.width = `${pct}%`;

    $("deck-count").textContent = state.drawPile.length;
    $("discard-count").textContent = state.discardPile.length;

    const impBar = $("implants-bar");
    impBar.innerHTML = "";
    for (const imp of state.implants) {
      const chip = document.createElement("span");
      chip.className = "implant-chip";
      chip.textContent = imp.name;
      chip.title = imp.desc;
      chip.addEventListener("click", () => showToast(`${imp.name}: ${imp.desc}`));
      impBar.appendChild(chip);
    }

    renderHand();
    renderPreview(false);
  }

  function renderHand() {
    const grid = $("hand-grid");
    grid.innerHTML = "";
    const selectedOrder = state.sequence.filter((s) => s.type === "card").map((s) => s.uid);

    state.hand.forEach((card, idx) => {
      const selIdx = selectedOrder.indexOf(card.uid);
      const isSelected = selIdx !== -1;
      const meta = SUIT_META[card.suit];

      const el = document.createElement("button");
      el.type = "button";
      el.className = "card";
      if (animateDeal) {
        el.classList.add("deal-in");
        el.style.animationDelay = `${idx * 38}ms`;
      }
      if (isSelected) el.classList.add("selected");
      if (card.mod) el.classList.add(`mod-${card.mod}`);
      el.dataset.suit = card.suit;

      const orderBadge = isSelected ? `<span class="card-order">${selIdx + 1}</span>` : "";
      const modPill = card.mod
        ? `<span class="card-mod-pill mod-${card.mod}-text">${MOD_META[card.mod].label}</span>`
        : "";

      let pips = "";
      for (let p = 1; p <= 5; p++) {
        pips += `<span class="tier-pip ${p <= card.tier ? "on" : ""}"></span>`;
      }

      const bottomLabel = card.suit === "slang" && card.region && REGION_META[card.region]
        ? `<span class="region-tag">${REGION_META[card.region].flag} ${card.region}</span>`
        : `<span>${meta.short}</span>`;

      el.innerHTML = `
        ${orderBadge}
        <div class="card-top">
          <span class="card-suit-icon">${meta.icon}</span>
          <div class="tier-wrap">
            <div class="tier-pips">${pips}</div>
            <span class="card-rank">T${card.tier}</span>
          </div>
        </div>
        <div class="card-word">${card.word}</div>
        <div class="card-bottom">
          ${modPill}
          ${bottomLabel}
        </div>
      `;

      el.addEventListener("click", () => toggleCard(card.uid));
      grid.appendChild(el);
    });
  }

  function renderPreview(animatePop = true) {
    const cfg = getNodeConfig(state.nodeIndex);
    const items = resolveSequenceItems(state.sequence);
    const cards = items.filter((it) => it.type === "card").map((it) => it.card);
    const calc = calculateHandScore(items, cfg.bossRule);

    $("hand-name").textContent = calc.evalRes.name;
    $("hand-chips").textContent = calc.chips;
    const effMult = calc.glassFactor > 1
      ? `${(calc.mult * calc.glassFactor).toFixed(1).replace(/\.0$/, "")}`
      : `${calc.mult}`;
    $("hand-mult").textContent = effMult;

    if (animatePop && cards.length > 0) {
      popEl($("hand-chips"));
      popEl($("hand-mult"));
    }

    // Live Phrase Strip
    const strip = $("phrase-preview");
    strip.innerHTML = "";
    strip.classList.remove("empty", "valid", "invalid");

    if (items.length === 0) {
      strip.classList.add("empty");
      strip.innerHTML = `<span class="phrase-placeholder">Tap cards &amp; connectors below to compose…</span>`;
    } else {
      strip.classList.add(calc.validation.valid ? "valid" : "invalid");
      for (const tok of calc.phrase.rendered) {
        const pill = document.createElement("button");
        pill.type = "button";
        pill.className = `phrase-token ${tok.type === "card" ? `tok-${tok.card.suit}` : "tok-conn"}`;
        pill.textContent = tok.es;
        pill.title = "Tap to remove";
        pill.addEventListener("click", () => removeSequenceIndex(tok.seqIndex));
        strip.appendChild(pill);
      }
    }

    // Validation hint & Fix Order button
    const statusRow = $("phrase-status-row");
    const statusText = $("phrase-status");
    const fixBtn = $("btn-fix-order");
    if (items.length === 0) {
      statusRow.classList.add("hidden");
    } else if (!calc.validation.valid) {
      statusRow.classList.remove("hidden");
      statusText.className = "phrase-status";
      statusText.textContent = calc.validation.reason;
      fixBtn.classList.toggle("hidden", !calc.validation.canAutoFix);
    } else {
      statusRow.classList.remove("hidden");
      statusText.className = "phrase-status ok";
      statusText.textContent = `✓ ${calc.phrase.es}`;
      fixBtn.classList.add("hidden");
    }

    // Tags
    const tagsEl = $("hand-tags");
    tagsEl.innerHTML = "";
    for (const tag of calc.tags) {
      const span = document.createElement("span");
      span.className = `tag-pill ${tag.cls}`;
      span.textContent = tag.text;
      tagsEl.appendChild(span);
    }

    $("execute-count").textContent = cards.length;
    $("btn-execute").disabled = cards.length === 0 || !calc.validation.valid || state.handsLeft <= 0;
    $("btn-discard").disabled = cards.length === 0 || state.discardsLeft <= 0;
  }

  // === COMPOSER INTERACTIONS ===
  function toggleCard(uid) {
    const idx = state.sequence.findIndex((s) => s.type === "card" && s.uid === uid);
    if (idx !== -1) {
      state.sequence.splice(idx, 1);
      sfx.unselect();
    } else {
      const cardCount = state.sequence.filter((s) => s.type === "card").length;
      if (cardCount >= MAX_SELECT) {
        showToast("Max 5 cards per hand");
        return;
      }
      state.sequence.push({ type: "card", uid });
      sfx.select();
    }
    renderHand();
    renderPreview(true);
  }

  function addConnector(id) {
    const connCount = state.sequence.filter((s) => s.type === "conn").length;
    if (connCount >= MAX_CONNS) {
      showToast("Max 5 connectors per phrase");
      return;
    }
    state.sequence.push({ type: "conn", id });
    sfx.conn();
    renderPreview(false);
  }

  function removeSequenceIndex(seqIndex) {
    if (seqIndex < 0 || seqIndex >= state.sequence.length) return;
    state.sequence.splice(seqIndex, 1);
    sfx.unselect();
    renderHand();
    renderPreview(false);
  }

  function autoFixOrder() {
    const cards = getSelectedCards();
    if (!cards.length) return;

    const nouns = cards.filter((c) => c.suit === "noun");
    const verbs = cards.filter((c) => c.suit === "verb");
    const slangs = cards.filter((c) => c.suit === "slang");
    const adjs = cards.filter((c) => c.suit === "adj");

    const nextSeq = [];
    if (nouns.length) {
      nextSeq.push({ type: "conn", id: "el" });
      nextSeq.push({ type: "card", uid: nouns[0].uid });
    }
    if (verbs.length) {
      for (let i = 0; i < verbs.length; i++) {
        if (i > 0) nextSeq.push({ type: "conn", id: "y" });
        nextSeq.push({ type: "card", uid: verbs[i].uid });
      }
    }
    for (let i = 1; i < nouns.length; i++) {
      if (i === 1 && verbs.length) nextSeq.push({ type: "conn", id: "el" });
      else nextSeq.push({ type: "conn", id: "y" });
      nextSeq.push({ type: "card", uid: nouns[i].uid });
    }
    for (let i = 0; i < slangs.length; i++) {
      if (nextSeq.length && i === 0 && !verbs.length) nextSeq.push({ type: "conn", id: "con" });
      else if (i > 0) nextSeq.push({ type: "conn", id: "y" });
      nextSeq.push({ type: "card", uid: slangs[i].uid });
    }
    if (adjs.length) {
      if (nouns.length && !verbs.length && !slangs.length) nextSeq.push({ type: "conn", id: "es" });
      for (let i = 0; i < adjs.length; i++) {
        if (i > 0) nextSeq.push({ type: "conn", id: "y" });
        nextSeq.push({ type: "card", uid: adjs[i].uid });
      }
    }

    state.sequence = nextSeq;
    sfx.select();
    renderHand();
    renderPreview(true);
    showToast("Phrase order fixed!");
  }

  function clearSelection() {
    if (!state.sequence.length) return;
    state.sequence = [];
    sfx.unselect();
    renderHand();
    renderPreview(false);
  }

  function discardSelected() {
    const selectedCards = getSelectedCards();
    if (!selectedCards.length || state.discardsLeft <= 0) return;
    sfx.discard();
    state.discardsLeft--;
    const toRemove = new Set(selectedCards.map((c) => c.uid));
    const kept = [];
    for (const c of state.hand) {
      if (toRemove.has(c.uid)) state.discardPile.push(c);
      else kept.push(c);
    }
    state.hand = kept;
    state.sequence = [];
    drawToFull();
    sortHand(state.sortMode, false);
    animateDeal = true;
    renderGame();
    animateDeal = false;
  }

  // === PHASE 2: MODE PICKER & DECODE RUSH ===
  function openModePicker() {
    const items = resolveSequenceItems(state.sequence);
    const cfg = getNodeConfig(state.nodeIndex);
    const calc = calculateHandScore(items, cfg.bossRule);
    if (!calc.validation.valid || state.handsLeft <= 0) {
      shakeEl($("phrase-preview"));
      return;
    }

    sfx.execute();
    pendingExecution = { items, cards: items.filter((it) => it.type === "card").map((it) => it.card), calc, cfg };
    $("mode-phrase-text").textContent = calc.phrase.es;
    $("mode-overlay").classList.remove("hidden");
  }

  function startDecodeRush(mode) {
    if (!pendingExecution) return;
    const { items, cards, calc, cfg } = pendingExecution;
    pendingExecution = null;
    $("mode-overlay").classList.add("hidden");

    // Build queue of prompts based on chosen mode
    const queue = [];
    if (mode === "words" || mode === "both") {
      for (const c of cards) {
        queue.push({ kind: "word", card: c });
      }
    }
    if (mode === "sentence" || mode === "both") {
      queue.push({ kind: "sentence", items, cards, phrase: calc.phrase });
    }

    let totalTime = mode === "sentence"
      ? 6.5
      : mode === "words"
        ? 3.8 + cards.length * 1.35
        : 6.5 + cards.length * 1.35;

    if (hasImplant("reflex_cpu")) totalTime += 2.5;
    if (cfg.bossRule === "time_crunch") totalTime = Math.max(3.5, totalTime - 2.0);

    decodeState = {
      mode,
      items,
      cards,
      calc,
      queue,
      index: 0,
      wordResults: [],
      sentenceOk: null,
      wordCorrect: 0,
      streak: 0,
      totalTime,
      timeLeft: totalTime,
      timerId: null,
      busy: false,
      lastTick: performance.now(),
    };

    $("decode-overlay").querySelector(".modal").classList.remove("urgent");
    $("decode-overlay").classList.remove("hidden");
    showDecodePrompt();
    decodeState.timerId = setInterval(tickDecodeTimer, 50);
  }

  function computeDecodeMult(d) {
    let m = 1.0;
    const reflexBonus = hasImplant("reflex_cpu") ? 0.5 : 0;

    if (d.mode === "sentence") {
      if (d.sentenceOk) m += 0.55 + reflexBonus;
    } else if (d.mode === "words") {
      m += d.wordCorrect * 0.3;
      if (d.wordCorrect === d.cards.length && d.cards.length > 0) m += 0.5 + reflexBonus;
    } else {
      // BOTH (Full Sync)
      m += d.wordCorrect * 0.3;
      if (d.wordCorrect === d.cards.length && d.cards.length > 0) m += 0.5;
      if (d.sentenceOk) m += 0.8 + reflexBonus;
    }

    const anyRight = d.wordCorrect > 0 || d.sentenceOk === true;
    if (d.timeLeft > 0 && anyRight) {
      m += Math.min(0.35, (d.timeLeft / d.totalTime) * 0.35);
    }

    return Math.round(m * 100) / 100;
  }

  function tickDecodeTimer() {
    const d = decodeState;
    if (!d) return;
    const now = performance.now();
    const dt = (now - d.lastTick) / 1000;
    d.lastTick = now;
    d.timeLeft = Math.max(0, d.timeLeft - dt);

    const pct = (d.timeLeft / d.totalTime) * 100;
    $("decode-timer-fill").style.width = `${pct}%`;
    $("decode-timer-text").textContent = `${d.timeLeft.toFixed(1)}s`;
    $("decode-overlay").querySelector(".modal").classList.toggle("urgent", pct < 30);

    if (d.timeLeft <= 0) {
      while (d.index < d.queue.length) {
        const q = d.queue[d.index];
        if (q.kind === "word") {
          d.wordResults.push({ card: q.card, ok: false });
          state.seenWords.add(q.card.word);
          state.decodedCount++;
        } else {
          d.sentenceOk = false;
          for (const c of d.cards) state.seenWords.add(c.word);
          state.decodedCount++;
        }
        d.index++;
      }
      finishDecode();
    }
  }

  function buildWordChoices(card) {
    const pool = ALL_WORDS.filter((w) => w.suit === card.suit && w.word !== card.word && w.meaning !== card.meaning);
    const distractors = shuffle(pool).slice(0, 3).map((w) => w.meaning);
    return shuffle([card.meaning, ...distractors]);
  }

  function buildSentenceChoices(items, cards, correctEn) {
    const options = new Set([correctEn]);
    let guard = 0;

    while (options.size < 4 && guard < 40) {
      guard++;
      const overrides = new Map();
      const swapCount = Math.min(cards.length, Math.random() < 0.6 ? 1 : 2);
      const targets = shuffle(cards).slice(0, swapCount);

      for (const t of targets) {
        const altPool = ALL_WORDS.filter((w) => w.suit === t.suit && w.meaning !== t.meaning);
        const pick = altPool[Math.floor(Math.random() * altPool.length)];
        if (pick) overrides.set(t.uid, pick.meaning);
      }

      const fake = buildSpanishAndEnglish(items, overrides).en;
      if (fake && fake !== correctEn) options.add(fake);
    }

    return shuffle(Array.from(options));
  }

  function showDecodePrompt() {
    const d = decodeState;
    if (!d) return;
    const q = d.queue[d.index];

    $("decode-progress").textContent = `${d.index + 1} / ${d.queue.length}`;
    $("decode-streak").textContent = d.streak;
    $("decode-mult-preview").textContent = `×${computeDecodeMult(d).toFixed(2)}`;
    $("decode-pop").classList.add("hidden");

    const suitEl = $("decode-card-suit");
    const choicesWrap = $("decode-choices");
    choicesWrap.innerHTML = "";

    if (q.kind === "word") {
      const meta = SUIT_META[q.card.suit];
      $("decode-phase-badge").textContent = "DECODE // WORD";
      suitEl.className = `badge suit-${q.card.suit}`;
      const regTxt = q.card.region && REGION_META[q.card.region] ? ` · ${REGION_META[q.card.region].flag} ${q.card.region}` : "";
      suitEl.textContent = `${meta.icon} ${meta.label}${regTxt}`;
      $("decode-word").textContent = q.card.word;
      $("decode-sub").textContent = `Difficulty Tier ${q.card.tier}`;

      choicesWrap.className = "decode-choices grid-2";
      const choices = buildWordChoices(q.card);
      choices.forEach((meaning, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice-btn";
        btn.dataset.choiceIndex = String(idx);
        btn.textContent = meaning;
        btn.addEventListener("click", () => handleDecodeAnswer(btn, meaning === q.card.meaning, q));
        choicesWrap.appendChild(btn);
      });
    } else {
      $("decode-phase-badge").textContent = d.mode === "both" ? "FULL SYNC // SENTENCE" : "DECODE // SENTENCE";
      suitEl.className = "badge suit-noun";
      suitEl.textContent = "TRANSLATE PHRASE";
      $("decode-word").textContent = q.phrase.es;
      $("decode-sub").textContent = "Pick the matching English translation";

      choicesWrap.className = "decode-choices";
      const choices = buildSentenceChoices(q.items, q.cards, q.phrase.en);
      choices.forEach((opt, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice-btn";
        btn.dataset.choiceIndex = String(idx);
        btn.textContent = opt;
        btn.addEventListener("click", () => handleDecodeAnswer(btn, opt === q.phrase.en, q));
        choicesWrap.appendChild(btn);
      });
    }
  }

  function handleDecodeAnswer(btn, ok, q) {
    const d = decodeState;
    if (!d || d.busy) return;
    d.busy = true;

    state.decodedCount++;
    if (q.kind === "word") {
      state.seenWords.add(q.card.word);
      d.wordResults.push({ card: q.card, ok });
      if (ok) d.wordCorrect++;
    } else {
      for (const c of d.cards) state.seenWords.add(c.word);
      d.sentenceOk = ok;
    }

    if (ok) {
      d.streak++;
      state.correctCount++;
      btn.classList.add("correct");
      sfx.correct();
      const pop = $("decode-pop");
      pop.textContent = q.kind === "sentence" ? (d.mode === "both" ? "+0.80× SYNC!" : "+0.55×") : "+0.30×";
      pop.classList.remove("hidden");
    } else {
      d.streak = 0;
      btn.classList.add("wrong");
      sfx.wrong();
      shakeEl($("decode-overlay").querySelector(".modal"));
    }

    d.index++;
    setTimeout(() => {
      if (!decodeState) return;
      d.busy = false;
      if (d.index >= d.queue.length) finishDecode();
      else showDecodePrompt();
    }, ok ? 210 : 350);
  }

  function finishDecode() {
    const d = decodeState;
    if (!d) return;
    clearInterval(d.timerId);
    decodeState = null;
    $("decode-overlay").classList.add("hidden");

    const decodeMult = computeDecodeMult(d);
    const rawHand = d.calc.chips * d.calc.mult * d.calc.glassFactor;
    const finalScore = Math.max(0, Math.round(rawHand * decodeMult));

    state.handsLeft--;
    state.nodeScore += finalScore;
    state.totalScore += finalScore;
    saveRecord(state.totalScore, state.nodeIndex + 1);

    // Glass shatter & discard
    const shattered = [];
    const playedUids = new Set(d.cards.map((c) => c.uid));
    const keptHand = [];
    for (const c of state.hand) {
      if (!playedUids.has(c.uid)) {
        keptHand.push(c);
        continue;
      }
      if (c.mod === "glass" && Math.random() < 0.25) {
        shattered.push(c.word);
        state.deck = state.deck.filter((dc) => dc.uid !== c.uid);
      } else {
        state.discardPile.push(c);
      }
    }

    state.hand = keptHand;
    state.sequence = [];
    drawToFull();
    sortHand(state.sortMode, false);

    // Populate Result Modal
    $("result-hand-name").textContent = d.calc.evalRes.name;
    $("result-phrase-es").textContent = d.calc.phrase.es;
    $("result-phrase-en").textContent = d.calc.phrase.en;

    const glassTxt = d.calc.glassFactor > 1 ? ` × ${d.calc.glassFactor.toFixed(2).replace(/\.00$/, "")} GLASS` : "";
    const modeLabel = d.mode === "both" ? "Full Sync" : d.mode === "sentence" ? "Sentence Decode" : "Word Decode";
    $("result-breakdown").innerHTML = `
      <div>${d.calc.chips} Chips × ${d.calc.mult} Mult${glassTxt}</div>
      <div>${modeLabel} → <strong>×${decodeMult.toFixed(2)}</strong></div>
    `;

    const shatterEl = $("result-shatter");
    if (shattered.length) {
      shatterEl.textContent = `GLASS SHATTERED: ${shattered.join(", ")}`;
      shatterEl.classList.remove("hidden");
    } else {
      shatterEl.classList.add("hidden");
    }

    // Regional Flair Cultural Fact
    const factBox = $("result-country-fact");
    if (d.calc.regionalBonus) {
      const meta = d.calc.regionalBonus.meta;
      const fact = meta.facts[Math.floor(Math.random() * meta.facts.length)];
      factBox.innerHTML = `
        <div class="country-fact-head">${meta.flag} ${meta.name.toUpperCase()} VIBE UNLOCKED</div>
        <p>${fact}</p>
      `;
      factBox.classList.remove("hidden");
    } else {
      factBox.classList.add("hidden");
    }

    // Word breakdown review
    const rev = $("result-cards-review");
    rev.innerHTML = "";
    for (const c of d.cards) {
      const wr = d.wordResults.find((r) => r.card.uid === c.uid);
      const ok = wr ? wr.ok : d.sentenceOk === true;
      const regBadge = c.region && REGION_META[c.region] ? ` ${REGION_META[c.region].flag}` : "";
      const row = document.createElement("div");
      row.className = `review-row ${ok ? "ok" : "bad"}`;
      row.innerHTML = `
        <div><strong>${c.word}${regBadge}</strong><small>T${c.tier} · ${c.note}</small></div>
        <div style="text-align:right"><span>${ok ? "✓" : "✗"} ${c.meaning}</span></div>
      `;
      rev.appendChild(row);
    }

    $("result-overlay").classList.remove("hidden");
    animateNumber($("result-total"), finalScore, "+", 480);
    animateDeal = true;
    renderGame();
    animateDeal = false;
  }

  function closeResultAndAdvance() {
    $("result-overlay").classList.add("hidden");
    const cfg = getNodeConfig(state.nodeIndex);

    if (state.nodeScore >= cfg.target) {
      sfx.breach();
      const earned = cfg.reward + state.handsLeft;
      state.credits += earned;
      saveRecord(state.totalScore, state.nodeIndex + 1);

      if (!state.endless && state.nodeIndex === BASE_NODES.length - 1) {
        showEndScreen(true, earned);
      } else {
        openShop(earned);
      }
      return;
    }

    if (state.handsLeft <= 0) {
      sfx.fail();
      showEndScreen(false, 0);
    }
  }

  // === BLACK-MARKET SHOP ===
  function rollShopInventory() {
    const ownedIds = new Set(state.implants.map((i) => i.id));
    const availImplants = shuffle(IMPLANTS_POOL.filter((i) => !ownedIds.has(i.id))).slice(0, 2);
    const availCards = shuffle(ALL_WORDS.filter((w) => w.pool === "shop")).slice(0, 2);
    shopState = {
      implants: availImplants.map((item) => ({ ...item, sold: false })),
      cards: availCards.map((item) => ({ ...item, cost: 3, sold: false })),
      upgradeCost: 4,
    };
  }

  function openShop(earned) {
    rollShopInventory();
    $("shop-node-cleared").textContent = `${getNodeConfig(state.nodeIndex).name} BREACHED (+₵${earned})`;
    renderShop();
    $("shop-overlay").classList.remove("hidden");
  }

  function renderShop() {
    $("shop-credits").textContent = state.credits;
    $("shop-upgrade-price").textContent = `₵${shopState.upgradeCost}`;
    $("shop-upgrade-btn").disabled = state.credits < shopState.upgradeCost || state.deck.length === 0;
    $("shop-reroll-btn").disabled = state.credits < 2;

    const impWrap = $("shop-implants");
    impWrap.innerHTML = "";
    for (const item of shopState.implants) {
      const card = document.createElement("div");
      card.className = `shop-item ${item.sold ? "sold" : ""}`;
      const cantBuy = item.sold || state.credits < item.cost || state.implants.length >= MAX_IMPLANTS;
      card.innerHTML = `
        <div><strong>${item.name}</strong><p>${item.desc}</p></div>
        <button class="btn btn-sm ${cantBuy ? "btn-ghost" : "btn-amber"}" ${cantBuy ? "disabled" : ""}>
          ${item.sold ? "OWNED" : state.implants.length >= MAX_IMPLANTS ? "FULL" : `BUY ₵${item.cost}`}
        </button>
      `;
      card.querySelector("button").addEventListener("click", () => {
        if (cantBuy) return;
        state.credits -= item.cost;
        state.implants.push({ id: item.id, name: item.name, desc: item.desc });
        item.sold = true;
        sfx.buy();
        showToast(`${item.name} installed!`);
        renderShop();
        renderGame();
      });
      impWrap.appendChild(card);
    }

    const cardWrap = $("shop-cards");
    cardWrap.innerHTML = "";
    for (const item of shopState.cards) {
      const meta = SUIT_META[item.suit];
      const regTxt = item.region && REGION_META[item.region] ? ` ${REGION_META[item.region].flag}` : "";
      const card = document.createElement("div");
      card.className = `shop-item ${item.sold ? "sold" : ""}`;
      const cantBuy = item.sold || state.credits < item.cost;
      card.innerHTML = `
        <div>
          <span class="badge suit-${item.suit}">${meta.icon} T${item.tier}${regTxt}</span>
          <strong style="display:block;margin-top:5px">${item.word}</strong>
          <p>${item.meaning} — ${item.note}</p>
        </div>
        <button class="btn btn-sm ${cantBuy ? "btn-ghost" : "btn-primary"}" ${cantBuy ? "disabled" : ""}>
          ${item.sold ? "ADDED" : `ADD ₵${item.cost}`}
        </button>
      `;
      card.querySelector("button").addEventListener("click", () => {
        if (cantBuy) return;
        state.credits -= item.cost;
        state.deck.push(makeCard(item));
        item.sold = true;
        sfx.buy();
        showToast(`Added "${item.word}" to deck`);
        renderShop();
      });
      cardWrap.appendChild(card);
    }
  }

  function openModPicker() {
    if (state.credits < shopState.upgradeCost || !state.deck.length) return;
    const candidates = shuffle(state.deck).slice(0, 4);
    const modType = ["holo", "neon", "glass"][Math.floor(Math.random() * 3)];
    const mod = MOD_META[modType];

    $("pick-title").textContent = `APPLY ${mod.label} (${mod.desc})`;
    $("pick-subtitle").textContent = `Select 1 card to enhance for ₵${shopState.upgradeCost}.`;
    const grid = $("pick-grid");
    grid.innerHTML = "";

    for (const c of candidates) {
      const meta = SUIT_META[c.suit];
      const regTxt = c.region && REGION_META[c.region] ? ` ${REGION_META[c.region].flag}` : "";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "shop-item";
      btn.style.cursor = "pointer";
      btn.innerHTML = `
        <span class="badge suit-${c.suit}">${meta.icon} T${c.tier}${regTxt}</span>
        <strong>${c.word}</strong>
        <p>${c.meaning}${c.mod ? ` · [was ${MOD_META[c.mod].label}]` : ""}</p>
      `;
      btn.addEventListener("click", () => {
        state.credits -= shopState.upgradeCost;
        c.mod = modType;
        shopState.upgradeCost += 1;
        sfx.buy();
        $("pick-overlay").classList.add("hidden");
        showToast(`${c.word} → ${mod.label}!`);
        renderShop();
      });
      grid.appendChild(btn);
    }

    $("pick-overlay").classList.remove("hidden");
  }

  // === DECK VIEWER ===
  function renderDeckModal() {
    $("deck-stats").textContent = `${state.deck.length} cards · ${state.seenWords.size}/${ALL_WORDS.length} seen`;
    $("deck-study-toggle").textContent = studyShowAll ? "HIDE UNSEEN" : "SHOW ALL MEANINGS";
    const list = $("deck-list");
    list.innerHTML = "";

    const sorted = state.deck.slice().sort((a, b) => {
      const d = SUIT_META[a.suit].order - SUIT_META[b.suit].order;
      return d !== 0 ? d : a.tier - b.tier;
    });

    for (const c of sorted) {
      const meta = SUIT_META[c.suit];
      const regTxt = c.region && REGION_META[c.region] ? ` ${REGION_META[c.region].flag}` : "";
      const revealed = studyShowAll || state.seenWords.has(c.word);
      const row = document.createElement("div");
      row.className = "deck-row";
      row.innerHTML = `
        <div>
          <span class="badge suit-${c.suit}">${meta.icon} T${c.tier}${regTxt}</span>
          <strong style="margin-left:6px">${c.word}</strong>
          ${c.mod ? `<span class="mod-${c.mod}-text" style="margin-left:5px;font-family:var(--font-mono);font-size:0.64rem">[${MOD_META[c.mod].label}]</span>` : ""}
        </div>
        <div style="text-align:right">
          <div>${revealed ? c.meaning : "???"}</div>
          <small>${revealed ? c.note : "Decode to reveal"}</small>
        </div>
      `;
      list.appendChild(row);
    }
  }

  // === END SCREEN ===
  function showEndScreen(victory, earned) {
    const title = $("end-title");
    const sub = $("end-subtitle");
    const contBtn = $("btn-end-continue");

    if (victory) {
      title.innerHTML = `CORE<span> BREACHED</span>`;
      sub.textContent = `All 6 Firewalls shattered! Earned ₵${earned}. Ready for Overclock?`;
      contBtn.classList.remove("hidden");
    } else {
      title.innerHTML = `FIREWALL<span> HELD</span>`;
      sub.textContent = `Disconnected at ${getNodeConfig(state.nodeIndex).name}.`;
      contBtn.classList.add("hidden");
    }

    const acc = state.decodedCount > 0 ? Math.round((state.correctCount / state.decodedCount) * 100) : 0;
    $("end-stats").innerHTML = `
      <div class="stat-box"><span>TOTAL CHIPS</span><strong>${state.totalScore.toLocaleString()}</strong></div>
      <div class="stat-box"><span>NODE REACHED</span><strong>${state.nodeIndex + 1}</strong></div>
      <div class="stat-box"><span>DECODE ACC</span><strong>${acc}%</strong></div>
      <div class="stat-box"><span>WORDS SEEN</span><strong>${state.seenWords.size}/${ALL_WORDS.length}</strong></div>
    `;

    $("end-overlay").classList.remove("hidden");
  }

  // === INIT & EVENTS ===
  function init() {
    const rec = loadStorage();
    if (rec.bestScore > 0) {
      $("title-best").textContent = `BEST RUN: ${rec.bestScore.toLocaleString()} CHIPS · NODE ${rec.bestNode}`;
    }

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
    $("btn-mode-cancel").addEventListener("click", () => {
      pendingExecution = null;
      $("mode-overlay").classList.add("hidden");
    });

    $("btn-result-continue").addEventListener("click", closeResultAndAdvance);

    $("shop-upgrade-btn").addEventListener("click", openModPicker);
    $("shop-reroll-btn").addEventListener("click", () => {
      if (state.credits < 2) return;
      state.credits -= 2;
      sfx.select();
      rollShopInventory();
      renderShop();
    });
    $("btn-next-node").addEventListener("click", () => {
      sfx.execute();
      $("shop-overlay").classList.add("hidden");
      startNode(state.nodeIndex + 1);
    });
    $("btn-pick-cancel").addEventListener("click", () => $("pick-overlay").classList.add("hidden"));

    $("btn-deck").addEventListener("click", () => {
      renderDeckModal();
      $("deck-overlay").classList.remove("hidden");
    });
    $("deck-study-toggle").addEventListener("click", () => {
      studyShowAll = !studyShowAll;
      renderDeckModal();
    });
    $("btn-deck-close").addEventListener("click", () => $("deck-overlay").classList.add("hidden"));

    $("btn-rules").addEventListener("click", () => $("rules-overlay").classList.remove("hidden"));
    $("btn-rules-close").addEventListener("click", () => $("rules-overlay").classList.add("hidden"));

    $("btn-mute").addEventListener("click", () => {
      muted = !muted;
      $("btn-mute").classList.toggle("muted", muted);
      $("btn-mute").textContent = muted ? "OFF" : "SFX";
    });

    $("btn-end-continue").addEventListener("click", () => {
      state.endless = true;
      $("end-overlay").classList.add("hidden");
      openShop(0);
    });
    $("btn-end-restart").addEventListener("click", startNewRun);

    // Keyboard shortcuts for desktop players
    window.addEventListener("keydown", (e) => {
      if (decodeState && ["1", "2", "3", "4"].includes(e.key)) {
        const idx = Number(e.key) - 1;
        const btn = $("decode-choices").querySelector(`[data-choice-index="${idx}"]`);
        if (btn) btn.click();
        return;
      }
      if (e.key === "Escape") {
        $("mode-overlay").classList.add("hidden");
        $("pick-overlay").classList.add("hidden");
        $("deck-overlay").classList.add("hidden");
        $("rules-overlay").classList.add("hidden");
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        if (!$("result-overlay").classList.contains("hidden")) {
          e.preventDefault();
          closeResultAndAdvance();
        }
      }
    });
  }

  init();
})();