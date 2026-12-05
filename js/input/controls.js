import { PHASE, Platform } from "../core/constants.js";

export function rumbleGamepad(strong = 0.4, weak = 0.4, duration = 90) {
  try {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (gp && gp.connected && gp.vibrationActuator && gp.vibrationActuator.playEffect) {
        gp.vibrationActuator.playEffect("dual-rumble", { startDelay: 0, duration, weakMagnitude: weak, strongMagnitude: strong });
        break;
      }
    }
  } catch (_) {}
}

export function bindControls({ ui, sfx, getPhase, getTouchMode, getSwipeThreshold, actions }) {
  let sx = 0, sid = null, wheelCooldown = 0;
  let mouseParX = 0, mouseParY = 0;
  const gpPrev = { left: false, right: false, up: false, down: false, flip: false, surge: false, pause: false };

  const onUi = (e) => e.target.closest(".hud-actions, .modal-card, .dpad-overlay, .surge-fab, button, input");

  window.addEventListener("pointermove", (e) => {
    mouseParX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    mouseParY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  }, { passive: true });

  window.addEventListener("pointerdown", (e) => {
    try { window.focus(); } catch (_) {}
    sfx.init();
    if (!onUi(e)) { sx = e.clientX; sid = e.pointerId; }
  });

  window.addEventListener("pointerup", (e) => {
    if (sid !== e.pointerId) return;
    const dx = e.clientX - sx;
    sid = null;
    const p = getPhase();
    if (p !== PHASE.PLAYING && p !== PHASE.COUNTDOWN) return;
    const touchMode = getTouchMode();
    const swipeThreshold = getSwipeThreshold();
    if (touchMode === 2) return;
    if (Platform.isMobile && touchMode === 1) {
      if (Math.abs(dx) > swipeThreshold) actions.move(dx > 0 ? 1 : -1);
      else if (e.clientX < window.innerWidth * 0.5) actions.move(e.clientX < window.innerWidth * 0.25 ? -1 : 1);
      else actions.flip();
      return;
    }
    if (Math.abs(dx) > swipeThreshold) actions.move(dx > 0 ? 1 : -1);
    else actions.flip();
  });

  ui.btnDpadLeft.addEventListener("pointerdown", (e) => { e.preventDefault(); actions.move(-1); });
  ui.btnDpadRight.addEventListener("pointerdown", (e) => { e.preventDefault(); actions.move(1); });
  ui.btnDpadFlip.addEventListener("pointerdown", (e) => { e.preventDefault(); actions.flip(); });
  ui.surgeFab.addEventListener("pointerdown", (e) => { e.preventDefault(); actions.triggerSurge(); });

  window.addEventListener("wheel", (e) => {
    if (wheelCooldown <= 0 && Math.abs(e.deltaX) > 28 && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      actions.move(e.deltaX > 0 ? 1 : -1);
      wheelCooldown = 0.16;
    }
  }, { passive: true });

  window.addEventListener("keydown", (e) => {
    if (e.repeat) return;
    const k = e.code;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(k)) e.preventDefault();
    if (k === "KeyP" || k === "Escape") {
      if (!ui.optsOverlay.classList.contains("hidden")) { ui.closeOptsBtn.click(); return; }
      return actions.togglePause();
    }
    if (k === "KeyM") return ui.mute.click();
    if (k === "KeyF") return ui.fsBtn.click();
    if (k === "KeyV") return ui.cleanViewBtn.click();
    if (k === "KeyR" && ui.optsOverlay.classList.contains("hidden")) { actions.startGame(false); return; }
    const p = getPhase();
    if (p !== PHASE.PLAYING && p !== PHASE.COUNTDOWN) {
      if (k === "Space" || k === "Enter") { if (p === PHASE.PAUSED) actions.togglePause(); else actions.startGame(false); }
      return;
    }
    if (k === "Space") actions.flip();
    else if (k === "ArrowUp" || k === "KeyW") actions.setSurface(1);
    else if (k === "ArrowDown" || k === "KeyS") actions.setSurface(0);
    else if (k === "ArrowLeft" || k === "KeyA") actions.move(-1);
    else if (k === "ArrowRight" || k === "KeyD") actions.move(1);
    else if (k === "KeyE" || k === "ShiftLeft" || k === "ShiftRight") actions.triggerSurge();
  });

  document.addEventListener("visibilitychange", () => { if (document.hidden && getPhase() === PHASE.PLAYING) actions.togglePause(); });
  window.addEventListener("blur", () => { if (getPhase() === PHASE.PLAYING) actions.togglePause(); });

  function pollGamepad() {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    let gp = null;
    for (let i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected) { gp = pads[i]; break; }
    if (!gp) return;
    const axX = gp.axes[0] || 0, axY = gp.axes[1] || 0, b = gp.buttons;
    const pressed = (idx) => Boolean(b[idx] && b[idx].pressed);
    const cur = {
      left: axX < -0.45 || pressed(14), right: axX > 0.45 || pressed(15),
      up: axY < -0.55 || pressed(12), down: axY > 0.55 || pressed(13),
      flip: pressed(0) || pressed(1) || pressed(4) || pressed(5),
      surge: pressed(2) || pressed(3) || pressed(7),
      pause: pressed(9),
    };
    const p = getPhase();
    if (cur.pause && !gpPrev.pause) actions.togglePause();
    if (p === PHASE.PLAYING || p === PHASE.COUNTDOWN) {
      if (cur.left && !gpPrev.left) actions.move(-1);
      if (cur.right && !gpPrev.right) actions.move(1);
      if (cur.up && !gpPrev.up) actions.setSurface(1);
      if (cur.down && !gpPrev.down) actions.setSurface(0);
      if (cur.flip && !gpPrev.flip) actions.flip();
      if (cur.surge && !gpPrev.surge) actions.triggerSurge();
    } else if (cur.flip && !gpPrev.flip) {
      if (p === PHASE.PAUSED) actions.togglePause(); else actions.startGame(false);
    }
    Object.assign(gpPrev, cur);
  }

  return {
    pollGamepad,
    tickCooldown: (dt) => { if (wheelCooldown > 0) wheelCooldown = Math.max(0, wheelCooldown - dt); },
    getParallax: () => ({ x: mouseParX, y: mouseParY }),
  };
}
