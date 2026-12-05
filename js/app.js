import * as THREE from "three";
import {
  ACCENT, ANOMALY, APHASE, CHASSIS_COSTS, EV, H, MODE_NAMES, PHASE, Platform,
  SECTORS, TIER_CONFIG, TRAIL_COSTS, TRAIL_PALETTES, pad
} from "./core/constants.js";
import { SaveStore, encodeReplayUrlParam, parseValidatedUrlParams } from "./core/save-store.js";
import { createEngineBridge } from "./core/engine-bridge.js";
import { SoundEngine } from "./audio/sound-engine.js";
import { createScenePipeline } from "./render/scene-pipeline.js";
import { bindControls, rumbleGamepad } from "./input/controls.js";
import { createHudController } from "./ui/hud-controller.js";
import { reportMissionProgress } from "./core/missions.js";
import { shareOrDownloadScoreCard } from "./ui/score-card.js";

if ("serviceWorker" in navigator && window.self === window.top) {
  window.addEventListener("load", () => { navigator.serviceWorker.register("./sw.js").catch(() => {}); });
}

const canvas = document.getElementById("gameCanvas");
const box = document.getElementById("viewport-container");
const sfx = new SoundEngine();
const engine = createEngineBridge();
let pipeline = null;
const hud = createHudController({ sfx, engine, pipeline: () => pipeline });
const { ui } = hud;

const urlState = parseValidatedUrlParams();
let challengeSeed = urlState.seed;
let challengeReplay = urlState.replay;
let lastRunSeed = 1;
let gameMode = urlState.mode;
let touchMode = SaveStore.get().touchMode || 0;
let reducedMotion = Platform.prefersReducedMotion;
let swipeThreshold = 34;
let lock = 0, lastCountdownSec = 0, ghostRecording = [], ghostRecTimer = 0;
let gameOverHandled = false, crashCamTimer = 0, impactFlash = 0, telemetryTimer = 0;

// v7.0 Odyssey Camera & Launch Bay state ("LOBBY" | "HANGAR" | "LAUNCHING" | "PLAYING")
let viewMode = "LOBBY";
let launchTimer = 0;
const LAUNCH_DURATION = 1.85;
let pendingLaunchSeed = 1;
let tutActive = false, tutStep = -1, tutTimer = 0, tutWaiting = false;
let rivalCore = null, lastSectorReached = 0, lastRunOrbs = 0, lastRunScore = 0;

const getDailySeed = () => {
  const d = new Date();
  return (d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate()) >>> 0;
};
const currentPhase = () => engine.hudFloat32()[0] | 0;

function applyQualityTier(tier) {
  const t = pipeline ? pipeline.applyQualityTier(tier) : tier;
  engine.setQualityTier(t);
  hud.syncPresetCards(t);
}

function applyTouchMode(mode) {
  touchMode = Math.max(0, Math.min(2, mode | 0));
  SaveStore.get().touchMode = touchMode;
  SaveStore.save();
  engine.setControlMode(touchMode);
  hud.syncTouchUI(touchMode);
}

const onResize = () => { if (pipeline) pipeline.resize((aspect) => engine.setViewportAspect(aspect)); else engine.setViewportAspect(box.clientWidth / Math.max(1, box.clientHeight)); };
new ResizeObserver(onResize).observe(box);
window.addEventListener("orientationchange", () => setTimeout(onResize, 120));
if (window.visualViewport) window.visualViewport.addEventListener("resize", onResize);
onResize();

canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); engine.pause(); });
canvas.addEventListener("webglcontextrestored", () => { if (pipeline) applyQualityTier(pipeline.getActiveTier()); onResize(); });

const prevVis = { px: 0, py: 0.4, roll: 0, bank: 0, fov: 72, shake: 0, squash: 0, scroll: 0, round: 0, bx: 0, by: 0, twist: 0 };
const currVis = { ...prevVis };
const FIXED_DT = 1 / 60;
let accumulator = 0, lastNow = performance.now();

function beginRunSimulation(seed, withCountdown = false) {
  viewMode = "PLAYING";
  gameOverHandled = false; crashCamTimer = 0;
  hud.setGameplayHudMode(true);
  ui.lobbyRail.classList.add("hidden");
  ui.hangarDrawer.classList.add("hidden");
  ui.settingsOverlay.classList.add("hidden");
  hud.hideModal();

  const s = SaveStore.get();
  engine.setBestScore(s.bestScore);
  engine.setUpgrades(s.upgrades.shield || 0, s.upgrades.slow || 0, s.upgrades.mag || 0, s.upgrades.surge || 0);
  engine.setGameMode(gameMode);
  hud.syncGhostUI();
  engine.clearReplay();
  rivalCore = null;
  ui.rivalBadge.classList.add("hidden");
  if (challengeReplay) {
    const repCopy = challengeReplay;
    engine.createRivalCore().then((rc) => {
      rc.setGameMode(gameMode);
      rc.loadReplay(repCopy.ticks, repCopy.masks, repCopy.count, true);
      rc.startRun(seed, false);
      rivalCore = rc;
    }).catch(() => {});
    hud.triggerCallout("LIVE GHOST RACE — BEAT YOUR RIVAL!", "#00f5d4");
  }
  challengeSeed = null; challengeReplay = null; lastRunSeed = seed;
  ghostRecording = []; ghostRecTimer = 0; lastCountdownSec = 0;
  engine.startRun(seed, withCountdown);
  accumulator = 0;
  Object.assign(prevVis, { px: 0, py: 0.4, roll: 0, bank: 0, fov: pipeline ? pipeline.cam.fov : 72, shake: 0, squash: 0, scroll: 0, round: 0, bx: 0, by: 0, twist: 0 });
  Object.assign(currVis, prevVis);
  if (pipeline) { pipeline.player.position.set(0, 0.4, 0); pipeline.player.scale.set(1, 1, 1); pipeline.player.visible = true; }
  lastSectorReached = 0; lastRunOrbs = 0; lastRunScore = 0;
  ui.score.textContent = pad(0); ui.speed.textContent = "1.0x";
  ui.slowmoTint.classList.remove("active"); ui.dashTint.classList.remove("active"); ui.surgeTint.classList.remove("active");
  ui.anomalyTint.classList.remove("wormhole", "blackhole"); ui.anomalyBanner.classList.add("hidden");
  ui.splitBanner.classList.add("hidden"); ui.countdown.classList.add("hidden");
  hud.updateJourneyBar(0, 0);
  if (!SaveStore.get().tutorialDone && !challengeReplay) {
    tutActive = true; tutStep = 0; tutTimer = 1.05; tutWaiting = false;
  } else {
    tutActive = false; tutStep = -1; tutWaiting = false;
  }
  hud.showTutorialStep(-1, touchMode);
}

function startGame(withCountdown = false) {
  if (performance.now() < lock || viewMode === "LAUNCHING") return;
  sfx.init();
  Platform.setWakeLock(true);
  document.body.classList.remove("clean-lobby");
  const seed = challengeSeed !== null ? challengeSeed : (gameMode === 1 ? getDailySeed() : ((Math.random() * 4294967296) >>> 0));

  // If launching from the 3D Orbital Launch Bay (and not reducedMotion), play cinematic launch!
  if ((viewMode === "LOBBY" || viewMode === "HANGAR") && !reducedMotion) {
    viewMode = "LAUNCHING";
    launchTimer = 0;
    pendingLaunchSeed = seed;
    ui.lobbyRail.classList.add("hidden");
    ui.hangarDrawer.classList.add("hidden");
    ui.settingsOverlay.classList.add("hidden");
    hud.hideModal();
    sfx.launchSeq();
    hud.triggerCallout("IGNITION • LAUNCHING TO SECTOR 1", "#38bdf8");
    return;
  }
  beginRunSimulation(seed, withCountdown);
}

function returnToLobby() {
  viewMode = "LOBBY";
  engine.enterMenu();
  hud.setGameplayHudMode(false);
  hud.hideModal();
  ui.hangarDrawer.classList.add("hidden");
  ui.settingsOverlay.classList.add("hidden");
  tutActive = false; tutStep = -1; tutWaiting = false; hud.showTutorialStep(-1, touchMode);
  ui.lobbyRail.classList.remove("hidden");
  rivalCore = null; ui.rivalBadge.classList.add("hidden");
  if (pipeline) pipeline.player.visible = true;
  hud.refreshProgressionUI();
}

function onRunEnded(finalScore, finalOrbs) {
  if (gameOverHandled) return;
  gameOverHandled = true;
  lock = performance.now() + 480;
  sfx.crash(); Platform.haptic([45, 30, 80]); rumbleGamepad(0.85, 0.7, 260); Platform.setWakeLock(false);
  crashCamTimer = reducedMotion ? 0 : 0.72; impactFlash = 1.0;
  lastRunScore = finalScore; lastRunOrbs = finalOrbs; rivalCore = null; ui.rivalBadge.classList.add("hidden");
  const px = pipeline ? pipeline.player.position.x : 0, py = pipeline ? pipeline.player.position.y : 0.4;
  engine.spawnShatter(px, py, 0, 32, ACCENT.player, 11);
  engine.spawnShatter(px, py, 0, 24, ACCENT.hazardEdge, 9);
  engine.burstParticles(px, py, 0, 95, ACCENT.hazardEdge, 10);
  engine.burstParticles(px, py, 0, 60, ACCENT.player, 8);
  if (pipeline) { pipeline.player.visible = false; pipeline.ghostMesh.visible = false; }
  ui.surgeFab.classList.add("hidden"); ui.anomalyBanner.classList.add("hidden");
  ui.splitBanner.classList.add("hidden"); ui.arcHud.classList.add("hidden");
  tutActive = false; tutWaiting = false; hud.showTutorialStep(-1, touchMode);
  ui.slowmoTint.classList.remove("active"); ui.dashTint.classList.remove("active"); ui.surgeTint.classList.remove("active");
  ui.anomalyTint.classList.remove("wormhole", "blackhole");

  const isRecord = SaveStore.recordRun({
    score: finalScore, orbs: finalOrbs, nearMisses: engine.nearMisses(),
    flips: engine.flipsCount(), rings: engine.ringsPassed(),
    mode: MODE_NAMES[gameMode] || "ENDLESS", ghostRecording, achMask: engine.achMask(),
  });
  hud.refreshProgressionUI();
  setTimeout(() => {
    if (currentPhase() !== PHASE.GAMEOVER) return;
    const bestVal = SaveStore.get().bestScore, t = hud.getLangPack();
    const summaryNode = hud.buildGameOverSummary(finalScore, finalOrbs, bestVal, isRecord);
    hud.showModal("MISSION TERMINATED", "HULL BREACH", summaryNode, t.again, true);
  }, reducedMotion ? 420 : 680);
}

function togglePause() {
  const p = currentPhase(), t = hud.getLangPack();
  if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) {
    engine.pause(); Platform.setWakeLock(false); ui.countdown.classList.add("hidden");
    hud.showModal("SYSTEM PAUSED", "FLIGHT HOLD", t.desc, t.resume, false);
  } else if (p === PHASE.PAUSED) {
    engine.resume(); Platform.setWakeLock(true); hud.hideModal();
  }
}

const actions = {
  flip() {
    const p = currentPhase();
    if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) {
      engine.queueFlip();
      if (tutActive && tutWaiting && tutStep === 1) {
        tutWaiting = false; tutStep = 2; tutTimer = 1.2;
        hud.showTutorialStep(-1, touchMode);
        hud.triggerCallout("GRAVITY MASTERED!", "#35f0c8");
      }
      const curPx = pipeline ? pipeline.player.position.x : 0; const curPy = pipeline ? pipeline.player.position.y : 0.4;
      sfx.flip(engine.surface() === 0, curPx / 3);
      Platform.haptic(12); rumbleGamepad(0.15, 0.25, 50);
      engine.burstParticles(curPx, curPy, 0, 14, TRAIL_PALETTES[SaveStore.get().trail || 0], 4.5);
    }
  },
  setSurface(s) {
    const p = currentPhase();
    if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) {
      engine.queueSetSurface(s);
      if (tutActive && tutWaiting && tutStep === 1) {
        tutWaiting = false; tutStep = 2; tutTimer = 1.2;
        hud.showTutorialStep(-1, touchMode);
        hud.triggerCallout("GRAVITY MASTERED!", "#35f0c8");
      } sfx.flip(s === 1, (pipeline ? pipeline.player.position.x / 3 : 0)); Platform.haptic(10);
    }
  },
  move(d) {
    const p = currentPhase();
    if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) {
      engine.queueMove(d);
      if (tutActive && tutWaiting && tutStep === 0) {
        tutWaiting = false; tutStep = 1; tutTimer = 1.5;
        hud.showTutorialStep(-1, touchMode);
        hud.triggerCallout("NICE DODGE!", "#38bdf8");
      } sfx.lane((pipeline ? pipeline.player.position.x / 3 : 0)); Platform.haptic(8);
    }
  },
  triggerSurge() { if (currentPhase() === PHASE.PLAYING) engine.queueSurge(); },
  togglePause,
  startGame,
};

const controls = bindControls({
  ui: { ...ui, optsOverlay: ui.settingsOverlay, closeOptsBtn: ui.closeSettingsBtn },
  sfx, getPhase: currentPhase, getTouchMode: () => touchMode, getSwipeThreshold: () => swipeThreshold, actions,
});

// Subtle tactile hover/click SFX for sci-fi buttons
document.addEventListener("pointerenter", (e) => {
  if (e.target instanceof Element && e.target.closest("button:not(:disabled)")) sfx.uiHover();
}, true);
document.addEventListener("click", (e) => {
  if (e.target instanceof Element && e.target.closest("button:not(:disabled)")) { sfx.init(); sfx.uiClick(); }
}, true);

// Lobby Rail & Drawer Wiring
ui.lobbyLaunchBtn.addEventListener("click", () => { ui.lobbyLaunchBtn.blur(); startGame(false); });
ui.lobbyHangarBtn.addEventListener("click", () => {
  viewMode = "HANGAR";
  hud.refreshProgressionUI();
  ui.lobbyRail.classList.add("hidden");
  ui.hangarDrawer.classList.remove("hidden");
});
ui.closeHangarBtn.addEventListener("click", () => {
  viewMode = "LOBBY";
  ui.hangarDrawer.classList.add("hidden");
  tutActive = false; tutStep = -1; tutWaiting = false; hud.showTutorialStep(-1, touchMode);
  ui.lobbyRail.classList.remove("hidden");
});
ui.lobbySettingsBtn.addEventListener("click", () => {
  hud.refreshProgressionUI();
  ui.settingsOverlay.classList.remove("hidden");
});
ui.closeSettingsBtn.addEventListener("click", () => {
  ui.settingsOverlay.classList.add("hidden");
  if (currentPhase() === PHASE.PAUSED && ui.overlay.classList.contains("hidden")) engine.resume();
});

const lobbyReturnBtn = document.getElementById("lobbyReturnBtn");
if (lobbyReturnBtn) lobbyReturnBtn.addEventListener("click", returnToLobby);

ui.modeStrip.addEventListener("click", (e) => {
  const btn = e.target.closest(".mode-chip"); if (!btn) return;
  gameMode = Number(btn.dataset.mode) || 0;
  for (const c of ui.modeStrip.querySelectorAll(".mode-chip")) c.classList.toggle("active", c === btn);
});
ui.cleanViewBtn.addEventListener("click", () => { if (currentPhase() === PHASE.MENU) document.body.classList.toggle("clean-lobby"); ui.cleanViewBtn.blur(); });
ui.fsBtn.addEventListener("click", () => {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.().catch(() => {});
  ui.fsBtn.blur();
});
ui.shareSeedBtn.addEventListener("click", async () => {
  const rep = engine.exportReplay();
  const repParam = rep.count > 0 ? `&replay=${encodeReplayUrlParam(rep.ticks, rep.masks, rep.count)}` : "";
  const url = `${location.origin}${location.pathname}?seed=${lastRunSeed}&mode=${gameMode}${repParam}`;
  try { await navigator.clipboard.writeText(url); hud.triggerCallout(repParam ? "REPLAY LINK COPIED!" : "CHALLENGE LINK COPIED!", "#35f0c8"); }
  catch (_) { hud.triggerCallout(`SEED: ${lastRunSeed}`, "#35f0c8"); }
});
if (ui.shareCardBtn) {
  ui.shareCardBtn.addEventListener("click", async () => {
    const rep = engine.exportReplay();
    const repParam = rep.count > 0 ? `&replay=${encodeReplayUrlParam(rep.ticks, rep.masks, rep.count)}` : "";
    const shareUrl = `${location.origin}${location.pathname}?seed=${lastRunSeed}&mode=${gameMode}${repParam}`;
    const s = SaveStore.get();
    let medals = 0; for (let b = 0; b < 12; b++) if (s.achievements & (1 << b)) medals++;
    const status = await shareOrDownloadScoreCard({
      score: lastRunScore, best: s.bestScore, orbs: lastRunOrbs,
      sectorIdx: lastSectorReached, mode: gameMode, chassisIdx: s.chassis || 0,
      medalsCount: medals, shareUrl,
    });
    if (status === "shared") hud.triggerCallout("SCORE CARD SHARED!", "#35f0c8");
    else if (status === "downloaded") hud.triggerCallout("SCORE CARD SAVED!", "#ffb938");
  });
}

ui.start.addEventListener("click", () => {
  ui.start.blur();
  const p = currentPhase();
  if (p === PHASE.PAUSED) togglePause();
  else if (p !== PHASE.PLAYING && p !== PHASE.COUNTDOWN) beginRunSimulation((Math.random() * 4294967296) >>> 0, false);
});
ui.mute.addEventListener("click", () => { sfx.init(); sfx.setMuted(!sfx.muted); hud.syncSoundUI(); ui.mute.blur(); });
ui.volumeSlider.addEventListener("input", (e) => { sfx.init(); sfx.setVolume(Number(e.target.value) / 100); hud.syncSoundUI(); });
ui.sfxToggleBtn.addEventListener("click", () => { sfx.init(); sfx.sfxEnabled = !sfx.sfxEnabled; sfx.savePrefs(); hud.syncSoundUI(); });
ui.synthMusicBtn.addEventListener("click", () => { sfx.init(); sfx.pulseEnabled = !sfx.pulseEnabled; sfx.savePrefs(); hud.syncSoundUI(); });
ui.optsBtn.addEventListener("click", () => {
  const p = currentPhase();
  if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) engine.pause();
  hud.refreshProgressionUI();
  ui.settingsOverlay.classList.remove("hidden");
  ui.optsBtn.blur();
});
document.querySelector(".settings-tabs").addEventListener("click", (e) => {
  const btn = e.target.closest(".tab-btn"); if (!btn) return;
  for (const b of document.querySelectorAll(".settings-tabs .tab-btn")) {
    const active = b === btn;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", String(active));
  }
  for (const panel of document.querySelectorAll(".settings-panel")) panel.classList.toggle("hidden", panel.id !== `stab-${btn.dataset.tab}`);
});
ui.tutorialSkipBtn.addEventListener("click", () => {
  tutActive = false; tutStep = -1; tutWaiting = false;
  SaveStore.get().tutorialDone = true; SaveStore.save();
  hud.showTutorialStep(-1, touchMode);
});
ui.replayTutorialBtn.addEventListener("click", () => {
  SaveStore.get().tutorialDone = false; SaveStore.save();
  ui.settingsOverlay.classList.add("hidden");
  hud.triggerCallout("TUTORIAL ARMED FOR NEXT RUN!", "#00f5d4");
});
ui.advToggleBtn.addEventListener("click", () => {
  const open = ui.advPanel.classList.toggle("hidden");
  ui.advToggleBtn.textContent = open ? "SHOW ADVANCED ENGINE TUNING" : "HIDE ADVANCED ENGINE TUNING";
});
ui.langPills.addEventListener("click", (e) => { const btn = e.target.closest(".opt-pill"); if (!btn) return; SaveStore.get().lang = btn.dataset.lang; SaveStore.save(); hud.applyLanguage(currentPhase()); });

const bindBuy = (btn, key, base) => btn.addEventListener("click", () => {
  const s = SaveStore.get(), lv = s.upgrades[key] || 0, cost = base * (lv + 1);
  if (lv < 5 && s.orbBank >= cost) { s.orbBank -= cost; s.upgrades[key] = lv + 1; SaveStore.save(); hud.refreshProgressionUI(); }
});
bindBuy(ui.buyShieldBtn, "shield", 50); bindBuy(ui.buySlowBtn, "slow", 40); bindBuy(ui.buyMagBtn, "mag", 40); bindBuy(ui.buySurgeBtn, "surge", 50);

ui.chassisPills.addEventListener("click", (e) => {
  const btn = e.target.closest(".opt-pill"); if (!btn) return;
  const idx = Number(btn.dataset.chassis), s = SaveStore.get();
  if (!s.unlockedChassis[idx]) { if (s.orbBank < CHASSIS_COSTS[idx]) return; s.orbBank -= CHASSIS_COSTS[idx]; s.unlockedChassis[idx] = true; }
  s.chassis = idx; SaveStore.save(); if (pipeline) pipeline.applyChassisSkin(idx); hud.refreshProgressionUI();
});
ui.trailPills.addEventListener("click", (e) => {
  const btn = e.target.closest(".opt-pill"); if (!btn) return;
  const idx = Number(btn.dataset.trail), s = SaveStore.get();
  if (!s.unlockedTrails[idx]) { if (s.orbBank < TRAIL_COSTS[idx]) return; s.orbBank -= TRAIL_COSTS[idx]; s.unlockedTrails[idx] = true; }
  s.trail = idx; SaveStore.save(); hud.refreshProgressionUI();
});

ui.ghostToggleBtn.addEventListener("click", () => { const s = SaveStore.get(); s.ghostEnabled = !s.ghostEnabled; SaveStore.save(); hud.syncGhostUI(); });
ui.drsToggleBtn.addEventListener("click", () => { const s = SaveStore.get(); s.autoDrs = !s.autoDrs; SaveStore.save(); if (!s.autoDrs) if (pipeline) pipeline.setDynamicScaling(1.0, 0.5); hud.syncDrsAndTelemetryUI(); });
ui.telemetryToggleBtn.addEventListener("click", () => { const s = SaveStore.get(); s.showTelemetry = !s.showTelemetry; SaveStore.save(); hud.syncDrsAndTelemetryUI(); });
ui.presetCards.addEventListener("click", (e) => { const btn = e.target.closest(".preset-card"); if (btn) applyQualityTier(Number(btn.dataset.tier)); });
ui.touchModePills.addEventListener("click", (e) => { const btn = e.target.closest(".touch-card"); if (btn) applyTouchMode(Number(btn.dataset.mode)); });
ui.motionToggleBtn.addEventListener("click", () => {
  reducedMotion = !reducedMotion;
  ui.motionToggleBtn.classList.toggle("active", !reducedMotion);
  ui.motionToggleBtn.textContent = reducedMotion ? "REDUCED MOTION" : "FULL ROLL & SHAKE";
  engine.setReducedMotion(reducedMotion);
});
ui.swipeSlider.addEventListener("input", (e) => { swipeThreshold = Number(e.target.value); ui.swipeVal.textContent = `${swipeThreshold}px`; engine.setSwipeThreshold(swipeThreshold); });
ui.pause.addEventListener("click", () => { togglePause(); ui.pause.blur(); });

async function initEngine() {
  const s = SaveStore.get();
  // Paint & hydrate Lobby UI immediately (0ms wait for WebGL!)
  for (const c of ui.modeStrip.querySelectorAll(".mode-chip")) c.classList.toggle("active", Number(c.dataset.mode) === gameMode);
  ui.motionToggleBtn.classList.toggle("active", !reducedMotion);
  ui.motionToggleBtn.textContent = reducedMotion ? "REDUCED MOTION" : "FULL ROLL & SHAKE";
  applyTouchMode(touchMode);
  hud.applyLanguage(PHASE.MENU);
  hud.syncSoundUI();
  hud.refreshProgressionUI();

  // Defer WebGL2 shader compilation until right after first paint (Option B for 92+ Mobile Lighthouse!)
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
  pipeline = createScenePipeline(canvas, box);
  pipeline.applyChassisSkin(s.chassis || 0);

  try {
    await engine.initWasm(1800);
    engine.setBestScore(s.bestScore);
    engine.setUpgrades(s.upgrades.shield || 0, s.upgrades.slow || 0, s.upgrades.mag || 0, s.upgrades.surge || 0);
    engine.setGameMode(gameMode);
    engine.setReducedMotion(reducedMotion);
    applyQualityTier(pipeline.getActiveTier());
    hud.syncDrsAndTelemetryUI();
    engine.setSwipeThreshold(swipeThreshold);
    hud.syncGhostUI();
    onResize();
    engine.enterMenu();
  } catch (_) {
    try { engine.enterMenu(); } catch (__) {}
  } finally {
    const label = pipeline ? pipeline.getBackendLabel() : "WebGL2";
    ui.lobbyTag.textContent = engine.isWasm() ? `C++20 WASM SIMD ENGINE` : `${label.toUpperCase()} ENGINE`;
    ui.lobbyLaunchBtn.disabled = false;
    ui.lobbyLaunchBtn.textContent = challengeReplay ? "RACE RIVAL GHOST" : challengeSeed !== null ? "LAUNCH CHALLENGE" : hud.getLangPack().play;
    ui.start.disabled = false;
  }
}
initEngine();

function stepSimulation(dt) {
  if (!pipeline || !engine.isReady()) return;
  controls.tickCooldown(dt);
  Object.assign(prevVis, currVis);

  if (viewMode === "LAUNCHING") {
    launchTimer += dt;
    const p = Math.min(1, launchTimer / LAUNCH_DURATION);
    pipeline.tunnelFx.updateLaunchBay("LAUNCHING", p, dt);
    pipeline.applyBiome(0, dt, ANOMALY.NONE, APHASE.NONE);
    const thrCol = TRAIL_PALETTES[SaveStore.get().trail || 0];
    pipeline.thrusterMat.color.setHex(thrCol); pipeline.thrusterLight.color.setHex(thrCol);
    pipeline.thrusterL.scale.set(1, 1.2 + p * 2.1, 1); pipeline.thrusterR.scale.set(1, 1.2 + p * 2.1, 1);
    engine.emitParticle(0, 0.55, 0.8, (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 0.8, 5 + p * 18, thrCol);
    engine.stepVfx(dt, 6 + p * 24, false, p * 0.5, TIER_CONFIG[pipeline.getActiveTier()].particles, TIER_CONFIG[pipeline.getActiveTier()].streaks);
    pipeline.syncVfxBuffers(engine.vfxViews());
    if (p >= 1) beginRunSimulation(pendingLaunchSeed, false);
    return;
  }

  let simDt = dt;
  if (tutActive && viewMode === "PLAYING") {
    if (tutWaiting && (tutStep === 0 || tutStep === 1)) {
      simDt = dt * 0.22; // Subway Surfers bullet-time while awaiting swipe/tap!
    } else if (tutTimer > 0) {
      tutTimer -= dt;
      if (tutTimer <= 0) {
        tutWaiting = true;
        hud.showTutorialStep(tutStep, touchMode);
        if (tutStep === 2) tutTimer = 4.2; // Auto-complete orb hint after 4.2s if no orb yet
      }
    } else if (tutStep === 2 && tutWaiting) {
      tutTimer -= dt;
      if (tutTimer <= -4.2) {
        tutActive = false; tutWaiting = false; tutStep = -1;
        SaveStore.get().tutorialDone = true; SaveStore.save();
        hud.showTutorialStep(-1, touchMode);
        hud.triggerCallout("SYSTEMS ONLINE — GOOD LUCK!", "#35f0c8");
      }
    }
  }
  const ev = engine.step(simDt);
  const h = engine.hudFloat32();
  const phase = h[0] | 0, score = h[1] | 0, orbs = h[3] | 0, effSpeed = h[4], speedMult = h[5], combo = h[6] | 0;
  const shielded = h[8] > 0.5, slowT = h[9], slowPct = h[10] * 100, magT = h[11], magPct = h[12] * 100;
  const px = h[13], py = h[14], roll = h[15], bank = h[16], fov = h[17], shake = h[18], squash = h[19], scroll = h[20];
  const cdTimer = h[23], dashT = h[24], dashPct = h[25] * 100, dblT = h[26], dblPct = h[27] * 100;
  const ghostOn = h[28] > 0.5, gx = h[29], gy = h[30], gRoll = h[31];
  const surgeMeter = h[32], surgeT = h[33], surgePct = h[34] * 100, shieldCh = h[35] | 0, invulnT = h[37];
  const drsScale = h[38] || 1.0, avgMs = h[40] || 16.6;
  const aType = h[44] | 0, aPhase = h[45] | 0, aProg = h[46], roundness = h[47], bendX = h[48], bendY = h[49], twist = h[50], portalZ = h[51], portalOpen = h[52], warpInt = h[53];
  const bloomScale = h[54] || 0.5, thermalLoad = h[55] || 0, isBoss = h[56] > 0.5;
  const sectorIdx = h[58] | 0, sectorProg = h[59] || 0, splitActive = h[60] > 0.5, splitZ = h[61] || -120, bossCoresHit = h[62] | 0;
  const lockProg = h[63] || 0, lockX = h[64] || 0, lockY = h[65] || 0, lockZ = h[66] || -120, overchargeT = h[67] || 0;

  currVis.px = px; currVis.py = py; currVis.roll = roll; currVis.bank = bank; currVis.fov = fov;
  currVis.shake = shake; currVis.squash = squash; currVis.scroll = scroll;
  currVis.round = roundness; currVis.bx = bendX; currVis.by = bendY; currVis.twist = twist;

  if ((ev & EV.DIED) || (phase === PHASE.GAMEOVER && !gameOverHandled)) onRunEnded(score, orbs);

  const playing = phase === PHASE.PLAYING, activeRun = playing || phase === PHASE.COUNTDOWN;
  const inBay = phase === PHASE.MENU;
  sfx.tickSynth(dt, playing, slowT > 0, surgeT > 0, combo, aType, aPhase);
  pipeline.applyBiome(inBay ? 0 : sectorIdx, dt, aType, aPhase);
  pipeline.tunnelFx.updateLaunchBay(inBay ? viewMode : "PLAYING", 0, dt);
  pipeline.tunnelFx.updateSplitGate(playing && splitActive, splitZ, bendX, bendY, dt);

  if (SaveStore.get().autoDrs) pipeline.setDynamicScaling(drsScale, bloomScale);

  telemetryTimer += dt;
  if (telemetryTimer >= 0.25) { telemetryTimer = 0; hud.updateTelemetry(avgMs, thermalLoad); }

  pipeline.tunnelFx.updateAnomalyVisuals(dt, aType, aPhase, portalZ, portalOpen, bendX, bendY, isBoss);

  if (phase === PHASE.COUNTDOWN) {
    const sec = Math.max(1, Math.ceil(cdTimer));
    if (sec !== lastCountdownSec) { lastCountdownSec = sec; ui.countdown.textContent = String(sec); ui.countdown.classList.remove("hidden"); }
  } else ui.countdown.classList.add("hidden");

  const flow = playing ? effSpeed : inBay ? 2.5 : phase === PHASE.GAMEOVER ? effSpeed * 0.15 : 0;
  const tierCfg = TIER_CONFIG[pipeline.getActiveTier()];
  const bhPull = aType === ANOMALY.BLACKHOLE && aPhase === APHASE.ACTIVE;
  engine.stepVfx(crashCamTimer > 0 ? dt * 0.25 : dt, flow, bhPull, warpInt, tierCfg.particles, tierCfg.streaks);
  pipeline.syncVfxBuffers(engine.vfxViews());

  if (crashCamTimer > 0) crashCamTimer = Math.max(0, crashCamTimer - dt);
  if (impactFlash > 0) impactFlash = Math.max(0, impactFlash - dt * 3.2);
  pipeline.impactLight.intensity = impactFlash * 9.0; pipeline.impactLight.position.set(px, py, 1.2);

  if (inBay) {
    pipeline.player.visible = true;
    pipeline.shieldBubble.visible = false;
    pipeline.ghostMesh.visible = false;
    pipeline.reticle.position.set(0, -999, 0);
    pipeline.lockReticle.visible = false;
    const thrCol = TRAIL_PALETTES[SaveStore.get().trail || 0];
    pipeline.thrusterMat.color.setHex(thrCol); pipeline.thrusterLight.color.setHex(thrCol);
    pipeline.thrusterLight.position.set(0, 0.7, 0.8);
    const idlePulse = 0.72 + Math.sin(performance.now() * 0.012) * 0.12;
    pipeline.thrusterL.scale.set(1, idlePulse, 1); pipeline.thrusterR.scale.set(1, idlePulse, 1);
    if ((SaveStore.get().chassis || 0) === 2) { pipeline.coreMesh.rotation.z -= dt * 1.4; pipeline.coreEdge.rotation.copy(pipeline.coreMesh.rotation); }
    pipeline.syncDirectInstances({ cBlk: 0, cLas: 0, cOrb: 0, cRng: 0, cEnm: 0, cBlt: 0 });
  } else if (activeRun) {
    pipeline.player.visible = invulnT <= 0 || Math.floor(invulnT * 24) % 2 === 0;
    const thrScale = 0.85 + Math.min(1.1, (flow - 12) * 0.04) + (surgeT > 0 ? 0.5 : 0) + Math.sin(performance.now() * 0.04) * 0.14;
    pipeline.thrusterL.scale.set(1, thrScale, 1); pipeline.thrusterR.scale.set(1, thrScale, 1);
    const thrCol = surgeT > 0 ? ACCENT.hyperRing : dashT > 0 ? ACCENT.dash : TRAIL_PALETTES[SaveStore.get().trail || 0];
    pipeline.thrusterMat.color.setHex(thrCol); pipeline.thrusterLight.color.setHex(thrCol); pipeline.thrusterLight.position.set(px, py, 0.6);
    if ((SaveStore.get().chassis || 0) === 2) { pipeline.coreMesh.rotation.z -= flow * dt * 0.35; pipeline.coreEdge.rotation.copy(pipeline.coreMesh.rotation); }
    pipeline.shieldBubble.visible = shielded || dashT > 0 || surgeT > 0;
    if (pipeline.shieldBubble.visible) {
      pipeline.shieldBubble.material.color.setHex(surgeT > 0 ? ACCENT.hyperRing : dashT > 0 ? ACCENT.dash : ACCENT.shield);
      pipeline.shieldBubble.rotation.y += dt * 2.1; pipeline.shieldBubble.rotation.z -= dt * 1.4;
    }
    pipeline.reticle.position.set(px, engine.surface() ? H - 0.04 : 0.04, 0);
    if (playing && lockProg > 0.05 && lockZ > -72) {
      const ld = Math.max(0, -lockZ) / 96, ld2 = ld * ld;
      pipeline.lockReticle.visible = true;
      pipeline.lockReticle.position.set(lockX + bendX * ld2 * 18, lockY + bendY * ld2 * 12, lockZ + 0.6);
      const sLock = 1.45 - lockProg * 0.55;
      pipeline.lockReticle.scale.set(sLock, sLock, 1);
      pipeline.lockReticle.rotation.z += dt * (overchargeT > 0 ? 7.5 : 4.2);
      pipeline.lockReticle.material.color.setHex(overchargeT > 0 ? 0xffb938 : (lockProg > 0.85 ? 0xff5e3a : 0x00f5d4));
    } else {
      pipeline.lockReticle.visible = false;
    }
    if (playing && rivalCore && rivalCore.alive) {
      rivalCore.step(simDt);
      const rDistDiff = rivalCore.dist - h[43];
      pipeline.ghostMesh.visible = true;
      pipeline.ghostMesh.position.set(rivalCore.px, rivalCore.py, Math.max(-18, Math.min(4, -rDistDiff * 0.35 - 0.5)));
      pipeline.ghostMesh.rotation.z = rivalCore.roll;
      ui.rivalBadge.classList.remove("hidden");
      const ahead = score >= rivalCore.score();
      ui.rivalBadge.textContent = ahead ? `YOU LEAD +${score - rivalCore.score()}` : `RIVAL AHEAD +${rivalCore.score() - score}`;
      ui.rivalBadge.classList.toggle("leading", ahead);
    } else {
      pipeline.ghostMesh.visible = playing && ghostOn;
      if (pipeline.ghostMesh.visible) { pipeline.ghostMesh.position.set(gx, gy, -0.4); pipeline.ghostMesh.rotation.z = gRoll; }
      ui.rivalBadge.classList.add("hidden");
    }
    const baseTrail = TRAIL_PALETTES[SaveStore.get().trail || 0];
    const trailCol = surgeT > 0 ? ACCENT.hyperRing : dashT > 0 ? ACCENT.dash : magT > 0 ? ACCENT.magnet : slowT > 0 ? ACCENT.slowmo : baseTrail;
    engine.emitParticle(px, py, 0.5, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, 2, trailCol);
    pipeline.syncDirectInstances(engine.packInstances(bendX, bendY));
  }

  if (playing) {
    ghostRecTimer += dt;
    if (ghostRecTimer >= 0.08 && ghostRecording.length < 600) {
      ghostRecTimer = 0;
      ghostRecording.push([Number((ghostRecording.length * 0.08).toFixed(2)), Number(px.toFixed(2)), Number(py.toFixed(2)), Number(roll.toFixed(2))]);
    }
    const pan = px / 3;
    if (ev & EV.ORB) {
      sfx.orb(combo, pan); engine.burstParticles(px, py, 0, 22, ACCENT.orb, 6);
      if (tutActive && tutStep === 2) {
        tutActive = false; tutWaiting = false; tutStep = -1;
        SaveStore.get().tutorialDone = true; SaveStore.save();
        hud.showTutorialStep(-1, touchMode);
        hud.triggerCallout("SYSTEMS ONLINE — GOOD LUCK!", "#35f0c8");
      }
    }
    if (ev & EV.HYPER_RING) { sfx.ringPass(pan); engine.burstParticles(px, py, 0, 34, ACCENT.hyperRing, 8); hud.triggerCallout("HYPER RING +150", "#00f5d4"); }
    if (ev & EV.SURGE_PICKUP) { sfx.powerup("surge"); engine.burstParticles(px, py, 0, 30, ACCENT.surgeCell, 7); hud.triggerCallout("SURGE CELL +45%", "#c084fc"); }
    if (ev & EV.SURGE_READY) { sfx.powerup("surge"); Platform.haptic([20, 20, 20]); hud.triggerCallout("QUANTUM SURGE READY!", "#00f5d4"); }
    if (ev & EV.SURGE_START) { sfx.surgeStart(); Platform.haptic([40, 20, 60]); rumbleGamepad(0.6, 0.5, 180); engine.burstParticles(px, py, 0, 65, ACCENT.hyperRing, 11); hud.triggerCallout("QUANTUM SURGE!", "#00f5d4"); }
    if (ev & EV.SHIELD_PICKUP) { sfx.powerup("shield"); engine.burstParticles(px, py, 0, 28, ACCENT.shield, 7); hud.triggerCallout(`AEGIS x${shieldCh}`, "#35f0c8"); }
    if (ev & EV.SHIELD_BREAK) {
      if (ev & EV.SMASH) { sfx.smash(pan); engine.spawnShatter(px, py, -0.5, 22, ACCENT.hazardEdge, 12); impactFlash = 0.7; }
      else sfx.shieldBreak();
      Platform.haptic([28, 18, 42]); rumbleGamepad(0.55, 0.4, 130);
      engine.burstParticles(px, py, 0, 50, (ev & EV.SMASH) ? ACCENT.hyperRing : ACCENT.shield, 9);
      hud.triggerCallout((ev & EV.SMASH) ? (surgeT > 0 ? "SURGE SMASH +100" : "SMASH +75") : "SHIELD SAVED", "#35f0c8");
    }
    if (ev & EV.SLOWMO_PICKUP) { sfx.powerup("slowmo"); engine.burstParticles(px, py, 0, 28, ACCENT.slowmo, 7); hud.triggerCallout("CHRONO WARP", "#38bdf8"); }
    if (ev & EV.MAGNET_PICKUP) { sfx.powerup("magnet"); engine.burstParticles(px, py, 0, 28, ACCENT.magnet, 7); hud.triggerCallout("ORB MAGNET", "#d946ef"); }
    if (ev & EV.DASH_PICKUP) { sfx.powerup("magnet"); engine.burstParticles(px, py, 0, 32, ACCENT.dash, 8); hud.triggerCallout("PHASE DASH", "#fb923c"); }
    if (ev & EV.DOUBLE_PICKUP) { sfx.powerup("shield"); engine.burstParticles(px, py, 0, 32, ACCENT.dbl, 8); hud.triggerCallout("2X SCORE", "#a3e635"); }
    if (ev & EV.NEAR_MISS) { sfx.nearMiss(pan); hud.triggerCallout("NEAR MISS +25", "#ffb938"); }
    if (ev & EV.LOCK_ON) { sfx.lockOn(pan); }
    if (ev & EV.ENEMY_KILL) { sfx.enemyKill(pan); impactFlash = 0.65; Platform.haptic([18, 12, 24]); rumbleGamepad(0.45, 0.35, 90); engine.spawnShatter(lockX || px, lockY || py, Math.max(-30, lockZ || -8), 16, 0xff5e3a, 11); hud.triggerCallout("DRONE DOWN +200", "#00f5d4"); }
    if (ev & EV.EMP_DEFLECT) { sfx.empDeflect(pan); impactFlash = 0.45; Platform.haptic([16, 10, 18]); engine.burstParticles(px, py, -1.5, 28, 0x00f5d4, 9); hud.triggerCallout("EMP DEFLECT +150", "#38bdf8"); }
    if (ev & EV.SPLIT_GATE_SPAWN) { hud.triggerCallout("ROUTE CHOICE AHEAD!", "#ffb938"); }
    if (ev & EV.ROUTE_RISK) { sfx.routeChoice(true); hud.flashAnomaly(reducedMotion); hud.triggerCallout("WARP SHORTCUT • 2X + OVERCHARGE!", "#ffb938"); }
    if (ev & EV.ROUTE_SAFE) { sfx.routeChoice(false); hud.flashAnomaly(reducedMotion); hud.triggerCallout("REPAIR CONDUIT • +1 AEGIS + EMP!", "#35f0c8"); }
    if (ev & EV.SECTOR_SHIFT) {
      const sec = SECTORS[sectorIdx % SECTORS.length];
      setTimeout(() => { if (currentPhase() === PHASE.PLAYING) hud.triggerCallout(`ENTERING ${sec.name}`, sec.accent); }, 700);
    }
    if (ev & EV.BOSS_START) { hud.triggerCallout("SINGULARITY ESCAPE BOSS!", "#f43f5e"); }
    else if (ev & EV.ANOMALY_TELEGRAPH) { sfx.anomalyTelegraph(); hud.triggerCallout(aType === ANOMALY.BLACKHOLE ? "BLACK HOLE DETECTED!" : "WORMHOLE OPENING!", aType === ANOMALY.BLACKHOLE ? "#ff8a3d" : "#00f5d4"); }
    if (ev & EV.ANOMALY_ENTER) { sfx.anomalyEnter(aType === ANOMALY.BLACKHOLE); hud.flashAnomaly(reducedMotion); rumbleGamepad(0.7, 0.6, 220); hud.triggerCallout(isBoss ? "OUTER LANES COLLAPSING!" : (aType === ANOMALY.BLACKHOLE ? "EVENT HORIZON — SURVIVE!" : "WORMHOLE RUSH — 2X!"), aType === ANOMALY.BLACKHOLE ? "#ff8a3d" : "#00f5d4"); }
    if (ev & EV.ANOMALY_COMPLETE) { sfx.anomalyComplete(); hud.flashAnomaly(reducedMotion); hud.triggerCallout(aType === ANOMALY.BLACKHOLE ? "ESCAPED! +500 & FULL SURGE" : "WORMHOLE CLEARED +250", "#ffb938"); }
    const checkMission = (type, val, abs = false) => {
      const done = reportMissionProgress(type, val, abs);
      for (const m of done) hud.triggerCallout(`MISSION COMPLETE! +${m.reward} ORBS`, "#ffb938");
    };
    if (ev & EV.ORB) checkMission("orbs", 1);
    if (combo >= 10) checkMission("streak", combo, true);
    if (ev & EV.NEAR_MISS) checkMission("nearmiss", 1);
    if (ev & EV.ROUTE_RISK) checkMission("warp", 1);
    if (ev & EV.SECTOR_SHIFT) { lastSectorReached = Math.max(lastSectorReached, sectorIdx); checkMission("sector", sectorIdx, true); }
    if (score >= 2000) checkMission("score", score, true);
    if (ev & EV.BOSS_CORE_HIT) {
      sfx.smash(pan); engine.spawnShatter(px, py, -0.5, 26, 0xff3d7f, 13); impactFlash = 0.85;
      checkMission("bosscore", 1);
      hud.triggerCallout(`GRAVITY CORE SHATTERED (${Math.min(3, bossCoresHit)}/3)!`, "#ffb938");
    }
    if (ev & EV.BOSS_SHATTERED) {
      sfx.anomalyComplete(); hud.flashAnomaly(reducedMotion);
      engine.spawnShatter(px, py, -1.0, 48, 0xffb938, 15);
      hud.triggerCallout("SINGULARITY SHATTERED! +1500 & +50 ORBS!", "#ffb938");
    }
    if (ev & EV.ACHIEVEMENT) hud.triggerCallout("MEDAL UNLOCKED", "#ffb938");

    hud.updateJourneyBar(sectorIdx, sectorProg);
    ui.splitBanner.classList.toggle("hidden", !splitActive);

    const inActiveAnom = aPhase === APHASE.ACTIVE && aType !== ANOMALY.NONE;
    ui.anomalyBanner.classList.toggle("hidden", !inActiveAnom);
    ui.anomalyBanner.classList.toggle("blackhole", aType === ANOMALY.BLACKHOLE);
    if (inActiveAnom) {
      ui.anomalyLabel.textContent = isBoss ? `SINGULARITY BOSS • CORES ${Math.min(3, bossCoresHit)}/3` : (aType === ANOMALY.BLACKHOLE ? "BLACK HOLE EVENT HORIZON" : "WORMHOLE RUSH 2X");
      ui.anomalyBar.style.transform = `scaleX(${Math.max(0, Math.min(1, aProg))})`;
    }
    ui.anomalyTint.classList.toggle("wormhole", inActiveAnom && aType === ANOMALY.WORMHOLE);
    ui.anomalyTint.classList.toggle("blackhole", inActiveAnom && aType === ANOMALY.BLACKHOLE);

    const surgeReady = surgeMeter >= 0.999 && surgeT <= 0;
    ui.badgeSurge.classList.toggle("ready", surgeReady || surgeT > 0);
    ui.surgeLabel.textContent = surgeT > 0 ? "SURGE ACTIVE" : surgeReady ? "SURGE READY [E]" : `SURGE ${Math.round(surgeMeter * 100)}%`;
    ui.barSurge.style.transform = `scaleX(${Math.max(0, Math.min(1, surgeT > 0 ? surgePct / 100 : surgeMeter))})`;
    ui.surgeFab.classList.toggle("hidden", !surgeReady);
    ui.surgeTint.classList.toggle("active", surgeT > 0);

    ui.badgeShield.classList.toggle("hidden", !shielded);
    if (shielded) ui.shieldLabel.textContent = `AEGIS x${shieldCh}`;
    ui.badgeSlowMo.classList.toggle("hidden", slowT <= 0); ui.slowmoTint.classList.toggle("active", slowT > 0);
    if (slowT > 0) ui.barSlowMo.style.transform = `scaleX(${Math.max(0, Math.min(1, slowPct / 100))})`;
    ui.badgeMagnet.classList.toggle("hidden", magT <= 0);
    if (magT > 0) ui.barMagnet.style.transform = `scaleX(${Math.max(0, Math.min(1, magPct / 100))})`;
    ui.badgeDash.classList.toggle("hidden", dashT <= 0); ui.dashTint.classList.toggle("active", dashT > 0);
    if (dashT > 0) ui.barDash.style.transform = `scaleX(${Math.max(0, Math.min(1, dashPct / 100))})`;
    ui.badgeDouble.classList.toggle("hidden", dblT <= 0);
    if (dblT > 0) ui.barDouble.style.transform = `scaleX(${Math.max(0, Math.min(1, dblPct / 100))})`;
    ui.comboBadge.classList.toggle("hidden", combo < 2);
    if (combo >= 2) ui.comboText.textContent = `${combo}x STREAK`;

    ui.score.textContent = pad(score);
    if (score > SaveStore.get().bestScore) ui.high.textContent = pad(score);
    ui.orbs.textContent = String(SaveStore.get().orbBank + orbs);
    ui.speed.textContent = speedMult.toFixed(1) + "x";
    ui.arcHud.classList.remove("hidden");
    const spdNorm = Math.max(0, Math.min(1, (speedMult - 0.8) / 2.2));
    ui.arcSpeedPath.style.strokeDashoffset = String(224 * (1 - spdNorm));
    const srgNorm = surgeT > 0 ? (surgePct / 100) : surgeMeter;
    ui.arcSurgePath.style.strokeDashoffset = String(184 * (1 - Math.max(0, Math.min(1, srgNorm))));
    ui.arcHud.classList.toggle("surge-ready", surgeReady || surgeT > 0);
    ui.arcHud.classList.toggle("warp", warpInt > 0.25 || dashT > 0);
    ui.arcMach.textContent = speedMult.toFixed(1) + "x";
    ui.arcSub.textContent = surgeT > 0 ? "OVERDRIVE" : (warpInt > 0.25 ? "WARP" : "MACH");
  } else {
    ui.surgeFab.classList.add("hidden"); ui.anomalyBanner.classList.add("hidden");
    ui.splitBanner.classList.add("hidden"); ui.anomalyTint.classList.remove("wormhole", "blackhole");
    ui.arcHud.classList.add("hidden");
  }
}

const up = new THREE.Vector3(), look = new THREE.Vector3();
const lerp = (a, b, t) => a + (b - a) * t;

function renderInterpolated(alpha) {
  if (!pipeline) return;
  const cam = pipeline.cam;
  const nowS = performance.now() * 0.001;

  if (viewMode === "LOBBY" || viewMode === "HANGAR" || viewMode === "LAUNCHING") {
    const hoverY = 0.52 + Math.sin(nowS * 2.2) * 0.06;
    pipeline.player.position.set(0, hoverY, 0);
    pipeline.player.rotation.set(0, viewMode === "HANGAR" ? nowS * 0.55 : 0, Math.sin(nowS * 1.4) * 0.06);
    pipeline.player.scale.set(1, 1, 1);
    pipeline.tunnelFx.updateMorphTunnel((nowS * 1.2) % 4, 0, 0, 0, 0, true);

    const par = controls.getParallax();
    cam.up.set(0, 1, 0);
    if (viewMode === "LAUNCHING") {
      const p = Math.min(1, launchTimer / LAUNCH_DURATION);
      const ease = p * p * (3 - 2 * p);
      cam.position.set(lerp(2.4, 0, ease), lerp(1.5, 3.0, ease), lerp(3.4, 7.0, ease));
      cam.lookAt(0, lerp(0.6, 2.0, ease), lerp(0, -30, ease));
      cam.fov = lerp(58, 76, ease);
      cam.updateProjectionMatrix();
      pipeline.renderFrame(0.001 + ease * 0.005);
      return;
    }

    if (viewMode === "HANGAR") {
      // Live 3D Hangar close-up on the right half so drawer on left doesn't block ship
      cam.position.lerp(new THREE.Vector3(1.65 + par.x * 0.35, 1.05 - par.y * 0.2, 2.35), 0.08);
      cam.lookAt(-0.45, 0.55, 0);
      cam.fov += (48 - cam.fov) * 0.08;
    } else {
      // Orbital Launch Bay hero orbit (offset right so left-rail UI leaves 70% clear!)
      const angle = Math.sin(nowS * 0.28) * 0.55 + par.x * 0.25;
      const targetPos = new THREE.Vector3(Math.sin(angle) * 3.8 + 0.8, 1.55 - par.y * 0.25, Math.cos(angle) * 3.8 + 0.6);
      cam.position.lerp(targetPos, 0.07);
      cam.lookAt(-0.7, 0.9, -4.0);
      cam.fov += (58 - cam.fov) * 0.08;
    }
    cam.updateProjectionMatrix();
    pipeline.renderFrame(0.0008);
    return;
  }

  const px = lerp(prevVis.px, currVis.px, alpha), py = lerp(prevVis.py, currVis.py, alpha);
  const roll = lerp(prevVis.roll, currVis.roll, alpha), bank = lerp(prevVis.bank, currVis.bank, alpha);
  const fov = lerp(prevVis.fov, currVis.fov, alpha), shake = currVis.shake, squash = lerp(prevVis.squash, currVis.squash, alpha);
  const round = lerp(prevVis.round, currVis.round, alpha), bx = lerp(prevVis.bx, currVis.bx, alpha), by = lerp(prevVis.by, currVis.by, alpha);

  let scrollDelta = currVis.scroll - prevVis.scroll;
  if (scrollDelta < -2) scrollDelta += 4;
  const scroll = (prevVis.scroll + scrollDelta * alpha) % 4;
  pipeline.tunnelFx.updateMorphTunnel(scroll, round, bx, by, currVis.twist, false);

  pipeline.player.position.set(px, py, 0);
  pipeline.player.rotation.set(0, 0, -bank * 6.5);
  pipeline.player.scale.set(1 - squash * 0.22, 1 + squash * 0.28, 1 - squash * 0.22);

  up.set(-Math.sin(roll), Math.cos(roll), 0);
  const cx = px * 0.55;
  cam.position.set(cx + (Math.random() - 0.5) * shake * 0.32, 2 + (Math.random() - 0.5) * shake * 0.32, 0).addScaledVector(up, 1.0);
  cam.position.z = 7; cam.up.copy(up);
  look.set(cx + bx * 3.5, 2 + by * 2.5, -30);
  cam.lookAt(look); cam.rotation.z += bank;
  cam.fov += (fov - cam.fov) * 0.22; cam.updateProjectionMatrix();

  if (crashCamTimer > 0) {
    const cOrbit = (0.72 - crashCamTimer) * 2.1;
    cam.position.x += Math.sin(cOrbit) * 1.4;
    cam.position.z = 7.0 - (0.72 - crashCamTimer) * 1.6;
    cam.lookAt(px, py, -2);
  }
  const warpChroma = (currVis.fov - 72) * 0.00012 + currVis.shake * 0.0045;
  pipeline.renderFrame(reducedMotion ? 0 : Math.max(0.0008, Math.min(0.012, warpChroma)));
}

function loop(now) {
  const rawMs = Math.min(50, Math.max(0, now - lastNow));
  lastNow = now;
  engine.recordFrameMs(rawMs);
  controls.pollGamepad();

  accumulator += rawMs / 1000;
  let steps = 0;
  while (accumulator >= FIXED_DT && steps < 3) {
    stepSimulation(FIXED_DT);
    accumulator -= FIXED_DT;
    steps++;
  }
  if (steps === 3) accumulator = 0;

  renderInterpolated(accumulator / FIXED_DT);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
