window.PalabratroTranslator = (() => {
  let pipe = null;
  let ready = false;
  let failed = false;
  let loadingPromise = null;
  const cache = new Map();

  async function init(onProgress) {
    if (ready) return true;
    if (loadingPromise) return loadingPromise;

    loadingPromise = (async () => {
      try {
        if (onProgress) onProgress({ status: "connecting", pct: 4, label: "Loading neural runtime…" });
        const { pipeline, env } = await import(
          "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.3.3"
        );
        env.allowLocalModels = false;

        pipe = await pipeline("translation", "Xenova/opus-mt-es-en", {
          dtype: "q8",
          progress_callback: (info) => {
            if (!onProgress) return;
            if (typeof info.progress === "number") {
              const pct = Math.min(99, Math.max(5, Math.round(info.progress)));
              onProgress({
                status: info.status || "downloading",
                pct,
                label: info.file ? `Caching ${info.file}` : "Downloading ES→EN model…",
              });
            }
          },
        });

        ready = true;
        if (onProgress) onProgress({ status: "ready", pct: 100, label: "Neural translator online" });
        return true;
      } catch (err) {
        console.warn("AI translator unavailable, falling back to local grammar engine:", err);
        failed = true;
        if (onProgress) onProgress({ status: "fallback", pct: 100, label: "Offline mode (local engine ready)" });
        return false;
      }
    })();

    return loadingPromise;
  }

  async function translate(text, fallback = "") {
    const clean = (text || "").trim();
    if (!clean) return fallback;
    if (cache.has(clean)) return cache.get(clean);
    if (!ready || !pipe) return fallback;

    try {
      const out = await pipe(clean, { max_new_tokens: 64 });
      const translated = out && out[0] && out[0].translation_text ? out[0].translation_text.trim() : fallback;
      cache.set(clean, translated);
      return translated;
    } catch {
      return fallback;
    }
  }

  return { init, translate, isReady: () => ready, hasFailed: () => failed };
})();
