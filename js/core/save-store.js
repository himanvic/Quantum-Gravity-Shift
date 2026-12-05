const SAVE_KEY = "qgs_save_v6";
const LEGACY_KEYS = ["qgs_save_v3", "qgs_save_v2"];
const ALLOWED_LANGS = new Set(["en", "hi", "es", "ja"]);
const ALLOWED_MODES = new Set(["ENDLESS", "DAILY", "HYPER", "ZEN"]);

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

function safeJsonParse(raw) {
  if (typeof raw !== "string" || raw.length > 131072) return null;
  return JSON.parse(raw, (key, val) => {
    if (key === "__proto__" || key === "constructor" || key === "prototype") return undefined;
    return val;
  });
}

const clampInt = (v, min, max, fb = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, Math.trunc(n))) : fb;
};

function sanitizeHistoryEntry(e) {
  if (!e || typeof e !== "object") return null;
  const mode = ALLOWED_MODES.has(e.mode) ? e.mode : "ENDLESS";
  const ts = typeof e.ts === "string" ? e.ts.replace(/[^0-9: APMampm.-]/g, "").slice(0, 12) : "--:--";
  return { score: clampInt(e.score, 0, 9999999, 0), orbs: clampInt(e.orbs, 0, 99999, 0), mode, ts };
}

function sanitizeGhost(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  const cap = Math.min(arr.length, 600);
  for (let i = 0; i < cap; i++) {
    const s = arr[i];
    if (!Array.isArray(s) || s.length < 4) continue;
    const t = Number(s[0]), x = Number(s[1]), y = Number(s[2]), r = Number(s[3]);
    if (Number.isFinite(t) && Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(r)) {
      out.push([t, x, y, r]);
    }
  }
  return out;
}

export const SaveStore = (() => {
  const makeDefaults = () => ({
    bestScore: 0, orbBank: 0,
    upgrades: { shield: 0, slow: 0, mag: 0, surge: 0 },
    chassis: 0, unlockedChassis: [true, false, false],
    trail: 0, unlockedTrails: [true, false, false],
    achievements: 0, ghostEnabled: true, bestGhost: [], lang: "en",
    autoDrs: true, showTelemetry: false, touchMode: 0, tutorialDone: false,
    lifetime: { runs: 0, orbs: 0, nearMisses: 0, flips: 0, rings: 0 },
    dailyMissions: { dateKey: "", progress: [0, 0, 0], claimed: [false, false, false] },
    history: [],
  });

  function sanitizeSave(raw) {
    const d = makeDefaults();
    if (!raw || typeof raw !== "object") return d;
    d.bestScore = clampInt(raw.bestScore, 0, 9999999, 0);
    d.orbBank = clampInt(raw.orbBank, 0, 999999, 0);
    if (raw.upgrades && typeof raw.upgrades === "object") {
      d.upgrades.shield = clampInt(raw.upgrades.shield, 0, 5, 0);
      d.upgrades.slow = clampInt(raw.upgrades.slow, 0, 5, 0);
      d.upgrades.mag = clampInt(raw.upgrades.mag, 0, 5, 0);
      d.upgrades.surge = clampInt(raw.upgrades.surge, 0, 5, 0);
    }
    d.unlockedChassis = [true, Boolean(raw.unlockedChassis?.[1]), Boolean(raw.unlockedChassis?.[2])];
    d.unlockedTrails = [true, Boolean(raw.unlockedTrails?.[1]), Boolean(raw.unlockedTrails?.[2])];
    d.chassis = clampInt(raw.chassis, 0, 2, 0);
    if (!d.unlockedChassis[d.chassis]) d.chassis = 0;
    d.trail = clampInt(raw.trail, 0, 2, 0);
    if (!d.unlockedTrails[d.trail]) d.trail = 0;
    d.achievements = clampInt(raw.achievements, 0, 0xFFFF, 0);
    d.ghostEnabled = raw.ghostEnabled !== false;
    d.bestGhost = sanitizeGhost(raw.bestGhost);
    d.lang = ALLOWED_LANGS.has(raw.lang) ? raw.lang : "en";
    d.autoDrs = raw.autoDrs !== false;
    d.showTelemetry = Boolean(raw.showTelemetry);
    d.touchMode = clampInt(raw.touchMode, 0, 2, 0);
    d.tutorialDone = Boolean(raw.tutorialDone);
    if (raw.dailyMissions && typeof raw.dailyMissions === "object") {
      const dk = typeof raw.dailyMissions.dateKey === "string" ? raw.dailyMissions.dateKey.replace(/[^0-9-]/g, "").slice(0, 10) : "";
      const pr = Array.isArray(raw.dailyMissions.progress) ? raw.dailyMissions.progress.slice(0, 3).map((n) => clampInt(n, 0, 999999, 0)) : [0, 0, 0];
      const cl = Array.isArray(raw.dailyMissions.claimed) ? raw.dailyMissions.claimed.slice(0, 3).map(Boolean) : [false, false, false];
      while (pr.length < 3) pr.push(0);
      while (cl.length < 3) cl.push(false);
      d.dailyMissions = { dateKey: dk, progress: pr, claimed: cl };
    }
    if (raw.lifetime && typeof raw.lifetime === "object") {
      d.lifetime.runs = clampInt(raw.lifetime.runs, 0, 999999, 0);
      d.lifetime.orbs = clampInt(raw.lifetime.orbs, 0, 9999999, 0);
      d.lifetime.nearMisses = clampInt(raw.lifetime.nearMisses, 0, 9999999, 0);
      d.lifetime.flips = clampInt(raw.lifetime.flips, 0, 9999999, 0);
      d.lifetime.rings = clampInt(raw.lifetime.rings, 0, 9999999, 0);
    }
    if (Array.isArray(raw.history)) {
      d.history = raw.history.slice(0, 10).map(sanitizeHistoryEntry).filter(Boolean);
    }
    return d;
  }

  let data = makeDefaults();
  try {
    const envelopeRaw = localStorage.getItem(SAVE_KEY);
    if (envelopeRaw) {
      const env = safeJsonParse(envelopeRaw);
      if (env && typeof env.payload === "string" && env.sig === fnv1a(env.payload)) {
        data = sanitizeSave(safeJsonParse(env.payload));
      }
    } else {
      for (const k of LEGACY_KEYS) {
        const legacy = localStorage.getItem(k);
        if (legacy) { data = sanitizeSave(safeJsonParse(legacy)); break; }
      }
    }
  } catch (_) {
    data = makeDefaults();
  }

  function persist() {
    try {
      const payload = JSON.stringify(data);
      localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 6, sig: fnv1a(payload), payload }));
    } catch (_) {}
  }

  return {
    get: () => data,
    save: persist,
    recordRun({ score, orbs, nearMisses, flips, rings, mode, ghostRecording, achMask }) {
      const sScore = clampInt(score, 0, 9999999, 0);
      const sOrbs = clampInt(orbs, 0, 99999, 0);
      data.lifetime.runs += 1;
      data.lifetime.orbs += sOrbs;
      data.lifetime.nearMisses += clampInt(nearMisses, 0, 99999, 0);
      data.lifetime.flips += clampInt(flips, 0, 99999, 0);
      data.lifetime.rings += clampInt(rings, 0, 99999, 0);
      data.orbBank = Math.min(999999, data.orbBank + sOrbs);
      data.achievements = (data.achievements | (achMask & 0xFFFF)) >>> 0;
      const isRecord = sScore > data.bestScore;
      if (isRecord) {
        data.bestScore = sScore;
        if (Array.isArray(ghostRecording) && ghostRecording.length >= 2) {
          data.bestGhost = sanitizeGhost(ghostRecording);
        }
      }
      const safeMode = ALLOWED_MODES.has(mode) ? mode : "ENDLESS";
      const ts = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      data.history.unshift({ score: sScore, orbs: sOrbs, mode: safeMode, ts });
      if (data.history.length > 10) data.history.length = 10;
      persist();
      return isRecord;
    },
  };
})();

// Compact ~1 KB Base64URL Deterministic Replay Codec (delta-encoded varint ticks + 1-byte bitmask)
export function encodeReplayUrlParam(ticks, masks, count) {
  if (!ticks || !masks || count <= 0) return "";
  const cap = Math.min(count, 512);
  const bytes = [];
  let prev = 0;
  for (let i = 0; i < cap; i++) {
    let delta = Math.max(0, (ticks[i] >>> 0) - prev);
    prev = ticks[i] >>> 0;
    while (delta >= 0x80) { bytes.push((delta & 0x7F) | 0x80); delta >>>= 7; }
    bytes.push(delta & 0x7F);
    bytes.push(masks[i] & 0x3F);
    if (bytes.length >= 1500) break;
  }
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeReplayUrlParam(str) {
  if (typeof str !== "string" || !/^[A-Za-z0-9_-]{2,2048}$/.test(str)) return null;
  try {
    const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
    const bin = atob(b64);
    if (bin.length > 1536) return null;
    const ticks = [], masks = [];
    let i = 0, curTick = 0;
    while (i < bin.length && ticks.length < 512) {
      let delta = 0, shift = 0, b = 0;
      do {
        if (i >= bin.length || shift > 21) return null;
        b = bin.charCodeAt(i++);
        delta |= (b & 0x7F) << shift;
        shift += 7;
      } while (b & 0x80);
      if (i >= bin.length) return null;
      const mask = bin.charCodeAt(i++) & 0x3F;
      curTick += delta;
      if (curTick > 216000) return null;
      if (mask > 0) { ticks.push(curTick); masks.push(mask); }
    }
    return ticks.length ? { ticks: new Uint32Array(ticks), masks: new Uint8Array(masks), count: ticks.length } : null;
  } catch (_) {
    return null;
  }
}

export function parseValidatedUrlParams() {
  const params = new URLSearchParams(window.location.search);
  let seed = null, mode = 0, replay = null;
  const rawSeed = params.get("seed");
  if (rawSeed && /^\d{1,10}$/.test(rawSeed)) {
    const n = Number(rawSeed);
    if (Number.isSafeInteger(n) && n >= 0 && n <= 4294967295) seed = n >>> 0;
  }
  const rawMode = params.get("mode");
  if (rawMode && /^[0-3]$/.test(rawMode)) mode = Number(rawMode);
  const rawReplay = params.get("replay");
  if (rawReplay) replay = decodeReplayUrlParam(rawReplay);
  return { seed, mode, replay };
}
