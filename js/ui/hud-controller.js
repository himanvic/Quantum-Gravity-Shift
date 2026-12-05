import { ACHIEVEMENTS, CHASSIS_COSTS, I18N, PHASE, Platform, SECTORS, TRAIL_COSTS, pad } from "../core/constants.js";
import { SaveStore } from "../core/save-store.js";
import { getDailyMissions } from "../core/missions.js";

const $ = (id) => document.getElementById(id);

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

export function createHudController({ sfx, engine, pipeline }) {
  const ui = {
    score: $("uiScore"), high: $("uiHigh"), orbs: $("uiBank"), speed: $("uiSpeed"),
    lblScore: $("lblScore"), lblBest: $("lblBest"), lblBank: $("lblBank"), lblSpeed: $("lblSpeed"),
    lobbyRail: $("lobbyRail"), overlay: $("modalOverlay"), optsOverlay: $("optsOverlay"),
    hangarDrawer: $("hangarDrawer"), settingsOverlay: $("settingsOverlay"),
    tag: $("modalTag"), title: $("modalTitle"), desc: $("modalDesc"), start: $("startBtn"), shareSeedBtn: $("shareSeedBtn"), shareCardBtn: $("shareCardBtn"),
    lobbyLaunchBtn: $("lobbyLaunchBtn"), lobbyHangarBtn: $("lobbyHangarBtn"), lobbySettingsBtn: $("lobbySettingsBtn"),
    closeHangarBtn: $("closeHangarBtn"), closeSettingsBtn: $("closeSettingsBtn"),
    lobbyTag: $("lobbyTag"), lobbyDesc: $("lobbyDesc"), lobbyBest: $("lobbyBest"), lobbyBank: $("lobbyBank"),
    modeStrip: $("modeStrip"), sectorPreview: $("sectorPreview"),
    journeyBar: $("journeyBar"), journeyShip: $("journeyShip"), journeySectorName: $("journeySectorName"),
    splitBanner: $("splitBanner"), rivalBadge: $("rivalBadge"), missionsList: $("missionsList"),
    cleanViewBtn: $("cleanViewBtn"), fsBtn: $("fsBtn"),
    mute: $("muteBtn"), iconSoundOn: $("iconSoundOn"), iconSoundOff: $("iconSoundOff"), soundStateLabel: $("soundStateLabel"),
    volumeSlider: $("volumeSlider"), volPercent: $("volPercent"), sfxToggleBtn: $("sfxToggleBtn"), synthMusicBtn: $("synthMusicBtn"),
    optsBtn: $("optsBtn"), pause: $("pauseBtn"),
    badgeSurge: $("badgeSurge"), surgeLabel: $("surgeLabel"), barSurge: $("barSurge"),
    badgeShield: $("badgeShield"), shieldLabel: $("shieldLabel"),
    badgeSlowMo: $("badgeSlowMo"), barSlowMo: $("barSlowMo"),
    badgeMagnet: $("badgeMagnet"), barMagnet: $("barMagnet"),
    badgeDash: $("badgeDash"), barDash: $("barDash"),
    badgeDouble: $("badgeDouble"), barDouble: $("barDouble"),
    comboBadge: $("comboBadge"), comboText: $("comboText"),
    slowmoTint: $("slowmoTint"), dashTint: $("dashTint"), surgeTint: $("surgeTint"),
    anomalyTint: $("anomalyTint"), anomalyFlash: $("anomalyFlash"),
    anomalyBanner: $("anomalyBanner"), anomalyLabel: $("anomalyLabel"), anomalyBar: $("anomalyBar"),
    countdown: $("countdownBanner"), callout: $("floatingCallout"),
    touchZones: $("touchZones"), dpadOverlay: $("dpadOverlay"),
    btnDpadLeft: $("btnDpadLeft"), btnDpadRight: $("btnDpadRight"), btnDpadFlip: $("btnDpadFlip"),
    surgeFab: $("surgeFab"), telemetryPill: $("telemetryPill"),
    arcHud: $("arcHud"), arcSpeedPath: $("arcSpeedPath"), arcSurgePath: $("arcSurgePath"), arcMach: $("arcMach"), arcSub: $("arcSub"),
    upgradeBankVal: $("upgradeBankVal"),
    lvlShield: $("lvlShield"), buyShieldBtn: $("buyShieldBtn"),
    lvlSlow: $("lvlSlow"), buySlowBtn: $("buySlowBtn"),
    lvlMag: $("lvlMag"), buyMagBtn: $("buyMagBtn"),
    lvlSurge: $("lvlSurge"), buySurgeBtn: $("buySurgeBtn"),
    chassisPills: $("chassisPills"), trailPills: $("trailPills"),
    achGrid: $("achGrid"), lifeStats: $("lifeStats"), historyList: $("historyList"),
    langPills: $("langPills"), presetCards: $("presetCards"), touchModePills: $("touchModePills"),
    advToggleBtn: $("advToggleBtn"), advPanel: $("advPanel"),
    drsToggleBtn: $("drsToggleBtn"), ghostToggleBtn: $("ghostToggleBtn"),
    motionToggleBtn: $("motionToggleBtn"), telemetryToggleBtn: $("telemetryToggleBtn"),
    swipeSlider: $("swipeSlider"), swipeVal: $("swipeVal"),
    tutorialOverlay: $("tutorialOverlay"), tutorialBadge: $("tutorialBadge"),
    tutorialTitle: $("tutorialTitle"), tutorialSub: $("tutorialSub"),
    tutorialAnim: $("tutorialAnim"), tutorialSkipBtn: $("tutorialSkipBtn"),
    replayTutorialBtn: $("replayTutorialBtn"),
  };

  let calloutTimer = 0;
  const getLangPack = () => I18N[SaveStore.get().lang] || I18N.en;

  function triggerCallout(text, color = "#35f0c8") {
    ui.callout.textContent = text;
    ui.callout.style.color = color;
    ui.callout.classList.remove("show");
    void ui.callout.offsetWidth;
    ui.callout.classList.add("show");
    clearTimeout(calloutTimer);
    calloutTimer = setTimeout(() => ui.callout.classList.remove("show"), 1150);
  }

  function flashAnomaly(reducedMotion) {
    if (reducedMotion) return;
    ui.anomalyFlash.classList.add("flash");
    requestAnimationFrame(() => requestAnimationFrame(() => ui.anomalyFlash.classList.remove("flash")));
  }

  function showModal(tag, title, descContent, btnText, showShare = false) {
    ui.tag.textContent = tag;
    ui.title.textContent = title;
    if (typeof descContent === "string") ui.desc.textContent = descContent;
    else if (descContent instanceof Node) ui.desc.replaceChildren(descContent);
    ui.start.textContent = btnText;
    ui.shareSeedBtn.classList.toggle("hidden", !showShare);
    if (ui.shareCardBtn) ui.shareCardBtn.classList.toggle("hidden", !showShare);
    ui.overlay.classList.remove("hidden");
  }

  function hideModal() { ui.overlay.classList.add("hidden"); }

  function buildGameOverSummary(finalScore, finalOrbs, bestVal, isRecord) {
    const frag = document.createDocumentFragment();
    frag.append(
      document.createTextNode("Score "), el("strong", "", pad(finalScore)),
      document.createTextNode("  •  Orbs "), el("strong", "", `+${finalOrbs}`),
      document.createTextNode("  •  Best "), el("strong", "", pad(bestVal))
    );
    if (isRecord) frag.append(document.createElement("br"), el("strong", "record-badge", "NEW PERSONAL RECORD"));
    return frag;
  }

  function setGameplayHudMode(inRun) {
    document.body.classList.toggle("in-run", inRun);
    ui.journeyBar.classList.toggle("hidden", !inRun);
  }

  function updateJourneyBar(sectorIdx, sectorProg) {
    const sec = SECTORS[sectorIdx % SECTORS.length];
    ui.journeySectorName.textContent = `SECTOR ${sectorIdx + 1} • ${sec.name}`;
    ui.journeySectorName.style.color = sec.accent;
    const totalPct = Math.min(100, ((sectorIdx + sectorProg) / SECTORS.length) * 100);
    ui.journeyShip.style.transform = `translate3d(${totalPct * 3.0}px, -50%, 0) rotate(45deg)`;
    ui.journeyShip.style.left = "0px";
    const trackW = ui.journeyBar.querySelector(".journey-track")?.clientWidth || 240;
    ui.journeyShip.style.transform = `translate3d(${(totalPct / 100) * trackW}px, -50%, 0) rotate(45deg)`;
    const nodes = ui.journeyBar.querySelectorAll(".journey-node");
    nodes.forEach((n, i) => {
      n.classList.toggle("done", i < sectorIdx);
      n.classList.toggle("active", i === sectorIdx);
    });
  }

  function applyLanguage(currentPhase) {
    const t = getLangPack();
    ui.lblScore.textContent = t.score; ui.lblBest.textContent = t.best;
    ui.lblBank.textContent = t.bank; ui.lblSpeed.textContent = t.speed;
    ui.lobbyDesc.textContent = t.desc;
    if (currentPhase === PHASE.MENU && !ui.lobbyLaunchBtn.disabled) ui.lobbyLaunchBtn.textContent = t.play;
    for (const b of ui.langPills.querySelectorAll(".opt-pill")) b.classList.toggle("active", b.dataset.lang === SaveStore.get().lang);
  }

  function syncSoundUI() {
    const on = !sfx.muted && sfx.volume > 0;
    ui.iconSoundOn.classList.toggle("hidden", !on); ui.iconSoundOff.classList.toggle("hidden", on);
    ui.soundStateLabel.textContent = on ? "ON" : "OFF"; ui.mute.setAttribute("aria-pressed", String(!on));
    ui.volumeSlider.value = String(Math.round(sfx.volume * 100)); ui.volPercent.textContent = `${Math.round(sfx.volume * 100)}%`;
    ui.sfxToggleBtn.classList.toggle("active", sfx.sfxEnabled); ui.sfxToggleBtn.textContent = `SFX: ${sfx.sfxEnabled ? "ON" : "OFF"}`;
    ui.synthMusicBtn.classList.toggle("active", sfx.pulseEnabled); ui.synthMusicBtn.textContent = `SYNTH: ${sfx.pulseEnabled ? "ON" : "OFF"}`;
  }

  function refreshProgressionUI() {
    const s = SaveStore.get();
    ui.high.textContent = pad(s.bestScore); ui.orbs.textContent = String(s.orbBank);
    ui.lobbyBest.textContent = pad(s.bestScore); ui.lobbyBank.textContent = String(s.orbBank);
    ui.upgradeBankVal.textContent = String(s.orbBank);
    const cfg = [["shield", ui.lvlShield, ui.buyShieldBtn, 50], ["slow", ui.lvlSlow, ui.buySlowBtn, 40], ["mag", ui.lvlMag, ui.buyMagBtn, 40], ["surge", ui.lvlSurge, ui.buySurgeBtn, 50]];
    for (const [k, lbl, btn, base] of cfg) {
      const lv = s.upgrades[k] || 0, cost = base * (lv + 1);
      lbl.textContent = `Lv.${lv}/5`; btn.textContent = lv >= 5 ? "MAX" : String(cost); btn.disabled = lv >= 5 || s.orbBank < cost;
    }
    const chLabels = ["OCTA", "DELTA", "VORTEX"], trLabels = ["MINT", "SOLAR", "PRISM"];
    for (const b of ui.chassisPills.querySelectorAll(".opt-pill")) {
      const idx = Number(b.dataset.chassis), owned = s.unlockedChassis[idx];
      b.textContent = owned ? chLabels[idx] : `${chLabels[idx]} (${CHASSIS_COSTS[idx]})`;
      b.classList.toggle("active", s.chassis === idx);
    }
    for (const b of ui.trailPills.querySelectorAll(".opt-pill")) {
      const idx = Number(b.dataset.trail), owned = s.unlockedTrails[idx];
      b.textContent = owned ? trLabels[idx] : `${trLabels[idx]} (${TRAIL_COSTS[idx]})`;
      b.classList.toggle("active", s.trail === idx);
    }

    const achNodes = ACHIEVEMENTS.map((a) => el("div", `ach-chip ${(s.achievements & a.mask) ? "unlocked" : ""}`, a.label));
    ui.achGrid.replaceChildren(...achNodes);

    if (ui.missionsList) {
      const mNodes = getDailyMissions().map((m) => {
        const row = el("div", `mission-row ${m.claimed ? "done" : ""}`);
        const left = el("div", "mission-left");
        left.append(el("span", "mission-title", m.label), el("small", "mission-prog", m.claimed ? "CLAIMED" : `${m.progress} / ${m.target}`));
        row.append(left, el("span", "mission-reward", m.claimed ? "✓" : `+${m.reward}`));
        return row;
      });
      ui.missionsList.replaceChildren(...mNodes);
    }

    const statsData = [
      ["RUNS", s.lifetime.runs], ["ORBS", s.lifetime.orbs],
      ["RINGS", s.lifetime.rings || 0], ["NEAR MISS", s.lifetime.nearMisses],
    ];
    ui.lifeStats.replaceChildren(...statsData.map(([lbl, val]) => {
      const box = el("div", "life-box");
      box.append(el("span", "", lbl), el("strong", "", val));
      return box;
    }));

    if (s.history.length) {
      ui.historyList.replaceChildren(...s.history.map((r) => {
        const row = el("div", "hist-row");
        row.append(el("span", "", `${r.mode} • ${r.ts}`), el("strong", "", `${pad(r.score)} (+${r.orbs})`));
        return row;
      }));
    } else {
      ui.historyList.replaceChildren(el("div", "hist-empty", "No runs recorded yet."));
    }
  }

  function syncTouchUI(touchMode) {
    ui.touchZones.classList.toggle("hidden", !(Platform.isMobile && touchMode === 1));
    ui.dpadOverlay.classList.toggle("hidden", touchMode !== 2);
    for (const btn of ui.touchModePills.querySelectorAll(".touch-card")) {
      btn.classList.toggle("active", Number(btn.dataset.mode) === touchMode);
    }
  }

  function syncPresetCards(tier) {
    // Map tier 0 -> preset 0 (Battery), tier 1/2 -> preset 2 (Balanced), tier 3 -> preset 3 (120Hz Pro)
    const activePreset = tier <= 0 ? 0 : tier >= 3 ? 3 : 2;
    for (const btn of ui.presetCards.querySelectorAll(".preset-card")) {
      btn.classList.toggle("active", Number(btn.dataset.tier) === activePreset);
    }
  }

  function syncDrsAndTelemetryUI() {
    const s = SaveStore.get();
    ui.drsToggleBtn.classList.toggle("active", s.autoDrs);
    ui.drsToggleBtn.textContent = s.autoDrs ? "DYNAMIC RES: ON" : "DYNAMIC RES: OFF";
    engine.setAutoQuality(s.autoDrs);
    ui.telemetryToggleBtn.classList.toggle("active", s.showTelemetry);
    ui.telemetryToggleBtn.textContent = s.showTelemetry ? "HUD TELEMETRY: ON" : "HUD TELEMETRY: OFF";
    ui.telemetryPill.classList.toggle("hidden", !s.showTelemetry);
  }

  function syncGhostUI() {
    const s = SaveStore.get();
    ui.ghostToggleBtn.classList.toggle("active", s.ghostEnabled);
    ui.ghostToggleBtn.textContent = s.ghostEnabled ? "BEST RUN GHOST: ON" : "BEST RUN GHOST: OFF";
    if (s.ghostEnabled && s.bestGhost.length >= 2) engine.loadGhost(s.bestGhost);
    else engine.clearGhost();
  }

  function updateTelemetry(avgMs, thermalLoad) {
    if (!SaveStore.get().showTelemetry) return;
    const fps = Math.round(1000 / Math.max(4, avgMs));
    const eng = engine.isWasm() ? "WASM SIMD" : "JS v8";
    const p = pipeline(); const dpr = p ? p.getAppliedPr().toFixed(2) : "1.00";
    const drs = p ? Math.round(p.getAppliedDrs() * 100) : 100;
    const th = thermalLoad > 0.35 ? " • THRM" : "";
    ui.telemetryPill.textContent = `${fps} FPS • ${eng} • DPR ${dpr} • DRS ${drs}%${th}`;
  }

  function showTutorialStep(step, touchMode) {
    if (step < 0) { ui.tutorialOverlay.classList.add("hidden"); return; }
    ui.tutorialOverlay.classList.remove("hidden");
    ui.tutorialAnim.className = "tut-anim";
    if (step === 0) {
      ui.tutorialBadge.textContent = "STEP 1 / 3 • STEERING";
      if (Platform.isMobile) {
        ui.tutorialTitle.textContent = touchMode === 2 ? "TAP ← OR → BUTTONS" : touchMode === 1 ? "TAP LEFT SIDE TO STEER" : "SWIPE LEFT OR RIGHT";
        ui.tutorialSub.textContent = "Dodge incoming cyber-blocks";
      } else {
        ui.tutorialTitle.textContent = "PRESS ← / →  OR  A / D";
        ui.tutorialSub.textContent = "Switch lanes to dodge hazards";
      }
      ui.tutorialAnim.classList.add("anim-swipe");
    } else if (step === 1) {
      ui.tutorialBadge.textContent = "STEP 2 / 3 • GRAVITY SHIFT";
      if (Platform.isMobile) {
        ui.tutorialTitle.textContent = touchMode === 2 ? "TAP FLIP BUTTON" : touchMode === 1 ? "TAP RIGHT SIDE TO FLIP" : "TAP SCREEN TO FLIP";
        ui.tutorialSub.textContent = "Invert gravity between floor & ceiling";
      } else {
        ui.tutorialTitle.textContent = "PRESS SPACE TO FLIP";
        ui.tutorialSub.textContent = "Snap between floor & ceiling instantly";
      }
      ui.tutorialAnim.classList.add("anim-tap");
    } else {
      ui.tutorialBadge.textContent = "STEP 3 / 3 • OVERDRIVE";
      ui.tutorialTitle.textContent = "COLLECT GOLDEN ORBS";
      ui.tutorialSub.textContent = "Fill your Surge meter to smash through hazards!";
      ui.tutorialAnim.classList.add("anim-orb");
    }
  }

  return {
    ui, getLangPack, showTutorialStep, triggerCallout, flashAnomaly, showModal, hideModal, buildGameOverSummary,
    setGameplayHudMode, updateJourneyBar, applyLanguage, syncSoundUI, refreshProgressionUI,
    syncTouchUI, syncPresetCards, syncDrsAndTelemetryUI, syncGhostUI, updateTelemetry,
  };
}
