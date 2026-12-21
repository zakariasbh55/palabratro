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
    select:   () => beep(560, 0.05, "triangle", 0.05, 740),
    unselect: () => beep(360, 0.05, "triangle", 0.04, 260),
    decrypt:  () => { beep(720, 0.06, "sine", 0.06, 980); setTimeout(() => beep(1040, 0.09, "triangle", 0.05, 1320), 55); },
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
    starter:  { id: "starter",  label: "STARTER",   targetScale: 0.78 },
    balanced: { id: "balanced", label: "BALANCED",  targetScale: 1.0 },
    full:     { id: "full",     label: "OVERCLOCK", targetScale: 1.25 },
  };

  const BOSS_ROTATION = [
    { bossRule: "no_slang",     bossLabel: "BOSS: NO SLANG BONUS OR WILD SUIT" },
    { bossRule: "time_crunch",  bossLabel: "BOSS: -2.0s DECODE TIMER" },
    { bossRule: "heavy_filter", bossLabel: "BOSS: TIER 1–2 CARDS HALVED" },
  ];

  const MAX_HAND_SIZE = 8;
  const MAX_FLAIR = 2;
  const MAX_IMPLANTS = 4;
  const CARD_PEEK_COST = 1;
  const SENTENCE_PEEK_COST = 2;

  let uidCounter = 1;
  let scenesData = FALLBACK_SCENES.slice();
  let selectedDiff = "balanced";

  let state = null;
  let pendingExecution = null;
  let decodeState = null;
  let shopState = null;
  let showSceneInLog = false;
  let toastTimer = null;
  let animateDeal = false;

  const $ = (id) => document.getElementById(id);

  function loadStorage() {
    try {
      return {
        bestScore: Number(localStorage.getItem("palabratro_v6_best_score") || 0),
        bestNode: Number(localStorage.getItem("palabratro_v6_best_node") || 0),
      };
    } catch { return { bestScore: 0, bestNode: 0 }; }
  }

  function saveRecord(score, nodeIdx) {
    try {
      const prev = loadStorage();
      if (score > prev.bestScore) localStorage.setItem("palabratro_v6_best_score", String(score));
      if (nodeIdx > prev.bestNode) localStorage.setItem("palabratro_v6_best_node", String(nodeIdx));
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

  function norm(w) {
    return (w || "").toLowerCase().replace(/[.,;:!?¡¿"'()—]/g, "").trim();
  }

  function splitTokenPunct(tok) {
    const m = tok.match(/^([¡¿"'(]*)(.*?)([.,;:!?"')]*)$/);
    return m ? { lead: m[1], core: m[2], trail: m[3] } : { lead: "", core: tok, trail: "" };
  }

  function hasImplant(id) {
    return state.implants.some((imp) => imp.id === id);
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

  // === LOAD SCENE DATABASE (INSTANT, NO AI DOWNLOAD) ===
  async function loadScenesDatabase() {
    try {
      const res = await fetch("data/scenes.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const payload = await res.json();
      if (Array.isArray(payload.scenes) && payload.scenes.length > 0) {
        scenesData = payload.scenes;
        const total = scenesData.reduce((acc, s) => acc + (s.sentences ? s.sentences.length : 0), 0);
        $("scene-status").textContent = `${scenesData.length} THEMED SCENES · ${total} REAL SPANISH SENTENCES READY`;
        return;
      }
    } catch (err) {
      console.warn("Using built-in fallback scenes (data/scenes.json unavailable):", err);
    }
    const total = scenesData.reduce((acc, s) => acc + s.sentences.length, 0);
    $("scene-status").textContent = `${scenesData.length} THEMED SCENES · ${total} SENTENCES READY`;
  }

  function getNodeScene(nodeIndex) {
    const scale = DIFF_MODES[state ? state.difficulty : selectedDiff].targetScale;
    const baseLen = scenesData.length;
    if (nodeIndex < baseLen) {
      const s = scenesData[nodeIndex];
      return { ...s, target: Math.round((s.target * scale) / 10) * 10 };
    }
    const extra = nodeIndex - baseLen + 1;
    const s = scenesData[nodeIndex % baseLen];
    const lastTarget = scenesData[baseLen - 1].target * scale;
    const target = Math.round((lastTarget * Math.pow(1.5, extra)) / 50) * 50;
    const boss = BOSS_ROTATION[(extra - 1) % BOSS_ROTATION.length];
    return {
      ...s,
      nodeName: `OVERCLOCK-0${extra}`,
      target,
      reward: 12 + extra * 2,
      bossRule: boss.bossRule,
      bossLabel: boss.bossLabel,
    };
  }

  // Collect all unique vocab words in a scene (for distractors, mods, and study log)
  function getSceneVocab(scene) {
    const map = new Map();
    for (const sent of scene.sentences) {
      for (const b of sent.blanks) {
        const key = norm(b.word);
        if (!map.has(key)) {
          map.set(key, {
            word: b.word,
            meaning: b.meaning,
            suit: b.suit,
            tier: b.tier,
            note: `${scene.name} · ${SUIT_META[b.suit]?.label || "Word"}`,
          });
        }
      }
    }
    return Array.from(map.values());
  }

  function getAllVocabAcrossScenes() {
    const map = new Map();
    for (const sc of scenesData) {
      for (const item of getSceneVocab(sc)) {
        const k = norm(item.word);
        if (!map.has(k)) map.set(k, item);
      }
    }
    return Array.from(map.values());
  }

  function makeHandCard(def) {
    const key = norm(def.word);
    return {
      ...def,
      uid: uidCounter++,
      mod: state.wordMods[key] || null,
    };
  }

  // === DEAL A REAL SENTENCE + SOLVABLE 8-CARD HAND ===
  function dealNextSentence(avoidId = null) {
    const scene = state.scene;
    let pool = scene.sentences.filter((s) => !state.usedSentenceIds.has(s.id));
    if (pool.length === 0) {
      state.usedSentenceIds.clear();
      pool = scene.sentences.slice();
    }
    if (pool.length > 1 && avoidId) {
      pool = pool.filter((s) => s.id !== avoidId);
    }

    const sentence = pool[Math.floor(Math.random() * pool.length)];
    state.usedSentenceIds.add(sentence.id);
    state.sentence = sentence;
    state.slotAssignments = new Array(sentence.blanks.length).fill(null);
    state.flairUids = [];
    state.activeSlot = 0;
    state.sentenceDecrypted = false;
    state.peekMode = false;

    // 1. Always include the exact answer cards needed for every blank
    const hand = [];
    const usedWords = new Set();
    for (const b of sentence.blanks) {
      hand.push(makeHandCard({
        word: b.word,
        meaning: b.meaning,
        suit: b.suit,
        tier: b.tier,
        note: `${scene.name} · ${SUIT_META[b.suit]?.label || "Word"}`,
      }));
      usedWords.add(norm(b.word));
    }

    // 2. Include 2 Regional Modismos from the player's Modismo pouch (for Street Flair & poker combos)
    const modismoPicks = shuffle(state.modismos).slice(0, 2);
    for (const m of modismoPicks) {
      if (hand.length < MAX_HAND_SIZE) {
        hand.push(makeHandCard(m));
        usedWords.add(norm(m.word));
      }
    }

    // 3. Fill remaining hand slots with themed same-scene distractors (preferring suits that appear in the blanks!)
    const sceneVocab = shuffle(getSceneVocab(scene).filter((v) => !usedWords.has(norm(v.word))));
    const blankSuits = new Set(sentence.blanks.map((b) => b.suit));
    const prioritized = [
      ...sceneVocab.filter((v) => blankSuits.has(v.suit)),
      ...sceneVocab.filter((v) => !blankSuits.has(v.suit)),
    ];

    for (const v of prioritized) {
      if (hand.length >= MAX_HAND_SIZE) break;
      hand.push(makeHandCard(v));
      usedWords.add(norm(v.word));
    }

    // 4. Safety top-up from other scenes if a scene is small
    if (hand.length < MAX_HAND_SIZE) {
      const extra = shuffle(getAllVocabAcrossScenes().filter((v) => !usedWords.has(norm(v.word))));
      for (const v of extra) {
        if (hand.length >= MAX_HAND_SIZE) break;
        hand.push(makeHandCard(v));
        usedWords.add(norm(v.word));
      }
    }

    state.hand = hand;
    sortHand(state.sortMode, false);
  }

  // === SENTENCE COMPOSITION & POKER SCORING ===
  function getSlottedCards() {
    return state.slotAssignments.map((uid) => (uid ? state.hand.find((c) => c.uid === uid) || null : null));
  }

  function getFlairCards() {
    return state.flairUids.map((uid) => state.hand.find((c) => c.uid === uid)).filter(Boolean);
  }

  function buildPlayedSentence(sentence, slottedCards, flairCards) {
    const blankByToken = new Map();
    sentence.blanks.forEach((b, idx) => blankByToken.set(b.tokenIndex, { blank: b, idx }));

    const parts = [];
    for (let i = 0; i < sentence.tokens.length; i++) {
      const tok = sentence.tokens[i];
      if (!blankByToken.has(i)) {
        parts.push(tok);
      } else {
        const { idx } = blankByToken.get(i);
        const card = slottedCards[idx];
        const { lead, trail } = splitTokenPunct(tok);
        let wordText = card ? card.word : "___";
        if (i === 0 && wordText.length > 0 && wordText !== "___") {
          wordText = wordText.charAt(0).toUpperCase() + wordText.slice(1);
        }
        parts.push(`${lead}${wordText}${trail}`);
      }
    }

    let es = parts.join(" ");
    if (flairCards.length > 0) {
      const flairTxt = flairCards.map((c) => `¡${c.word}!`).join(" ");
      es = `${es} ${flairTxt}`;
    }
    return es;
  }

  function evaluatePoker(cards, bossRule) {
    const n = cards.length;
    if (n === 0) return { name: "COMPLETE THE SENTENCE", key: "none", baseChips: 0, baseMult: 0, usedWild: false, allSlang: false };

    const countsMap = {};
    for (const c of cards) countsMap[c.tier] = (countsMap[c.tier] || 0) + 1;
    const counts = Object.values(countsMap).sort((a, b) => b - a);
    const uniqueTiers = Object.keys(countsMap).map(Number).sort((a, b) => a - b);

    const isStraight5 = n === 5 && uniqueTiers.length === 5 && uniqueTiers[4] - uniqueTiers[0] === 4;
    const isStraight4 = n === 4 && uniqueTiers.length === 4 && uniqueTiers[3] - uniqueTiers[0] === 3;
    const slangWild = bossRule !== "no_slang";
    const nonSlangSuits = new Set(cards.filter((c) => c.suit !== "slang").map((c) => c.suit));
    const allSlang = n >= 4 && nonSlangSuits.size === 0;
    const isFlush = n >= 4 && (allSlang || (slangWild && nonSlangSuits.size === 1) || (!slangWild && new Set(cards.map((c) => c.suit)).size === 1));
    const usedWild = isFlush && !allSlang && slangWild && cards.some((c) => c.suit === "slang");

    let name = "ORACIÓN", key = "high", baseChips = 10, baseMult = 1;
    if (isStraight5 && isFlush) { name = allSlang ? "MODISMO ROYALE" : "STRAIGHT FLUSH"; key = "straight_flush"; baseChips = allSlang ? 130 : 105; baseMult = allSlang ? 9 : 8; }
    else if (counts[0] >= 4) { name = "FOUR OF A KIND"; key = "quads"; baseChips = 68; baseMult = 7; }
    else if (counts[0] === 3 && counts[1] === 2) { name = "FULL HOUSE"; key = "full_house"; baseChips = 52; baseMult = 5; }
    else if (isFlush) { name = allSlang ? "SLANG FLUSH" : (n === 5 ? "FLUSH" : "MINI FLUSH"); key = "flush"; baseChips = allSlang ? 60 : (n === 5 ? 44 : 34); baseMult = allSlang ? 5 : (n === 5 ? 4 : 3); }
    else if (isStraight5 || isStraight4) { name = isStraight5 ? "STRAIGHT" : "MINI STRAIGHT"; key = "straight"; baseChips = isStraight5 ? 42 : 32; baseMult = isStraight5 ? 4 : 3; }
    else if (counts[0] === 3) { name = "THREE OF A KIND"; key = "trips"; baseChips = 32; baseMult = 3; }
    else if (counts[0] === 2 && counts[1] === 2) { name = "TWO PAIR"; key = "two_pair"; baseChips = 26; baseMult = 2; }
    else if (counts[0] === 2) { name = "PAIR"; key = "pair"; baseChips = 16; baseMult = 2; }

    return { name, key, baseChips, baseMult, usedWild, allSlang };
  }

  function calculateHandScore(sentence, slottedCards, flairCards, bossRule, revealFit = false) {
    const filledBlanks = slottedCards.filter(Boolean);
    const totalBlanks = sentence.blanks.length;
    const isComplete = filledBlanks.length === totalBlanks && totalBlanks > 0;
    const allPlayed = [...filledBlanks, ...flairCards];
    const evalRes = evaluatePoker(allPlayed, bossRule);
    const playedEs = buildPlayedSentence(sentence, slottedCards, flairCards);

    let exactCount = 0;
    if (isComplete) {
      sentence.blanks.forEach((b, i) => {
        if (slottedCards[i] && norm(slottedCards[i].word) === norm(b.word)) exactCount++;
      });
    }
    const isExactFit = isComplete && exactCount === totalBlanks;

    if (allPlayed.length === 0) {
      return { evalRes, isComplete, isExactFit, exactCount, playedEs, chips: 0, mult: 0, glassFactor: 1, tags: [], regionalBonus: null, allPlayed };
    }

    let chips = evalRes.baseChips;
    let mult = evalRes.baseMult;
    let glassFactor = 1;
    const tags = [];

    if (evalRes.usedWild) tags.push({ text: "WILD FLUSH", cls: "gold" });

    // During preview (revealFit = false), don't spoil whether exact words match—show base Oración bonus!
    // Once EXECUTE is pressed (revealFit = true), award full EXACT FIT bonus!
    if (isComplete) {
      if (revealFit && isExactFit) {
        chips += 55;
        mult += 3;
        tags.push({ text: "EXACT FIT +55/+3", cls: "" });
        if (hasImplant("sintax_mod")) {
          chips += 45;
          mult += 2;
          tags.push({ text: "CORTEX +45/+2", cls: "gold" });
        }
      } else if (revealFit) {
        const partChips = 15 + exactCount * 10;
        chips += partChips;
        mult += 1;
        tags.push({ text: `PARTIAL FIT +${partChips}/+1`, cls: "cyan" });
      } else {
        chips += 15;
        mult += 1;
        tags.push({ text: "ORACIÓN (+EXACT BONUS ON EXEC)", cls: "cyan" });
      }
    }

    // Regional Vibe Bonus (from Modismos)
    let regionalBonus = null;
    if (bossRule !== "no_slang") {
      const regCounts = {};
      for (const c of allPlayed) if (c.suit === "slang" && c.region) regCounts[c.region] = (regCounts[c.region] || 0) + 1;
      let bestReg = null, bestCount = 0;
      for (const [reg, cnt] of Object.entries(regCounts)) if (cnt >= 2 && cnt > bestCount) { bestReg = reg; bestCount = cnt; }
      if (bestReg) {
        const meta = REGION_META[bestReg], rChips = 30 * (bestCount - 1), rMult = 2 * (bestCount - 1);
        chips += rChips; mult += rMult; regionalBonus = { region: bestReg, count: bestCount, meta };
        tags.push({ text: `${meta.flag} ${meta.code} VIBE +${rChips}/+${rMult}`, cls: "gold" });
        if (hasImplant("regional_amp")) { chips += 45; mult += 3; tags.push({ text: "SIGNAL +45/+3", cls: "gold" }); }
      }
    }

    if (hasImplant("pair_bot") && ["pair", "two_pair", "full_house", "quads"].includes(evalRes.key)) {
      mult += 4;
      tags.push({ text: "ECHO +4M", cls: "gold" });
    }

    for (const c of allPlayed) {
      let cardChips = TIER_CHIPS[c.tier] || 10;
      if (bossRule === "heavy_filter" && c.tier <= 2) cardChips = Math.floor(cardChips / 2);
      chips += cardChips;
      if (c.suit === "slang" && bossRule !== "no_slang") { mult += 1; if (hasImplant("callejero")) mult += 3; }
      if (c.suit === "verb" && hasImplant("verb_drive")) chips += 24;
      if (c.suit === "noun" && hasImplant("noun_cache")) { chips += 20; mult += 1; }
      if (c.suit === "adj" && hasImplant("adj_prism")) mult += 2;
      if (c.tier >= 3 && hasImplant("hard_mode")) chips += 26;
      if (c.tier <= 2 && hasImplant("easy_burst")) mult += 3;
      if (c.mod === "holo") chips += 35;
      if (c.mod === "neon") mult += 4;
      if (c.mod === "glass") glassFactor *= 1.5;
    }

    if (glassFactor > 1) tags.push({ text: `GLASS ×${glassFactor.toFixed(2).replace(/\.00$/, "")}`, cls: "gold" });
    return { evalRes, isComplete, isExactFit, exactCount, playedEs, chips, mult, glassFactor, tags, regionalBonus, allPlayed };
  }

  // === RUN / NODE FLOW ===
  function startNewRun() {
    ensureAudio();
    sfx.execute();
    uidCounter = 1;

    state = {
      difficulty: selectedDiff,
      modismos: ALL_MODISMOS.filter((m) => m.pool === "starter").map((m) => ({ ...m })),
      wordMods: {},             // norm(word) -> "holo" | "neon" | "glass"
      decryptedNodeWords: new Set(), // stays revealed on cards for the current node
      studyLog: new Map(),      // norm(word) -> { word, meaning, suit, tier, note, region }
      implants: [],
      credits: 6,               // Start with ₵6 so players can immediately try Paid Decrypt!
      nodeIndex: 0,
      scene: null,
      sentence: null,
      usedSentenceIds: new Set(),
      hand: [],
      slotAssignments: [],
      flairUids: [],
      activeSlot: 0,
      sentenceDecrypted: false,
      peekMode: false,
      freePeekUsedThisNode: false,
      nodeScore: 0,
      totalScore: 0,
      handsLeft: 4,
      discardsLeft: 3,
      correctCount: 0,
      decodedCount: 0,
      peeksBought: 0,
      sortMode: "suit",
      endless: false,
    };

    $("title-screen").classList.remove("active");
    $("end-overlay").classList.add("hidden");
    $("game-screen").classList.add("active");
    startNode(0);
  }

  function startNode(idx) {
    state.nodeIndex = idx;
    state.scene = getNodeScene(idx);
    state.nodeScore = 0;
    state.handsLeft = 4;
    state.discardsLeft = 3 + (hasImplant("extra_disc") ? 1 : 0);
    state.usedSentenceIds = new Set();
    state.decryptedNodeWords = new Set();
    state.freePeekUsedThisNode = false;
    dealNextSentence();
    animateDeal = true;
    renderGame();
    animateDeal = false;
    if (state.scene.bossRule !== "none") showToast(state.scene.bossLabel);
    else showToast(`SCENE: ${state.scene.name}`);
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

  function logLearnedWord(card) {
    const key = norm(card.word);
    if (!state.studyLog.has(key)) {
      state.studyLog.set(key, {
        word: card.word,
        meaning: card.meaning,
        suit: card.suit,
        tier: card.tier,
        note: card.note || SUIT_META[card.suit]?.label || "Spanish",
        region: card.region || null,
      });
    }
  }

  // === PAID DECRYPT MECHANICS (₵1 CARD PEEK / ₵2 SENTENCE DECRYPT) ===
  function getCardPeekCost() {
    if (hasImplant("free_peek") && !state.freePeekUsedThisNode) return 0;
    return CARD_PEEK_COST;
  }

  function togglePeekMode() {
    const cost = getCardPeekCost();
    if (!state.peekMode && state.credits < cost) {
      sfx.wrong();
      showToast(`Need ₵${cost} to peek a word`);
      return;
    }
    const anyHidden = state.hand.some((c) => !state.decryptedNodeWords.has(norm(c.word)));
    if (!state.peekMode && !anyHidden) {
      showToast("All cards in this hand are already decrypted!");
      return;
    }
    state.peekMode = !state.peekMode;
    sfx.select();
    renderHand();
    renderPreview(false);
  }

  function decryptSingleCard(card) {
    const key = norm(card.word);
    if (state.decryptedNodeWords.has(key)) {
      showToast(`"${card.word}" = ${card.meaning}`);
      state.peekMode = false;
      renderHand();
      renderPreview(false);
      return;
    }
    const cost = getCardPeekCost();
    if (state.credits < cost) {
      sfx.wrong();
      showToast(`Need ₵${cost} to decrypt`);
      state.peekMode = false;
      renderHand();
      renderPreview(false);
      return;
    }
    if (cost === 0) state.freePeekUsedThisNode = true;
    else state.credits -= cost;
    state.peeksBought++;
    state.decryptedNodeWords.add(key);
    logLearnedWord(card);
    state.peekMode = false;
    sfx.decrypt();
    showToast(`DECRYPTED: ${card.word} → "${card.meaning}"`);
    renderGame();
  }

  function decryptFullSentence() {
    if (state.sentenceDecrypted) return;
    if (state.credits < SENTENCE_PEEK_COST) {
      sfx.wrong();
      showToast(`Need ₵${SENTENCE_PEEK_COST} to decrypt full sentence`);
      return;
    }
    state.credits -= SENTENCE_PEEK_COST;
    state.peeksBought++;
    state.sentenceDecrypted = true;
    state.peekMode = false;
    sfx.decrypt();
    showToast("Sentence decrypted! Match the blanks for EXACT FIT.");
    renderGame();
  }

  // === RENDERING ===
  function renderGame() {
    const sc = state.scene;
    const totalLabel = state.endless ? `${state.nodeIndex + 1}` : `${state.nodeIndex + 1}/${scenesData.length}`;
    $("hud-node").textContent = `NODE ${totalLabel}`;
    $("hud-node-name").textContent = sc.nodeName;
    $("hud-scene-name").textContent = sc.name;

    const bossEl = $("hud-boss-badge");
    if (sc.bossRule !== "none") { bossEl.textContent = sc.bossLabel; bossEl.classList.remove("hidden"); }
    else bossEl.classList.add("hidden");

    $("hud-credits").textContent = state.credits;
    $("hud-score-text").textContent = state.nodeScore.toLocaleString();
    $("hud-target-text").textContent = sc.target.toLocaleString();
    $("hud-hands").textContent = state.handsLeft;
    $("hud-discards").textContent = state.discardsLeft;
    $("hud-hp-fill").style.width = `${Math.min(100, Math.round((state.nodeScore / sc.target) * 100))}%`;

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

  function findNextOpenSlot() {
    const idx = state.slotAssignments.findIndex((uid) => uid === null);
    return idx === -1 ? null : idx;
  }

  function renderHand() {
    const grid = $("hand-grid");
    grid.innerHTML = "";
    const blanks = state.sentence.blanks;
    const openSuits = new Set(blanks.filter((_, i) => state.slotAssignments[i] === null).map((b) => b.suit));
    const canAddFlair = state.flairUids.length < MAX_FLAIR;

    state.hand.forEach((card, idx) => {
      const slotIdx = state.slotAssignments.indexOf(card.uid);
      const flairIdx = state.flairUids.indexOf(card.uid);
      const isSlotted = slotIdx !== -1;
      const isFlair = flairIdx !== -1;
      const isDecrypted = state.decryptedNodeWords.has(norm(card.word));
      const meta = SUIT_META[card.suit];

      const usableNow =
        (card.suit === "slang" && canAddFlair) ||
        (card.suit !== "slang" && openSuits.has(card.suit));

      const el = document.createElement("button");
      el.type = "button";
      el.className = "card";
      if (animateDeal) { el.classList.add("deal-in"); el.style.animationDelay = `${idx * 36}ms`; }
      if (isSlotted || isFlair) el.classList.add("selected");
      else if (state.peekMode && !isDecrypted) el.classList.add("peek-target");
      else if (!state.peekMode && !usableNow) el.classList.add("dimmed");
      if (card.mod) el.classList.add(`mod-${card.mod}`);
      el.dataset.suit = card.suit;

      let orderBadge = "";
      if (isSlotted) orderBadge = `<span class="card-order">${slotIdx + 1}</span>`;
      else if (isFlair) orderBadge = `<span class="card-order flair">★</span>`;

      const modPill = card.mod ? `<span class="card-mod-pill mod-${card.mod}-text">${MOD_META[card.mod].label}</span>` : "";
      let pips = "";
      for (let p = 1; p <= 5; p++) pips += `<span class="tier-pip ${p <= card.tier ? "on" : ""}"></span>`;

      const bottomLabel = card.suit === "slang" && card.region && REGION_META[card.region]
        ? `<span class="region-tag">${REGION_META[card.region].flag} ${card.region}</span>`
        : `<span>${meta.short}</span>`;

      const peekTag = isDecrypted ? `<div class="card-peek-en">${card.meaning}</div>` : "";

      el.innerHTML = `
        ${orderBadge}
        <div class="card-top">
          <span class="card-suit-icon">${meta.icon}</span>
          <div class="tier-wrap">
            <div class="tier-pips">${pips}</div>
            <span class="card-rank">T${card.tier}</span>
          </div>
        </div>
        <div class="card-mid">
          <div class="card-word">${card.word}</div>
          ${peekTag}
        </div>
        <div class="card-bottom">${modPill}${bottomLabel}</div>
      `;

      el.addEventListener("click", () => handleCardTap(card));
      grid.appendChild(el);
    });
  }

  function renderPreview(animatePop = true) {
    const sc = state.scene;
    const sent = state.sentence;
    const slottedCards = getSlottedCards();
    const flairCards = getFlairCards();
    const calc = calculateHandScore(sent, slottedCards, flairCards, sc.bossRule, false);

    $("hand-name").textContent = calc.evalRes.name;
    $("scene-sub").textContent = `SCENE: ${sc.name} · ${sent.blanks.length} BLANKS`;
    $("hand-chips").textContent = calc.chips;
    $("hand-mult").textContent = calc.glassFactor > 1
      ? `${(calc.mult * calc.glassFactor).toFixed(1).replace(/\.0$/, "")}`
      : `${calc.mult}`;

    if (animatePop && calc.allPlayed.length > 0) {
      popEl($("hand-chips"));
      popEl($("hand-mult"));
    }

    // Decrypted English Sentence Banner
    const enBanner = $("decrypted-en-banner");
    if (state.sentenceDecrypted) {
      enBanner.innerHTML = `<span>EN</span> ${sent.en}`;
      enBanner.classList.remove("hidden");
    } else {
      enBanner.classList.add("hidden");
    }

    // Sentence Cloze Board (preserving leading/trailing punctuation around blanks)
    const board = $("sentence-board");
    board.innerHTML = "";
    board.classList.toggle("complete", calc.isComplete);

    const blankByToken = new Map();
    sent.blanks.forEach((b, i) => blankByToken.set(b.tokenIndex, { blank: b, idx: i }));

    for (let i = 0; i < sent.tokens.length; i++) {
      const tok = sent.tokens[i];
      if (!blankByToken.has(i)) {
        const span = document.createElement("span");
        span.className = "tpl-text";
        span.textContent = tok;
        board.appendChild(span);
        continue;
      }

      const { blank, idx } = blankByToken.get(i);
      const { lead, trail } = splitTokenPunct(tok);

      if (lead) {
        const lSpan = document.createElement("span");
        lSpan.className = "tpl-text";
        lSpan.textContent = lead;
        board.appendChild(lSpan);
      }

      const card = slottedCards[idx];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `tpl-slot slot-${blank.suit}`;

      if (card) {
        btn.classList.add("filled", `card-${card.suit}`);
        let disp = card.word;
        if (i === 0 && disp.length > 0) disp = disp.charAt(0).toUpperCase() + disp.slice(1);
        btn.textContent = disp;
        btn.title = "Tap to remove from blank";
        btn.addEventListener("click", () => clearSlot(idx));
      } else {
        if (state.activeSlot === idx) btn.classList.add("active-target");
        const meta = SUIT_META[blank.suit];
        btn.textContent = `${meta.icon} ${meta.short}`;
        btn.title = `Target blank ${idx + 1} (${meta.label})`;
        btn.addEventListener("click", () => {
          state.activeSlot = idx;
          sfx.select();
          renderPreview(false);
        });
      }
      board.appendChild(btn);

      if (trail) {
        const tSpan = document.createElement("span");
        tSpan.className = "tpl-punct";
        tSpan.textContent = trail;
        board.appendChild(tSpan);
      }
    }

    // Optional Modismo Flair Row
    const flairRow = $("flair-row");
    flairRow.innerHTML = `<span class="flair-label">STREET FLAIR (OPTIONAL):</span>`;
    for (let f = 0; f < MAX_FLAIR; f++) {
      const fc = flairCards[f];
      const pill = document.createElement("button");
      pill.type = "button";
      pill.className = `flair-pill ${fc ? "filled" : ""}`;
      if (fc) {
        const flag = fc.region && REGION_META[fc.region] ? `${REGION_META[fc.region].flag} ` : "★ ";
        pill.textContent = `${flag}¡${fc.word}! ×`;
        pill.title = "Tap to remove Modismo";
        pill.addEventListener("click", () => removeFlair(fc.uid));
      } else {
        pill.textContent = "+ ★ MODISMO";
        pill.title = "Tap a gold Modismo card in your hand to add street flair & boost poker rank";
        pill.addEventListener("click", () => showToast("Tap a gold ★ Modismo card below to attach it!"));
      }
      flairRow.appendChild(pill);
    }

    // Paid Decrypt Buttons
    const peekCost = getCardPeekCost();
    const peekCardBtn = $("btn-peek-card");
    const anyHiddenCard = state.hand.some((c) => !state.decryptedNodeWords.has(norm(c.word)));
    peekCardBtn.innerHTML = peekCost === 0
      ? `👁 PEEK WORD <strong>FREE</strong>`
      : `👁 PEEK WORD <strong>₵${peekCost}</strong>`;
    peekCardBtn.classList.toggle("active", state.peekMode);
    peekCardBtn.disabled = !state.peekMode && (state.credits < peekCost || !anyHiddenCard);

    const peekSentBtn = $("btn-peek-sentence");
    peekSentBtn.innerHTML = state.sentenceDecrypted
      ? `✓ SENTENCE DECRYPTED`
      : `🔑 DECRYPT SENTENCE <strong>₵${SENTENCE_PEEK_COST}</strong>`;
    peekSentBtn.disabled = state.sentenceDecrypted || state.credits < SENTENCE_PEEK_COST;

    $("peek-banner").classList.toggle("hidden", !state.peekMode);

    // Tags & Hint
    const tagsEl = $("hand-tags");
    tagsEl.innerHTML = "";
    for (const tag of calc.tags) {
      const span = document.createElement("span");
      span.className = `tag-pill ${tag.cls}`;
      span.textContent = tag.text;
      tagsEl.appendChild(span);
    }

    const rem = sent.blanks.length - slottedCards.filter(Boolean).length;
    $("composer-hint").textContent = rem === 0
      ? "READY TO EXECUTE"
      : `${rem} BLANK${rem === 1 ? "" : "S"} LEFT`;

    $("execute-count").textContent = slottedCards.filter(Boolean).length;
    $("execute-total").textContent = sent.blanks.length;
    $("btn-execute").disabled = !calc.isComplete || state.handsLeft <= 0;

    const redrawBtn = $("btn-redraw");
    redrawBtn.disabled = state.discardsLeft <= 0;
    redrawBtn.textContent = `NEW HAND (${state.discardsLeft})`;
  }

  // === CARD & SLOT INTERACTIONS ===
  function handleCardTap(card) {
    if (state.peekMode) {
      decryptSingleCard(card);
      return;
    }

    // Gold Modismo -> toggles Street Flair slot
    if (card.suit === "slang") {
      const fIdx = state.flairUids.indexOf(card.uid);
      if (fIdx !== -1) {
        state.flairUids.splice(fIdx, 1);
        sfx.unselect();
      } else {
        if (state.flairUids.length >= MAX_FLAIR) {
          showToast(`Max ${MAX_FLAIR} Modismos per hand`);
          return;
        }
        state.flairUids.push(card.uid);
        sfx.select();
      }
      renderHand();
      renderPreview(true);
      return;
    }

    // Already slotted -> remove
    const existingSlot = state.slotAssignments.indexOf(card.uid);
    if (existingSlot !== -1) {
      state.slotAssignments[existingSlot] = null;
      state.activeSlot = existingSlot;
      sfx.unselect();
      renderHand();
      renderPreview(false);
      return;
    }

    const blanks = state.sentence.blanks;

    // 1. Try active blank if empty & matching suit
    if (
      state.activeSlot !== null &&
      state.slotAssignments[state.activeSlot] === null &&
      blanks[state.activeSlot] &&
      blanks[state.activeSlot].suit === card.suit
    ) {
      state.slotAssignments[state.activeSlot] = card.uid;
      state.activeSlot = findNextOpenSlot();
      sfx.select();
      renderHand();
      renderPreview(true);
      return;
    }

    // 2. Otherwise snap into first matching empty blank
    for (let i = 0; i < blanks.length; i++) {
      if (state.slotAssignments[i] === null && blanks[i].suit === card.suit) {
        state.slotAssignments[i] = card.uid;
        state.activeSlot = findNextOpenSlot();
        sfx.select();
        renderHand();
        renderPreview(true);
        return;
      }
    }

    shakeEl($("sentence-board"));
    showToast(`No open ${SUIT_META[card.suit].label} blank in this sentence`);
  }

  function clearSlot(idx) {
    if (state.slotAssignments[idx] === null) return;
    state.slotAssignments[idx] = null;
    state.activeSlot = idx;
    sfx.unselect();
    renderHand();
    renderPreview(false);
  }

  function removeFlair(uid) {
    const idx = state.flairUids.indexOf(uid);
    if (idx === -1) return;
    state.flairUids.splice(idx, 1);
    sfx.unselect();
    renderHand();
    renderPreview(false);
  }

  function clearSelection() {
    if (!state.slotAssignments.some(Boolean) && state.flairUids.length === 0) return;
    state.slotAssignments = state.slotAssignments.map(() => null);
    state.flairUids = [];
    state.activeSlot = 0;
    state.peekMode = false;
    sfx.unselect();
    renderHand();
    renderPreview(false);
  }

  function redrawNewHand() {
    if (state.discardsLeft <= 0) return;
    sfx.discard();
    state.discardsLeft--;
    dealNextSentence(state.sentence.id);
    animateDeal = true;
    renderGame();
    animateDeal = false;
    showToast("Fresh sentence dealt!");
  }

  // === PHASE 2: MODE PICKER & DECODE RUSH ===
  function openModePicker() {
    const sc = state.scene;
    const sent = state.sentence;
    const slottedCards = getSlottedCards();
    const flairCards = getFlairCards();
    const calc = calculateHandScore(sent, slottedCards, flairCards, sc.bossRule, true);
    if (!calc.isComplete || state.handsLeft <= 0) {
      shakeEl($("sentence-board"));
      return;
    }

    sfx.execute();
    state.peekMode = false;
    pendingExecution = { sc, sent, slottedCards, flairCards, calc };

    $("mode-phrase-text").textContent = calc.playedEs;
    const fitBadge = $("mode-fit-badge");
    if (calc.isExactFit) {
      fitBadge.textContent = "✓ EXACT SENTENCE FIT (+55/+3)";
      fitBadge.className = "terminal-pill lime";
    } else {
      fitBadge.textContent = `PARTIAL FIT (${calc.exactCount}/${sent.blanks.length} EXACT)`;
      fitBadge.className = "terminal-pill amber";
    }

    if (state.sentenceDecrypted) {
      $("mode-sent-mult").textContent = "UP TO ×1.60 (PEEKED)";
      $("mode-sent-desc").textContent = "Already decrypted this hand — still awards +0.25× + speed bonus!";
    } else {
      $("mode-sent-mult").textContent = "UP TO ×1.90";
      $("mode-sent-desc").textContent = "1 fast check: pick the authentic English translation of this sentence.";
    }

    $("mode-overlay").classList.remove("hidden");
  }

  function buildSentenceChoices(targetSent) {
    const otherSameScene = state.scene.sentences
      .filter((s) => s.id !== targetSent.id && s.en !== targetSent.en)
      .map((s) => s.en);
    const otherAll = scenesData
      .flatMap((sc) => sc.sentences)
      .filter((s) => s.id !== targetSent.id && s.en !== targetSent.en)
      .map((s) => s.en);

    const distractors = [];
    for (const en of shuffle(otherSameScene)) {
      if (distractors.length >= 3) break;
      if (!distractors.includes(en)) distractors.push(en);
    }
    for (const en of shuffle(otherAll)) {
      if (distractors.length >= 3) break;
      if (!distractors.includes(en)) distractors.push(en);
    }
    return shuffle([targetSent.en, ...distractors.slice(0, 3)]);
  }

  function buildWordChoices(card) {
    const pool = [
      ...getSceneVocab(state.scene),
      ...getAllVocabAcrossScenes(),
      ...ALL_MODISMOS,
    ].filter(
      (w) =>
        w.suit === card.suit &&
        norm(w.word) !== norm(card.word) &&
        w.meaning.toLowerCase() !== card.meaning.toLowerCase()
    );
    const uniq = Array.from(new Set(pool.map((w) => w.meaning)));
    return shuffle([card.meaning, ...shuffle(uniq).slice(0, 3)]);
  }

  function startDecodeRush(mode) {
    if (!pendingExecution) return;
    const { sc, sent, calc } = pendingExecution;
    pendingExecution = null;
    $("mode-overlay").classList.add("hidden");

    const cards = calc.allPlayed;
    const queue = [];
    if (mode === "words" || mode === "both") {
      for (const c of cards) queue.push({ kind: "word", card: c });
    }
    if (mode === "sentence" || mode === "both") {
      queue.push({ kind: "sentence", sent, choices: buildSentenceChoices(sent) });
    }

    let totalTime = mode === "sentence" ? 6.8 : mode === "words" ? 3.8 + cards.length * 1.35 : 6.8 + cards.length * 1.35;
    if (hasImplant("reflex_cpu")) totalTime += 2.5;
    if (sc.bossRule === "time_crunch") totalTime = Math.max(3.5, totalTime - 2.0);

    decodeState = {
      mode,
      sent,
      cards,
      calc,
      sentenceWasDecrypted: state.sentenceDecrypted,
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
    const sentGain = d.sentenceWasDecrypted ? 0.25 : 0.55;
    const syncGain = d.sentenceWasDecrypted ? 0.45 : 0.8;

    if (d.mode === "sentence") {
      if (d.sentenceOk) m += sentGain + reflexBonus;
    } else if (d.mode === "words") {
      m += d.wordCorrect * 0.3;
      if (d.wordCorrect === d.cards.length && d.cards.length > 0) m += 0.5 + reflexBonus;
    } else {
      m += d.wordCorrect * 0.3;
      if (d.wordCorrect === d.cards.length && d.cards.length > 0) m += 0.5;
      if (d.sentenceOk) m += syncGain + reflexBonus;
    }

    if (d.timeLeft > 0 && (d.wordCorrect > 0 || d.sentenceOk === true)) {
      m += Math.min(0.35, (d.timeLeft / d.totalTime) * 0.35);
    }
    return Math.round(m * 100) / 100;
  }

  function tickDecodeTimer() {
    const d = decodeState; if (!d) return;
    const now = performance.now(), dt = (now - d.lastTick) / 1000;
    d.lastTick = now;
    d.timeLeft = Math.max(0, d.timeLeft - dt);
    const pct = (d.timeLeft / d.totalTime) * 100;
    $("decode-timer-fill").style.width = `${pct}%`;
    $("decode-timer-text").textContent = `${d.timeLeft.toFixed(1)}s`;
    $("decode-overlay").querySelector(".modal").classList.toggle("urgent", pct < 30);

    if (d.timeLeft <= 0) {
      while (d.index < d.queue.length) {
        const q = d.queue[d.index];
        if (q.kind === "word") { d.wordResults.push({ card: q.card, ok: false }); logLearnedWord(q.card); state.decodedCount++; }
        else { d.sentenceOk = false; for (const c of d.cards) logLearnedWord(c); state.decodedCount++; }
        d.index++;
      }
      finishDecode();
    }
  }

  function showDecodePrompt() {
    const d = decodeState; if (!d) return;
    const q = d.queue[d.index];
    $("decode-progress").textContent = `${d.index + 1} / ${d.queue.length}`;
    $("decode-streak").textContent = d.streak;
    $("decode-mult-preview").textContent = `×${computeDecodeMult(d).toFixed(2)}`;
    $("decode-pop").classList.add("hidden");

    const suitEl = $("decode-card-suit"), choicesWrap = $("decode-choices");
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
      buildWordChoices(q.card).forEach((meaning, idx) => {
        const btn = document.createElement("button");
        btn.type = "button"; btn.className = "choice-btn"; btn.dataset.choiceIndex = String(idx); btn.textContent = meaning;
        btn.addEventListener("click", () => handleDecodeAnswer(btn, meaning === q.card.meaning, q));
        choicesWrap.appendChild(btn);
      });
    } else {
      $("decode-phase-badge").textContent = d.mode === "both" ? "FULL SYNC // SENTENCE" : "DECODE // SENTENCE";
      suitEl.className = "badge suit-noun";
      suitEl.textContent = "AUTHENTIC SENTENCE";
      $("decode-word").textContent = q.sent.es;
      $("decode-sub").textContent = "Pick the matching English translation";
      choicesWrap.className = "decode-choices";
      q.choices.forEach((opt, idx) => {
        const btn = document.createElement("button");
        btn.type = "button"; btn.className = "choice-btn"; btn.dataset.choiceIndex = String(idx); btn.textContent = opt;
        btn.addEventListener("click", () => handleDecodeAnswer(btn, opt === q.sent.en, q));
        choicesWrap.appendChild(btn);
      });
    }
  }

  function handleDecodeAnswer(btn, ok, q) {
    const d = decodeState; if (!d || d.busy) return;
    d.busy = true; state.decodedCount++;
    if (q.kind === "word") { logLearnedWord(q.card); d.wordResults.push({ card: q.card, ok }); if (ok) d.wordCorrect++; }
    else { for (const c of d.cards) logLearnedWord(c); d.sentenceOk = ok; }

    if (ok) {
      d.streak++; state.correctCount++; btn.classList.add("correct"); sfx.correct();
      const pop = $("decode-pop");
      pop.textContent = q.kind === "sentence"
        ? (d.mode === "both" ? (d.sentenceWasDecrypted ? "+0.45× SYNC" : "+0.80× SYNC!") : (d.sentenceWasDecrypted ? "+0.25×" : "+0.55×"))
        : "+0.30×";
      pop.classList.remove("hidden");
    } else {
      d.streak = 0; btn.classList.add("wrong"); sfx.wrong(); shakeEl($("decode-overlay").querySelector(".modal"));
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
    const d = decodeState; if (!d) return;
    clearInterval(d.timerId); decodeState = null;
    $("decode-overlay").classList.add("hidden");

    const decodeMult = computeDecodeMult(d);
    const finalScore = Math.max(0, Math.round(d.calc.chips * d.calc.mult * d.calc.glassFactor * decodeMult));

    state.handsLeft--;
    state.nodeScore += finalScore;
    state.totalScore += finalScore;
    saveRecord(state.totalScore, state.nodeIndex + 1);

    // Handle GLASS mod shatter chance
    const shattered = [];
    for (const c of d.cards) {
      if (c.mod === "glass" && Math.random() < 0.25) {
        shattered.push(c.word);
        delete state.wordMods[norm(c.word)];
      }
    }

    // Prepare next sentence in the scene
    dealNextSentence(d.sent.id);

    $("result-hand-name").textContent = d.calc.isExactFit
      ? `${d.calc.evalRes.name} · EXACT FIT!`
      : d.calc.evalRes.name;

    $("result-phrase-es").textContent = d.sent.es;
    $("result-phrase-en").textContent = d.sent.en;
    $("result-fit-note").textContent = d.calc.isExactFit
      ? "✓ PERFECT NATIVE MATCH (+55 Chips / +3 Mult)"
      : `YOU PLAYED: "${d.calc.playedEs}" (${d.calc.exactCount}/${d.sent.blanks.length} exact blanks)`;

    const glassTxt = d.calc.glassFactor > 1 ? ` × ${d.calc.glassFactor.toFixed(2).replace(/\.00$/, "")} GLASS` : "";
    const modeLabel = d.mode === "both" ? "Full Sync" : d.mode === "sentence" ? "Sentence Decode" : "Word Decode";
    $("result-breakdown").innerHTML = `<div>${d.calc.chips} Chips × ${d.calc.mult} Mult${glassTxt}</div><div>${modeLabel} → <strong>×${decodeMult.toFixed(2)}</strong></div>`;

    const shatterEl = $("result-shatter");
    if (shattered.length) { shatterEl.textContent = `GLASS MOD SHATTERED ON: ${shattered.join(", ")}`; shatterEl.classList.remove("hidden"); }
    else shatterEl.classList.add("hidden");

    const factBox = $("result-country-fact");
    if (d.calc.regionalBonus) {
      const meta = d.calc.regionalBonus.meta, fact = meta.facts[Math.floor(Math.random() * meta.facts.length)];
      factBox.innerHTML = `<div class="country-fact-head">${meta.flag} ${meta.name.toUpperCase()} VIBE UNLOCKED</div><p>${fact}</p>`;
      factBox.classList.remove("hidden");
    } else factBox.classList.add("hidden");

    const rev = $("result-cards-review");
    rev.innerHTML = "";
    for (const c of d.cards) {
      const wr = d.wordResults.find((r) => r.card.uid === c.uid), ok = wr ? wr.ok : d.sentenceOk === true;
      const regBadge = c.region && REGION_META[c.region] ? ` ${REGION_META[c.region].flag}` : "";
      const row = document.createElement("div"); row.className = `review-row ${ok ? "ok" : "bad"}`;
      row.innerHTML = `<div><strong>${c.word}${regBadge}</strong><small>T${c.tier} · ${c.note || SUIT_META[c.suit].label}</small></div><div style="text-align:right"><span>${ok ? "✓" : "✗"} ${c.meaning}</span></div>`;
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
    const sc = state.scene;
    if (state.nodeScore >= sc.target) {
      sfx.breach();
      const earned = sc.reward + state.handsLeft;
      state.credits += earned;
      saveRecord(state.totalScore, state.nodeIndex + 1);
      if (!state.endless && state.nodeIndex === scenesData.length - 1) showEndScreen(true, earned);
      else openShop(earned);
      return;
    }
    if (state.handsLeft <= 0) { sfx.fail(); showEndScreen(false, 0); }
  }

  // === BLACK-MARKET SHOP ===
  function rollShopInventory() {
    const ownedImpIds = new Set(state.implants.map((i) => i.id));
    const ownedModismos = new Set(state.modismos.map((m) => norm(m.word)));
    const availImplants = shuffle(IMPLANTS_POOL.filter((i) => !ownedImpIds.has(i.id))).slice(0, 2);
    const availModismos = shuffle(ALL_MODISMOS.filter((m) => !ownedModismos.has(norm(m.word)))).slice(0, 2);
    shopState = {
      implants: availImplants.map((item) => ({ ...item, sold: false })),
      cards: availModismos.map((item) => ({ ...item, cost: 3, sold: false })),
      upgradeCost: 4,
    };
  }

  function openShop(earned) {
    rollShopInventory();
    $("shop-node-cleared").textContent = `${state.scene.nodeName} BREACHED (+₵${earned})`;
    renderShop();
    $("shop-overlay").classList.remove("hidden");
  }

  function renderShop() {
    $("shop-credits").textContent = state.credits;
    $("shop-upgrade-price").textContent = `₵${shopState.upgradeCost}`;
    $("shop-upgrade-btn").disabled = state.credits < shopState.upgradeCost;
    $("shop-reroll-btn").disabled = state.credits < 2;

    const impWrap = $("shop-implants"); impWrap.innerHTML = "";
    for (const item of shopState.implants) {
      const card = document.createElement("div"); card.className = `shop-item ${item.sold ? "sold" : ""}`;
      const cantBuy = item.sold || state.credits < item.cost || state.implants.length >= MAX_IMPLANTS;
      card.innerHTML = `<div><strong>${item.name}</strong><p>${item.desc}</p></div><button class="btn btn-sm ${cantBuy ? "btn-ghost" : "btn-amber"}" ${cantBuy ? "disabled" : ""}>${item.sold ? "OWNED" : state.implants.length >= MAX_IMPLANTS ? "FULL" : `BUY ₵${item.cost}`}</button>`;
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

    const cardWrap = $("shop-cards"); cardWrap.innerHTML = "";
    if (shopState.cards.length === 0) {
      cardWrap.innerHTML = `<div class="mono-dim" style="grid-column:1/-1;padding:6px">All regional modismos owned!</div>`;
    }
    for (const item of shopState.cards) {
      const meta = SUIT_META[item.suit];
      const regTxt = item.region && REGION_META[item.region] ? ` ${REGION_META[item.region].flag} ${item.region}` : "";
      const card = document.createElement("div"); card.className = `shop-item ${item.sold ? "sold" : ""}`;
      const cantBuy = item.sold || state.credits < item.cost;
      card.innerHTML = `<div><span class="badge suit-${item.suit}">${meta.icon} T${item.tier}${regTxt}</span><strong style="display:block;margin-top:5px">${item.word}</strong><p>${item.meaning} — ${item.note}</p></div><button class="btn btn-sm ${cantBuy ? "btn-ghost" : "btn-primary"}" ${cantBuy ? "disabled" : ""}>${item.sold ? "ADDED" : `ADD ₵${item.cost}`}</button>`;
      card.querySelector("button").addEventListener("click", () => {
        if (cantBuy) return;
        state.credits -= item.cost;
        state.modismos.push({ ...item });
        logLearnedWord(item);
        item.sold = true;
        sfx.buy();
        showToast(`Added "${item.word}" to Modismos!`);
        renderShop();
      });
      cardWrap.appendChild(card);
    }
  }

  function openModPicker() {
    if (state.credits < shopState.upgradeCost) return;
    const nextScene = getNodeScene(state.nodeIndex + 1);
    const nextVocab = shuffle(getSceneVocab(nextScene)).slice(0, 2);
    const modismoChoices = shuffle(state.modismos).slice(0, 2);
    const candidates = [...modismoChoices, ...nextVocab].slice(0, 4);

    const modType = ["holo", "neon", "glass"][Math.floor(Math.random() * 3)];
    const mod = MOD_META[modType];
    $("pick-title").textContent = `APPLY ${mod.label} (${mod.desc})`;
    $("pick-subtitle").textContent = `Enhance 1 Modismo or upcoming ${nextScene.name} word for ₵${shopState.upgradeCost}.`;
    const grid = $("pick-grid"); grid.innerHTML = "";

    for (const c of candidates) {
      const meta = SUIT_META[c.suit];
      const regTxt = c.region && REGION_META[c.region] ? ` ${REGION_META[c.region].flag}` : "";
      const curMod = state.wordMods[norm(c.word)];
      const btn = document.createElement("button"); btn.type = "button"; btn.className = "shop-item"; btn.style.cursor = "pointer";
      btn.innerHTML = `<span class="badge suit-${c.suit}">${meta.icon} T${c.tier}${regTxt}</span><strong>${c.word}</strong><p>${c.meaning}${curMod ? ` · [was ${MOD_META[curMod].label}]` : ""}</p>`;
      btn.addEventListener("click", () => {
        state.credits -= shopState.upgradeCost;
        state.wordMods[norm(c.word)] = modType;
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

  // === STUDY LOG & MODISMOS VIEWER ===
  function renderDeckModal() {
    const learned = Array.from(state.studyLog.values());
    $("deck-stats").textContent = `${learned.length} learned · ${state.modismos.length} Modismos · ${state.peeksBought} decrypted`;
    $("deck-study-toggle").textContent = showSceneInLog ? "SHOW STUDY LOG" : "SHOW SCENE WORDS";
    const list = $("deck-list"); list.innerHTML = "";

    const rows = showSceneInLog
      ? getSceneVocab(state.scene)
      : [...state.modismos, ...learned.filter((l) => l.suit !== "slang")];

    if (rows.length === 0) {
      list.innerHTML = `<div class="mono-dim" style="text-align:center;padding:18px">Play hands or tap 👁 PEEK WORD (₵1) to log Spanish words here.</div>`;
      return;
    }

    const sorted = rows.slice().sort((a, b) => {
      const d = SUIT_META[a.suit].order - SUIT_META[b.suit].order;
      return d !== 0 ? d : a.tier - b.tier;
    });

    for (const c of sorted) {
      const meta = SUIT_META[c.suit];
      const regTxt = c.region && REGION_META[c.region] ? ` ${REGION_META[c.region].flag}` : "";
      const key = norm(c.word);
      const isKnown = c.suit === "slang" || state.studyLog.has(key) || state.decryptedNodeWords.has(key);
      const mod = state.wordMods[key];
      const row = document.createElement("div"); row.className = "deck-row";
      row.innerHTML = `
        <div>
          <span class="badge suit-${c.suit}">${meta.icon} T${c.tier}${regTxt}</span>
          <strong style="margin-left:6px">${c.word}</strong>
          ${mod ? `<span class="mod-${mod}-text" style="margin-left:5px;font-family:var(--font-mono);font-size:0.64rem">[${MOD_META[mod].label}]</span>` : ""}
        </div>
        <div style="text-align:right">
          <div>${isKnown ? c.meaning : "???"}</div>
          <small>${isKnown ? (c.note || meta.label) : "Decode or Peek (₵1) to reveal"}</small>
        </div>
      `;
      list.appendChild(row);
    }
  }

  // === END SCREEN ===
  function showEndScreen(victory, earned) {
    const title = $("end-title"), sub = $("end-subtitle"), contBtn = $("btn-end-continue");
    if (victory) {
      title.innerHTML = `CORE<span> BREACHED</span>`;
      sub.textContent = `All ${scenesData.length} Spanish Scenes cleared on ${DIFF_MODES[state.difficulty].label}! Earned ₵${earned}.`;
      contBtn.classList.remove("hidden");
    } else {
      title.innerHTML = `FIREWALL<span> HELD</span>`;
      sub.textContent = `Disconnected at ${state.scene.nodeName} (${state.scene.name}).`;
      contBtn.classList.add("hidden");
    }
    const acc = state.decodedCount > 0 ? Math.round((state.correctCount / state.decodedCount) * 100) : 0;
    $("end-stats").innerHTML = `
      <div class="stat-box"><span>TOTAL CHIPS</span><strong>${state.totalScore.toLocaleString()}</strong></div>
      <div class="stat-box"><span>SCENES CLEARED</span><strong>${victory ? state.nodeIndex + 1 : state.nodeIndex}</strong></div>
      <div class="stat-box"><span>DECODE ACC</span><strong>${acc}%</strong></div>
      <div class="stat-box"><span>WORDS LEARNED</span><strong>${state.studyLog.size}</strong></div>
    `;
    $("end-overlay").classList.remove("hidden");
  }

  // === INIT & EVENTS ===
  function init() {
    const rec = loadStorage();
    if (rec.bestScore > 0) $("title-best").textContent = `BEST RUN: ${rec.bestScore.toLocaleString()} CHIPS · NODE ${rec.bestNode}`;

    $("diff-selector").querySelectorAll(".diff-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedDiff = btn.dataset.diff;
        $("diff-selector").querySelectorAll(".diff-btn").forEach((b) => b.classList.toggle("active", b === btn));
        sfx.select();
      });
    });

    $("btn-start").addEventListener("click", startNewRun);
    $("btn-sort-suit").addEventListener("click", () => sortHand("suit"));
    $("btn-sort-tier").addEventListener("click", () => sortHand("tier"));
    $("btn-clear").addEventListener("click", clearSelection);
    $("btn-redraw").addEventListener("click", redrawNewHand);
    $("btn-execute").addEventListener("click", openModePicker);

    $("btn-peek-card").addEventListener("click", togglePeekMode);
    $("btn-peek-cancel").addEventListener("click", () => { state.peekMode = false; renderHand(); renderPreview(false); });
    $("btn-peek-sentence").addEventListener("click", decryptFullSentence);

    $("btn-mode-sentence").addEventListener("click", () => startDecodeRush("sentence"));
    $("btn-mode-words").addEventListener("click", () => startDecodeRush("words"));
    $("btn-mode-both").addEventListener("click", () => startDecodeRush("both"));
    $("btn-mode-cancel").addEventListener("click", () => { pendingExecution = null; $("mode-overlay").classList.add("hidden"); });

    $("btn-result-continue").addEventListener("click", closeResultAndAdvance);

    $("shop-upgrade-btn").addEventListener("click", openModPicker);
    $("shop-reroll-btn").addEventListener("click", () => { if (state.credits < 2) return; state.credits -= 2; sfx.select(); rollShopInventory(); renderShop(); });
    $("btn-next-node").addEventListener("click", () => { sfx.execute(); $("shop-overlay").classList.add("hidden"); startNode(state.nodeIndex + 1); });
    $("btn-pick-cancel").addEventListener("click", () => $("pick-overlay").classList.add("hidden"));

    $("btn-deck").addEventListener("click", () => { renderDeckModal(); $("deck-overlay").classList.remove("hidden"); });
    $("deck-study-toggle").addEventListener("click", () => { showSceneInLog = !showSceneInLog; renderDeckModal(); });
    $("btn-deck-close").addEventListener("click", () => $("deck-overlay").classList.add("hidden"));

    $("btn-rules").addEventListener("click", () => $("rules-overlay").classList.remove("hidden"));
    $("btn-rules-close").addEventListener("click", () => $("rules-overlay").classList.add("hidden"));

    $("btn-mute").addEventListener("click", () => { muted = !muted; $("btn-mute").classList.toggle("muted", muted); $("btn-mute").textContent = muted ? "OFF" : "SFX"; });
    $("btn-end-continue").addEventListener("click", () => { state.endless = true; $("end-overlay").classList.add("hidden"); openShop(0); });
    $("btn-end-restart").addEventListener("click", startNewRun);

    window.addEventListener("keydown", (e) => {
      if (decodeState && ["1", "2", "3", "4"].includes(e.key)) {
        const btn = $("decode-choices").querySelector(`[data-choice-index="${Number(e.key) - 1}"]`);
        if (btn) btn.click();
        return;
      }
      if (e.key === "Escape") {
        if (state && state.peekMode) { state.peekMode = false; renderHand(); renderPreview(false); return; }
        $("mode-overlay").classList.add("hidden");
        $("pick-overlay").classList.add("hidden");
        $("deck-overlay").classList.add("hidden");
        $("rules-overlay").classList.add("hidden");
        return;
      }
      if ((e.key === "Enter" || e.key === " ") && !$("result-overlay").classList.contains("hidden")) {
        e.preventDefault();
        closeResultAndAdvance();
      }
    });

    loadScenesDatabase();
  }

  init();
})();
