(() => {
  "use strict";

  // === AUDIO (ZERO-ASSET WEB AUDIO SYNTH) ===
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

  function beep(freq = 440, dur = 0.08, type = "sine", vol = 0.06, slideTo = null) {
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
    select: () => beep(520, 0.055, "triangle", 0.05, 680),
    unselect: () => beep(360, 0.05, "triangle", 0.04, 280),
    discard: () => beep(220, 0.14, "sawtooth", 0.04, 110),
    execute: () => { beep(420, 0.1, "square", 0.04, 840); setTimeout(() => beep(640, 0.12, "triangle", 0.05, 980), 60); },
    correct: () => { beep(660, 0.09, "triangle", 0.07, 990); },
    wrong: () => beep(180, 0.18, "sawtooth", 0.06, 95),
    breach: () => {
      beep(392, 0.12, "square", 0.06);
      setTimeout(() => beep(523.25, 0.12, "square", 0.06), 90);
      setTimeout(() => beep(783.99, 0.24, "triangle", 0.08), 180);
    },
    buy: () => { beep(720, 0.07, "sine", 0.06, 1080); },
    fail: () => { beep(240, 0.22, "sawtooth", 0.06, 90); },
  };

  // === CONSTANTS & NODE LADDER ===
  const BASE_NODES = [
    { name: "GATEWAY-01",  target: 250,  reward: 6,  bossRule: "none",         bossLabel: "" },
    { name: "PROXY-02",    target: 550,  reward: 7,  bossRule: "none",         bossLabel: "" },
    { name: "ICE-BREAKER", target: 950,  reward: 9,  bossRule: "no_slang",     bossLabel: "BOSS: NO SLANG BONUS OR WILD SUIT" },
    { name: "CIPHER-04",   target: 1500, reward: 9,  bossRule: "none",         bossLabel: "" },
    { name: "PULSE-WALL",  target: 2300, reward: 11, bossRule: "time_crunch",  bossLabel: "BOSS: -2.5s DECODE TIMER" },
    { name: "CORE NEXUS",  target: 3600, reward: 15, bossRule: "heavy_filter", bossLabel: "BOSS: 1–2 SYLL CARDS HALVED" },
  ];

  const BOSS_ROTATION = [
    { bossRule: "no_slang",     bossLabel: "BOSS: NO SLANG BONUS OR WILD SUIT" },
    { bossRule: "time_crunch",  bossLabel: "BOSS: -2.5s DECODE TIMER" },
    { bossRule: "heavy_filter", bossLabel: "BOSS: 1–2 SYLL CARDS HALVED" },
  ];

  const MAX_HAND_SIZE = 8;
  const MAX_SELECT = 5;
  const MAX_IMPLANTS = 4;

  // === STATE ===
  let uidCounter = 1;
  let state = null;
  let decodeState = null;
  let shopState = null;
  let studyShowAll = false;
  let toastTimer = null;

  function loadStorage() {
    try {
      return {
        bestScore: Number(localStorage.getItem("palabratro_best_score") || 0),
        bestNode: Number(localStorage.getItem("palabratro_best_node") || 0),
      };
    } catch {
      return { bestScore: 0, bestNode: 0 };
    }
  }

  function saveRecord(score, nodeIdx) {
    try {
      const prev = loadStorage();
      if (score > prev.bestScore) localStorage.setItem("palabratro_best_score", String(score));
      if (nodeIdx > prev.bestNode) localStorage.setItem("palabratro_best_node", String(nodeIdx));
    } catch {}
  }

  // === HELPERS ===
  const $ = (id) => document.getElementById(id);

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

  function getNodeConfig(nodeIndex) {
    if (nodeIndex < BASE_NODES.length) return BASE_NODES[nodeIndex];
    const extra = nodeIndex - BASE_NODES.length + 1;
    const target = Math.round(BASE_NODES[BASE_NODES.length - 1].target * Math.pow(1.55, extra) / 50) * 50;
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
    toastTimer = setTimeout(() => t.classList.add("hidden"), 2000);
  }

  function shakeEl(el) {
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
  }

  // === POKER + SINTAXIS EVALUATION ===
  function evaluateHand(cards, bossRule) {
    const n = cards.length;
    if (n === 0) {
      return { name: "TAP UP TO 5 CARDS", key: "none", baseChips: 0, baseMult: 0, usedWild: false, allSlang: false, hasSyntax: false, perfectOrder: false };
    }

    const countsMap = {};
    for (const c of cards) countsMap[c.syllables] = (countsMap[c.syllables] || 0) + 1;
    const counts = Object.values(countsMap).sort((a, b) => b - a);
    const uniqueRanks = Object.keys(countsMap).map(Number).sort((a, b) => a - b);

    const isStraight = n === 5 && uniqueRanks.length === 5 && (uniqueRanks[4] - uniqueRanks[0] === 4);
    const slangWild = bossRule !== "no_slang";
    const nonSlangSuits = new Set(cards.filter((c) => c.suit !== "slang").map((c) => c.suit));
    const allSlang = n === 5 && nonSlangSuits.size === 0;
    const isFlush = n === 5 && (
      allSlang ||
      (slangWild && nonSlangSuits.size === 1) ||
      (!slangWild && new Set(cards.map((c) => c.suit)).size === 1)
    );
    const usedWild = isFlush && !allSlang && slangWild && cards.some((c) => c.suit === "slang");

    const hasNoun = cards.some((c) => c.suit === "noun");
    const hasVerb = cards.some((c) => c.suit === "verb");
    const hasAdj  = cards.some((c) => c.suit === "adj");
    const hasSyntax = hasNoun && hasVerb && hasAdj;

    let perfectOrder = false;
    if (hasSyntax) {
      const seq = cards.filter((c) => c.suit === "noun" || c.suit === "verb" || c.suit === "adj").map((c) => c.suit);
      if (seq.indexOf("noun") < seq.indexOf("verb") && seq.indexOf("verb") < seq.indexOf("adj")) {
        perfectOrder = true;
      }
    }

    let name = "HIGH WORD";
    let key = "high";
    let baseChips = 6;
    let baseMult = 1;

    if (isStraight && isFlush) {
      name = allSlang ? "MODISMO ROYALE" : "STRAIGHT FLUSH";
      key = "straight_flush";
      baseChips = allSlang ? 125 : 100;
      baseMult = allSlang ? 9 : 8;
    } else if (counts[0] >= 4) {
      name = "FOUR OF A KIND";
      key = "quads";
      baseChips = 60;
      baseMult = 7;
    } else if (counts[0] === 3 && counts[1] === 2) {
      name = "FULL HOUSE";
      key = "full_house";
      baseChips = 45;
      baseMult = 5;
    } else if (isFlush) {
      name = allSlang ? "SLANG FLUSH" : "FLUSH";
      key = "flush";
      baseChips = allSlang ? 58 : 38;
      baseMult = allSlang ? 5 : 4;
    } else if (isStraight) {
      name = "STRAIGHT";
      key = "straight";
      baseChips = 35;
      baseMult = 4;
    } else if (counts[0] === 3) {
      name = "THREE OF A KIND";
      key = "trips";
      baseChips = 30;
      baseMult = 3;
    } else if (counts[0] === 2 && counts[1] === 2) {
      name = "TWO PAIR";
      key = "two_pair";
      baseChips = 22;
      baseMult = 2;
    } else if (counts[0] === 2) {
      name = "PAIR";
      key = "pair";
      baseChips = 12;
      baseMult = 2;
    }

    return { name, key, baseChips, baseMult, isFlush, allSlang, usedWild, isStraight, hasSyntax, perfectOrder };
  }

  function calculateHandScore(cards, bossRule) {
    const evalRes = evaluateHand(cards, bossRule);
    if (cards.length === 0) return { evalRes, chips: 0, mult: 0, glassFactor: 1, tags: [] };

    let chips = evalRes.baseChips;
    let mult = evalRes.baseMult;
    let glassFactor = 1;
    const tags = [];

    if (evalRes.usedWild) tags.push({ text: "WILD FLUSH", cls: "gold" });

    if (evalRes.hasSyntax) {
      if (evalRes.perfectOrder) {
        chips += 40; mult += 3;
        tags.push({ text: "ORDEN PERFECTO +40/+3", cls: "" });
      } else {
        chips += 25; mult += 2;
        tags.push({ text: "SINTAXIS +25/+2", cls: "" });
      }
      if (hasImplant("sintax_mod")) {
        chips += 35; mult += 2;
        tags.push({ text: "CORTEX +35/+2", cls: "gold" });
      }
    }

    if (hasImplant("pair_bot") && ["pair", "two_pair", "full_house", "quads"].includes(evalRes.key)) {
      mult += 4;
      tags.push({ text: "ECHO +4M", cls: "gold" });
    }

    for (const c of cards) {
      let cardChips = c.syllables * 8;
      if (bossRule === "heavy_filter" && c.syllables <= 2) cardChips = Math.floor(cardChips / 2);
      chips += cardChips;

      if (c.suit === "slang" && bossRule !== "no_slang") {
        mult += 1;
        if (hasImplant("callejero")) mult += 3;
      }
      if (c.suit === "verb" && hasImplant("verb_drive")) chips += 22;
      if (c.suit === "noun" && hasImplant("noun_cache")) { chips += 18; mult += 1; }
      if (c.suit === "adj" && hasImplant("adj_prism")) mult += 2;
      if (c.syllables >= 4 && hasImplant("long_word")) chips += 28;
      if (c.syllables <= 2 && hasImplant("short_burst")) mult += 3;

      if (c.mod === "holo") chips += 35;
      if (c.mod === "neon") mult += 4;
      if (c.mod === "glass") glassFactor *= 1.5;
    }

    if (glassFactor > 1) tags.push({ text: `GLASS ×${glassFactor.toFixed(2).replace(/\.00$/, "")}`, cls: "gold" });

    return { evalRes, chips, mult, glassFactor, tags };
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
      selectedUids: [],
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
      handsPlayed: 0,
    };

    $("title-screen").classList.remove("active");
    $("end-overlay").classList.add("hidden");
    $("game-screen").classList.add("active");
    startNode(0);
  }

  function startNode(idx) {
    state.nodeIndex = idx;
    state.nodeScore = 0;
    state.handsLeft = 4;
    state.discardsLeft = 3 + (hasImplant("extra_disc") ? 1 : 0);
    state.selectedUids = [];
    state.drawPile = shuffle(state.deck);
    state.discardPile = [];
    state.hand = [];
    drawToFull();
    sortHand(state.sortMode, false);
    renderGame();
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
        return diff !== 0 ? diff : a.syllables - b.syllables;
      }
      const diff = a.syllables - b.syllables;
      return diff !== 0 ? diff : SUIT_META[a.suit].order - SUIT_META[b.suit].order;
    });
    renderHand();
  }

  // === RENDERING ===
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
    renderPreview();
  }

  function renderHand() {
    const grid = $("hand-grid");
    grid.innerHTML = "";

    for (const card of state.hand) {
      const selIdx = state.selectedUids.indexOf(card.uid);
      const isSelected = selIdx !== -1;
      const meta = SUIT_META[card.suit];

      const el = document.createElement("button");
      el.type = "button";
      el.className = "card";
      if (isSelected) el.classList.add("selected");
      if (card.mod) el.classList.add(`mod-${card.mod}`);
      el.dataset.suit = card.suit;

      const orderBadge = isSelected ? `<span class="card-order">${selIdx + 1}</span>` : "";
      const modPill = card.mod
        ? `<span class="card-mod-pill mod-${card.mod}-text">${MOD_META[card.mod].label}</span>`
        : "";
      const suitSub = card.suit === "slang" ? "WILD ★" : meta.short;

      el.innerHTML = `
        ${orderBadge}
        <div class="card-top">
          <span class="card-suit-icon">${meta.icon}</span>
          <span class="card-rank">${card.syllables}</span>
        </div>
        <div class="card-word">${card.word}</div>
        <div class="card-bottom">
          ${modPill}
          <span>${suitSub}</span>
        </div>
      `;

      el.addEventListener("click", () => toggleSelect(card.uid));
      grid.appendChild(el);
    }
  }

  function renderPreview() {
    const cfg = getNodeConfig(state.nodeIndex);
    const selected = state.selectedUids
      .map((uid) => state.hand.find((c) => c.uid === uid))
      .filter(Boolean);

    const calc = calculateHandScore(selected, cfg.bossRule);
    $("hand-name").textContent = calc.evalRes.name;
    $("hand-chips").textContent = calc.chips;
    const effMult = calc.glassFactor > 1
      ? `${(calc.mult * calc.glassFactor).toFixed(1).replace(/\.0$/, "")}`
      : `${calc.mult}`;
    $("hand-mult").textContent = effMult;

    const tagsEl = $("hand-tags");
    tagsEl.innerHTML = "";
    for (const tag of calc.tags) {
      const span = document.createElement("span");
      span.className = `tag-pill ${tag.cls}`;
      span.textContent = tag.text;
      tagsEl.appendChild(span);
    }

    $("execute-count").textContent = selected.length;
    $("btn-execute").disabled = selected.length === 0 || state.handsLeft <= 0;
    $("btn-discard").disabled = selected.length === 0 || state.discardsLeft <= 0;
  }

  function toggleSelect(uid) {
    const idx = state.selectedUids.indexOf(uid);
    if (idx !== -1) {
      state.selectedUids.splice(idx, 1);
      sfx.unselect();
    } else {
      if (state.selectedUids.length >= MAX_SELECT) {
        showToast("Max 5 cards per hand");
        return;
      }
      state.selectedUids.push(uid);
      sfx.select();
    }
    renderHand();
    renderPreview();
  }

  function clearSelection() {
    if (!state.selectedUids.length) return;
    state.selectedUids = [];
    sfx.unselect();
    renderHand();
    renderPreview();
  }

  function discardSelected() {
    if (!state.selectedUids.length || state.discardsLeft <= 0) return;
    sfx.discard();
    state.discardsLeft--;
    const toRemove = new Set(state.selectedUids);
    const kept = [];
    for (const c of state.hand) {
      if (toRemove.has(c.uid)) state.discardPile.push(c);
      else kept.push(c);
    }
    state.hand = kept;
    state.selectedUids = [];
    drawToFull();
    sortHand(state.sortMode, false);
    renderGame();
  }

  // === PHASE 2: DECODE RUSH ===
  function executeSelected() {
    const selected = state.selectedUids
      .map((uid) => state.hand.find((c) => c.uid === uid))
      .filter(Boolean);
    if (!selected.length || state.handsLeft <= 0) return;

    sfx.execute();
    const cfg = getNodeConfig(state.nodeIndex);
    const calc = calculateHandScore(selected, cfg.bossRule);

    let totalTime = 3.5 + selected.length * 1.3;
    if (hasImplant("reflex_cpu")) totalTime += 2.5;
    if (cfg.bossRule === "time_crunch") totalTime = Math.max(3.5, totalTime - 2.5);

    decodeState = {
      cards: selected,
      calc,
      bossRule: cfg.bossRule,
      index: 0,
      results: [],
      streak: 0,
      correct: 0,
      totalTime,
      timeLeft: totalTime,
      timerId: null,
      busy: false,
      lastTick: performance.now(),
    };

    $("decode-overlay").classList.remove("hidden");
    showDecodeCard();
    decodeState.timerId = setInterval(tickDecodeTimer, 50);
  }

  function computeDecodeMult(correct, total, timeLeft, totalTime) {
    let m = 1 + correct * 0.25;
    if (correct === total && total > 0) {
      m += 0.5 + (hasImplant("reflex_cpu") ? 0.5 : 0);
    }
    if (timeLeft > 0 && correct > 0) {
      m += Math.min(0.35, (timeLeft / totalTime) * 0.35);
    }
    return Math.round(m * 100) / 100;
  }

  function tickDecodeTimer() {
    if (!decodeState) return;
    const now = performance.now();
    const dt = (now - decodeState.lastTick) / 1000;
    decodeState.lastTick = now;
    decodeState.timeLeft = Math.max(0, decodeState.timeLeft - dt);

    const pct = (decodeState.timeLeft / decodeState.totalTime) * 100;
    $("decode-timer-fill").style.width = `${pct}%`;
    $("decode-timer-text").textContent = `${decodeState.timeLeft.toFixed(1)}s`;

    if (decodeState.timeLeft <= 0) {
      while (decodeState.index < decodeState.cards.length) {
        decodeState.results.push({ card: decodeState.cards[decodeState.index], ok: false, picked: "TIMEOUT" });
        state.seenWords.add(decodeState.cards[decodeState.index].word);
        state.decodedCount++;
        decodeState.index++;
      }
      finishDecode();
    }
  }

  function buildChoices(card) {
    const pool = ALL_WORDS.filter((w) => w.suit === card.suit && w.word !== card.word && w.meaning !== card.meaning);
    const distractors = shuffle(pool).slice(0, 3).map((w) => w.meaning);
    return shuffle([card.meaning, ...distractors]);
  }

  function showDecodeCard() {
    const d = decodeState;
    if (!d) return;
    const card = d.cards[d.index];
    const meta = SUIT_META[card.suit];

    $("decode-progress").textContent = `${d.index + 1} / ${d.cards.length}`;
    $("decode-streak").textContent = d.streak;
    $("decode-mult-preview").textContent = `×${computeDecodeMult(d.correct, d.cards.length, d.timeLeft, d.totalTime).toFixed(2)}`;

    const suitEl = $("decode-card-suit");
    suitEl.className = `badge suit-${card.suit}`;
    suitEl.textContent = `${meta.icon} ${meta.label}`;
    $("decode-word").textContent = card.word;
    $("decode-sylls").textContent = `${card.syllables} ${card.syllables === 1 ? "syllable" : "syllables"}`;

    const choices = buildChoices(card);
    const wrap = $("decode-choices");
    wrap.innerHTML = "";
    choices.forEach((meaning, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn";
      btn.dataset.choiceIndex = String(idx);
      btn.textContent = meaning;
      btn.addEventListener("click", () => handleDecodeChoice(btn, meaning, card));
      wrap.appendChild(btn);
    });
  }

  function handleDecodeChoice(btn, meaning, card) {
    const d = decodeState;
    if (!d || d.busy) return;
    d.busy = true;

    const ok = meaning === card.meaning;
    state.seenWords.add(card.word);
    state.decodedCount++;
    if (ok) {
      d.correct++;
      d.streak++;
      state.correctCount++;
      btn.classList.add("correct");
      sfx.correct();
    } else {
      d.streak = 0;
      btn.classList.add("wrong");
      sfx.wrong();
      shakeEl($("decode-overlay").querySelector(".modal"));
    }

    d.results.push({ card, ok, picked: meaning });
    d.index++;

    setTimeout(() => {
      if (!decodeState) return;
      d.busy = false;
      if (d.index >= d.cards.length) {
        finishDecode();
      } else {
        showDecodeCard();
      }
    }, ok ? 180 : 320);
  }

  function finishDecode() {
    const d = decodeState;
    if (!d) return;
    clearInterval(d.timerId);
    decodeState = null;
    $("decode-overlay").classList.add("hidden");

    const decodeMult = computeDecodeMult(d.correct, d.cards.length, d.timeLeft, d.totalTime);
    const rawHand = d.calc.chips * d.calc.mult * d.calc.glassFactor;
    const finalScore = Math.max(0, Math.round(rawHand * decodeMult));

    state.handsLeft--;
    state.handsPlayed++;
    state.nodeScore += finalScore;
    state.totalScore += finalScore;
    saveRecord(state.totalScore, state.nodeIndex + 1);

    // Handle Glass shatter & move played cards to discard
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
    state.selectedUids = [];
    drawToFull();
    sortHand(state.sortMode, false);

    // Render Result Modal
    $("result-hand-name").textContent = d.calc.evalRes.name;
    const glassTxt = d.calc.glassFactor > 1 ? ` × ${d.calc.glassFactor.toFixed(2).replace(/\.00$/, "")} GLASS` : "";
    const perfTxt = d.correct === d.cards.length ? " (PERFECT!)" : "";
    $("result-breakdown").innerHTML = `
      <div>${d.calc.chips} Chips × ${d.calc.mult} Mult${glassTxt}</div>
      <div>Decode Rush: ${d.correct}/${d.cards.length}${perfTxt} → <strong>×${decodeMult.toFixed(2)}</strong></div>
    `;
    $("result-total").textContent = `+${finalScore.toLocaleString()}`;

    const shatterEl = $("result-shatter");
    if (shattered.length) {
      shatterEl.textContent = `GLASS SHATTERED: ${shattered.join(", ")}`;
      shatterEl.classList.remove("hidden");
    } else {
      shatterEl.classList.add("hidden");
    }

    const rev = $("result-cards-review");
    rev.innerHTML = "";
    for (const r of d.results) {
      const row = document.createElement("div");
      row.className = `review-row ${r.ok ? "ok" : "bad"}`;
      row.innerHTML = `
        <div><strong>${r.card.word}</strong><small>${r.card.note}</small></div>
        <div style="text-align:right"><span>${r.ok ? "✓" : "✗"} ${r.card.meaning}</span></div>
      `;
      rev.appendChild(row);
    }

    $("result-overlay").classList.remove("hidden");
    renderGame();
  }

  function closeResultAndAdvance() {
    $("result-overlay").classList.add("hidden");
    const cfg = getNodeConfig(state.nodeIndex);

    if (state.nodeScore >= cfg.target) {
      sfx.breach();
      const handBonus = state.handsLeft * 1;
      const earned = cfg.reward + handBonus;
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
      const card = document.createElement("div");
      card.className = `shop-item ${item.sold ? "sold" : ""}`;
      const cantBuy = item.sold || state.credits < item.cost;
      card.innerHTML = `
        <div>
          <span class="badge suit-${item.suit}">${meta.icon} ${meta.short} · ${item.syllables}</span>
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
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "shop-item";
      btn.style.cursor = "pointer";
      btn.innerHTML = `
        <span class="badge suit-${c.suit}">${meta.icon} ${meta.short} · ${c.syllables}</span>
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
      return d !== 0 ? d : a.syllables - b.syllables;
    });

    for (const c of sorted) {
      const meta = SUIT_META[c.suit];
      const revealed = studyShowAll || state.seenWords.has(c.word);
      const row = document.createElement("div");
      row.className = "deck-row";
      row.innerHTML = `
        <div>
          <span class="badge suit-${c.suit}">${meta.icon} ${c.syllables}</span>
          <strong style="margin-left:6px">${c.word}</strong>
          ${c.mod ? `<span class="mod-${c.mod}-text" style="margin-left:5px;font-family:var(--font-mono);font-size:0.65rem">[${MOD_META[c.mod].label}]</span>` : ""}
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
    $("btn-sort-syll").addEventListener("click", () => sortHand("syll"));
    $("btn-clear").addEventListener("click", clearSelection);
    $("btn-discard").addEventListener("click", discardSelected);
    $("btn-execute").addEventListener("click", executeSelected);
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