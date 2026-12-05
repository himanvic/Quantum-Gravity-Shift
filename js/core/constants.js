export const I18N = {
  en: { score: "SCORE", best: "BEST", bank: "BANK", speed: "SPEED", desc: "Flip gravity, charge Quantum Surge, and survive Wormhole, Black Hole & Singularity Boss breaches mid-run.", flipDesc: "Flip Gravity", laneDesc: "Switch Lane", surgeDesc: "Quantum Surge", play: "PLAY NOW", again: "PLAY AGAIN", resume: "RESUME" },
  hi: { score: "स्कोर", best: "सर्वश्रेष्ठ", bank: "बैंक", speed: "गति", desc: "ग्रैविटी बदलें, क्वांटम सर्ज चार्ज करें और वर्महोल, ब्लैक होल व सिंगुलैरिटी बॉस से बचें।", flipDesc: "ग्रैविटी बदलें", laneDesc: "लेन बदलें", surgeDesc: "क्वांटम सर्ज", play: "अभी खेलें", again: "फिर खेलें", resume: "जारी रखें" },
  es: { score: "PUNTOS", best: "RÉCORD", bank: "BANCO", speed: "VELOC.", desc: "Invierte la gravedad, carga Quantum Surge y sobrevive a brechas de Agujero de Gusano, Agujero Negro y Jefes.", flipDesc: "Cambiar Gravedad", laneDesc: "Cambiar Carril", surgeDesc: "Quantum Surge", play: "JUGAR", again: "REINTENTAR", resume: "CONTINUAR" },
  ja: { score: "スコア", best: "ベスト", bank: "バンク", speed: "速度", desc: "重力を反転し、ワームホール・ブラックホール・シンギュラリティボスを突破しよう。", flipDesc: "重力反転", laneDesc: "レーン移動", surgeDesc: "サージ発動", play: "プレイ開始", again: "もう一度", resume: "再開" },
};

export const BIOMES = [
  { bg: 0x070412, line: 0xa98bff, floor: 0x201045, streak: 0xd9c8ff },
  { bg: 0x041218, line: 0x38bdf8, floor: 0x0b2d3d, streak: 0xbae6fd },
  { bg: 0x160908, line: 0xff8a3d, floor: 0x3b170e, streak: 0xffd7ba },
  { bg: 0x140512, line: 0xf472b6, floor: 0x3a0c2c, streak: 0xfbcfe8 },
  { bg: 0x041510, line: 0x34d399, floor: 0x0a3828, streak: 0xa7f3d0 },
  { bg: 0x120f04, line: 0xfacc15, floor: 0x332908, streak: 0xfef08a },
];

export const ACCENT = {
  player: 0x35f0c8, edge: 0xffffff, ghost: 0xa98bff,
  hazardFill: 0x6b0f3b, hazardEdge: 0xff3d7f,
  phaseActiveFill: 0x581c87, phaseIdleFill: 0x1e293b,
  laserFill: 0xe11d48,
  orb: 0xffb938, shield: 0x35f0c8, slowmo: 0x38bdf8, magnet: 0xd946ef,
  dash: 0xfb923c, dbl: 0xa3e635, hyperRing: 0x00f5d4, surgeCell: 0xc084fc,
};

export const TRAIL_PALETTES = [0x35f0c8, 0xff8a3d, 0xd946ef];
export const CHASSIS_COSTS = [0, 80, 160];
export const TRAIL_COSTS = [0, 60, 120];

export const KIND = {
  BLOCK: 0, ORB: 1, SHIELD: 2, SLOWMO: 3, MAGNET: 4, PHASE_GATE: 5,
  SWEEPER: 6, PHASE_DASH: 7, DOUBLE_SCORE: 8, LASER_GATE: 9, HYPER_RING: 10, SURGE_CELL: 11, BOSS_CORE: 12,
  HUNTER_DRONE: 13, RAIL_TURRET: 14, INTERCEPTOR: 15, ENEMY_BOLT: 16, PLAYER_BOLT: 17,
};

export const PHASE = { MENU: 0, PLAYING: 1, PAUSED: 2, GAMEOVER: 3, COUNTDOWN: 4 };
export const ANOMALY = { NONE: 0, WORMHOLE: 1, BLACKHOLE: 2 };
export const APHASE = { NONE: 0, TELEGRAPH: 1, ACTIVE: 2, EJECT: 3 };
export const GAUNTLET = { NONE: 0, LASER_SLALOM: 1, ORB_HELIX: 2, DOUBLE_FLIP: 3 };
export const MODE_NAMES = ["ENDLESS", "DAILY", "HYPER", "ZEN"];

export const EV = {
  ORB: 1 << 2, DIED: 1 << 3, SHIELD_PICKUP: 1 << 4, SHIELD_BREAK: 1 << 5,
  SLOWMO_PICKUP: 1 << 6, MAGNET_PICKUP: 1 << 7, NEAR_MISS: 1 << 8,
  BIOME_SHIFT: 1 << 11, DASH_PICKUP: 1 << 12, DOUBLE_PICKUP: 1 << 13,
  ACHIEVEMENT: 1 << 14, SURGE_READY: 1 << 15, SURGE_START: 1 << 16,
  HYPER_RING: 1 << 17, SURGE_PICKUP: 1 << 18, SMASH: 1 << 19,
  ANOMALY_TELEGRAPH: 1 << 20, ANOMALY_ENTER: 1 << 21, ANOMALY_COMPLETE: 1 << 22,
  BOSS_START: 1 << 23,
  SECTOR_SHIFT: 1 << 24,
  SPLIT_GATE_SPAWN: 1 << 25,
  ROUTE_RISK: 1 << 26,
  ROUTE_SAFE: 1 << 27,
  BOSS_CORE_HIT: 1 << 28,
  BOSS_SHATTERED: 1 << 29,
  LOCK_ON: 1 << 30,
  ENEMY_KILL: 1 << 0,
  EMP_DEFLECT: 1 << 1,
};

export const SECTORS = [
  { id: 0, name: "ORBITAL DOCKYARD", short: "DOCKYARD", sub: "OPEN SKY VIADUCT", bg: 0x060918, line: 0x38bdf8, floor: 0x0c2138, streak: 0xbae6fd, accent: "#38bdf8" },
  { id: 1, name: "CYBER-TRENCH", short: "TRENCH", sub: "HIGH-SPEED CANYON", bg: 0x090414, line: 0xa98bff, floor: 0x201045, streak: 0xd9c8ff, accent: "#a98bff" },
  { id: 2, name: "SOLAR CONDUIT", short: "SOLAR", sub: "LOW-GRAVITY PLASMA", bg: 0x180906, line: 0xff8a3d, floor: 0x3d180a, streak: 0xffd7ba, accent: "#ff8a3d" },
  { id: 3, name: "SHATTERED VOID", short: "VOID", sub: "SINGULARITY FRONTIER", bg: 0x0d0410, line: 0xf43f5e, floor: 0x2a091b, streak: 0xfecdd3, accent: "#f43f5e" },
];

export const ACHIEVEMENTS = [
  { mask: 1 << 0, label: "FIRST ORB" }, { mask: 1 << 1, label: "10X STREAK" },
  { mask: 1 << 2, label: "5 NEAR MISS" }, { mask: 1 << 3, label: "1,000 PTS" },
  { mask: 1 << 4, label: "5,000 PTS" }, { mask: 1 << 5, label: "SHIELD SAVE" },
  { mask: 1 << 6, label: "25X STREAK" }, { mask: 1 << 7, label: "15,000 PTS" },
  { mask: 1 << 8, label: "FIRST SURGE" }, { mask: 1 << 9, label: "5 HYPER RINGS" },
  { mask: 1 << 10, label: "WORMHOLE" }, { mask: 1 << 11, label: "BLACK HOLE" },
];

export const H = 4;
export const LANE = 2;
export const SPAWN_Z = -96;
export const ITEM_STRIDE = 10;
export const HUD_STRIDE = 68;
export const MAX_PARTICLES = 800;
export const MAX_STREAKS = 224;
export const MAX_DEBRIS = 64;
export const MAX_INST = 140;

// Small-to-big screen pixel-budget tiers (prevents 4K/5K fill-rate stalls while keeping 320px phones crisp)
export const TIER_CONFIG = [
  { dprCap: 1.0,  maxPixels: 921600,  particles: 200, streaks: 64,  bloomBase: 0.25 }, // LOW  (~0.9 MP)
  { dprCap: 1.4,  maxPixels: 1555200, particles: 384, streaks: 112, bloomBase: 0.35 }, // MED  (~1.5 MP)
  { dprCap: 1.85, maxPixels: 2488320, particles: 560, streaks: 168, bloomBase: 0.50 }, // HIGH (~2.5 MP)
  { dprCap: 2.0,  maxPixels: 3686400, particles: 800, streaks: 224, bloomBase: 0.50 }, // ULTRA (~3.7 MP)
];

export const isEnemyKind = (k) => k === KIND.HUNTER_DRONE || k === KIND.RAIL_TURRET || k === KIND.INTERCEPTOR;
export const isHazardKind = (k) => k === KIND.BLOCK || k === KIND.PHASE_GATE || k === KIND.SWEEPER || k === KIND.LASER_GATE || isEnemyKind(k) || k === KIND.ENEMY_BOLT;
export const pad = (n) => String(Math.floor(Math.max(0, Number.isFinite(n) ? n : 0))).padStart(4, "0");

export function computeOptimalPixelRatio(width, height, tier, drsScale = 1.0) {
  const cfg = TIER_CONFIG[Math.max(0, Math.min(3, tier | 0))];
  const rawDpr = Math.max(1, window.devicePixelRatio || 1);
  const area = Math.max(1, width * height);
  const budgetDpr = Math.sqrt(cfg.maxPixels / area);
  const clamped = Math.min(rawDpr, cfg.dprCap, budgetDpr) * Math.max(0.65, Math.min(1.0, drsScale));
  return Math.max(0.65, Math.min(2.0, clamped));
}

export const Platform = (() => {
  const ua = navigator.userAgent || "";
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isMobile = isIOS || /Android|Mobile/i.test(ua) || (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);
  const cores = navigator.hardwareConcurrency || 4;
  const memGB = navigator.deviceMemory || 4;
  let initialTier = 2;
  if (cores <= 2 || memGB <= 2) initialTier = 0;
  else if (isMobile && (cores <= 4 || memGB <= 3)) initialTier = 1;
  else if (!isMobile && cores >= 8 && memGB >= 8) initialTier = 3;
  const prefersReducedMotion = Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  let wakeLock = null;
  async function setWakeLock(active) {
    try {
      if (active && navigator.wakeLock && !wakeLock) wakeLock = await navigator.wakeLock.request("screen");
      else if (!active && wakeLock) { await wakeLock.release(); wakeLock = null; }
    } catch (_) {}
  }
  return {
    isIOS, isMobile, initialTier, prefersReducedMotion, setWakeLock,
    isPortrait: () => window.innerHeight > window.innerWidth,
    haptic(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (_) {} },
  };
})();
