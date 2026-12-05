import { SaveStore } from "./save-store.js";

const MISSION_POOL = [
  { id: "orbs_30",    label: "COLLECT 30 ORBS",         type: "orbs",    target: 30,   reward: 60 },
  { id: "sector_2",   label: "REACH SECTOR 2",          type: "sector",  target: 1,    reward: 50 },
  { id: "sector_3",   label: "REACH SECTOR 3",          type: "sector",  target: 2,    reward: 85 },
  { id: "score_2000", label: "SCORE 2,000 POINTS",      type: "score",   target: 2000, reward: 65 },
  { id: "score_5000", label: "SCORE 5,000 POINTS",      type: "score",   target: 5000, reward: 110 },
  { id: "warp_2",     label: "TAKE 2 WARP SHORTCUTS",   type: "warp",    target: 2,    reward: 90 },
  { id: "streak_10",  label: "HIT A 10X ORB STREAK",    type: "streak",  target: 10,   reward: 70 },
  { id: "nearmiss_6", label: "LAND 6 NEAR MISSES",      type: "nearmiss",target: 6,    reward: 75 },
  { id: "boss_core",  label: "SMASH A SINGULARITY CORE",type: "bosscore",target: 1,    reward: 120 },
];

export function getUtcDateKey() {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export function getDailyMissions() {
  const key = getUtcDateKey();
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const pool = [...MISSION_POOL];
  const chosen = [];
  for (let i = 0; i < 3; i++) {
    const idx = h % pool.length;
    chosen.push(pool.splice(idx, 1)[0]);
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
  }

  const s = SaveStore.get();
  if (!s.dailyMissions || s.dailyMissions.dateKey !== key) {
    s.dailyMissions = { dateKey: key, progress: [0, 0, 0], claimed: [false, false, false] };
    SaveStore.save();
  }
  return chosen.map((m, i) => ({
    ...m,
    index: i,
    progress: Math.min(m.target, s.dailyMissions.progress[i] || 0),
    claimed: Boolean(s.dailyMissions.claimed[i]),
  }));
}

export function reportMissionProgress(type, value, isAbsolute = false) {
  const missions = getDailyMissions();
  const s = SaveStore.get();
  const newlyCompleted = [];
  let changed = false;

  for (const m of missions) {
    if (m.claimed || m.type !== type) continue;
    const prev = s.dailyMissions.progress[m.index] || 0;
    const next = isAbsolute ? Math.max(prev, value) : prev + value;
    if (next !== prev) {
      s.dailyMissions.progress[m.index] = Math.min(m.target, next);
      changed = true;
    }
    if (s.dailyMissions.progress[m.index] >= m.target) {
      s.dailyMissions.claimed[m.index] = true;
      s.orbBank = Math.min(999999, (s.orbBank || 0) + m.reward);
      newlyCompleted.push(m);
      changed = true;
    }
  }
  if (changed) SaveStore.save();
  return newlyCompleted;
}
