#include "game_core.hpp"
#ifdef __EMSCRIPTEN__
#include <emscripten.h>
#else
#define EMSCRIPTEN_KEEPALIVE
#endif

static qgs::Game game;

extern "C" {
EMSCRIPTEN_KEEPALIVE void qgs_reset(unsigned seed) { game.reset(seed); }
EMSCRIPTEN_KEEPALIVE void qgs_start_run(unsigned seed, int with_countdown) { game.startRun(seed, with_countdown != 0); }
EMSCRIPTEN_KEEPALIVE void qgs_pause() { game.pause(); }
EMSCRIPTEN_KEEPALIVE void qgs_resume() { game.resume(); }
EMSCRIPTEN_KEEPALIVE void qgs_enter_menu() { game.enterMenu(); }
EMSCRIPTEN_KEEPALIVE unsigned qgs_step(float dt) { return game.step(dt); }

EMSCRIPTEN_KEEPALIVE void qgs_queue_flip() { game.queueFlip(); }
EMSCRIPTEN_KEEPALIVE void qgs_queue_move(int dir) { game.queueMove(dir); }
EMSCRIPTEN_KEEPALIVE void qgs_queue_set_surface(int s) { game.queueSetSurface(s); }
EMSCRIPTEN_KEEPALIVE void qgs_queue_surge() { game.queueSurge(); }

EMSCRIPTEN_KEEPALIVE int qgs_flip() { return game.flip() ? 1 : 0; }
EMSCRIPTEN_KEEPALIVE int qgs_set_surface(int s) { return game.setSurface(s) ? 1 : 0; }
EMSCRIPTEN_KEEPALIVE int qgs_move(int dir) { return game.move(dir) ? 1 : 0; }
EMSCRIPTEN_KEEPALIVE int qgs_activate_surge() { return game.activateSurge() ? 1 : 0; }

EMSCRIPTEN_KEEPALIVE void qgs_set_best_score(int best) { game.setBestScore(best); }
EMSCRIPTEN_KEEPALIVE void qgs_set_upgrades(int sh, int sl, int mg, int su) { game.setUpgrades(sh, sl, mg, su); }
EMSCRIPTEN_KEEPALIVE void qgs_set_game_mode(int mode) { game.setGameMode(mode); }
EMSCRIPTEN_KEEPALIVE void qgs_set_quality_tier(int tier) { game.setQualityTier(tier); }
EMSCRIPTEN_KEEPALIVE void qgs_set_auto_quality(int enabled) { game.setAutoQuality(enabled != 0); }
EMSCRIPTEN_KEEPALIVE void qgs_set_control_mode(int mode) { game.setControlMode(mode); }
EMSCRIPTEN_KEEPALIVE void qgs_set_swipe_threshold(float px) { game.setSwipeThreshold(px); }
EMSCRIPTEN_KEEPALIVE void qgs_set_reduced_motion(int enabled) { game.setReducedMotion(enabled != 0); }
EMSCRIPTEN_KEEPALIVE void qgs_set_portrait(int portrait) { game.setPortrait(portrait != 0); }
EMSCRIPTEN_KEEPALIVE void qgs_set_viewport_aspect(float aspect) { game.setViewportAspect(aspect); }
EMSCRIPTEN_KEEPALIVE void qgs_record_frame_ms(float ms) { game.recordFrameTelemetry(ms); }
EMSCRIPTEN_KEEPALIVE void qgs_clear_ghost() { game.clearGhost(); }
EMSCRIPTEN_KEEPALIVE void qgs_load_ghost(const float* data, int count) { game.loadGhostFromPacked(data, count); }
static float g_ghost_xfer[640 * 4];
EMSCRIPTEN_KEEPALIVE float* qgs_ghost_xfer_ptr() { return g_ghost_xfer; }
EMSCRIPTEN_KEEPALIVE int qgs_ghost_xfer_cap() { return 640; }
EMSCRIPTEN_KEEPALIVE void qgs_commit_ghost(int count) {
    if (count < 0) count = 0;
    if (count > 640) count = 640;
    game.loadGhostFromPacked(g_ghost_xfer, count);
}

EMSCRIPTEN_KEEPALIVE int qgs_phase() { return static_cast<int>(game.phase()); }
EMSCRIPTEN_KEEPALIVE int qgs_alive() { return game.alive() ? 1 : 0; }
EMSCRIPTEN_KEEPALIVE float qgs_px() { return game.px(); }
EMSCRIPTEN_KEEPALIVE float qgs_py() { return game.py(); }
EMSCRIPTEN_KEEPALIVE float qgs_speed() { return game.speed(); }
EMSCRIPTEN_KEEPALIVE int qgs_surface() { return game.surface(); }
EMSCRIPTEN_KEEPALIVE int qgs_orbs() { return game.orbs(); }
EMSCRIPTEN_KEEPALIVE int qgs_combo() { return game.combo(); }
EMSCRIPTEN_KEEPALIVE int qgs_near_misses() { return game.nearMisses(); }
EMSCRIPTEN_KEEPALIVE int qgs_shield_saves() { return game.shieldSaves(); }
EMSCRIPTEN_KEEPALIVE int qgs_flips_count() { return game.flipsCount(); }
EMSCRIPTEN_KEEPALIVE int qgs_rings_passed() { return game.ringsPassed(); }
EMSCRIPTEN_KEEPALIVE unsigned qgs_ach_mask() { return game.achievementMask(); }
EMSCRIPTEN_KEEPALIVE int qgs_score() { return game.score(); }

EMSCRIPTEN_KEEPALIVE int qgs_pack_items() { return game.packItems(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_items_ptr() { return game.itemData(); }
EMSCRIPTEN_KEEPALIVE int qgs_pack_hud() { return game.packHudState(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_hud_ptr() { return game.hudData(); }
EMSCRIPTEN_KEEPALIVE int qgs_pack_fx() { return game.packFxEvents(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_fx_ptr() { return game.fxData(); }
}
