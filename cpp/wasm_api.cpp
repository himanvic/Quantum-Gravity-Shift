#include "game_core.hpp"
#include <algorithm>
#ifdef __EMSCRIPTEN__
#include <emscripten.h>
#else
#define EMSCRIPTEN_KEEPALIVE
#endif

static qgs::Game game;
static float g_ghost_xfer[640 * 4];
static std::uint32_t g_replay_ticks[qgs::kMaxReplayEvents];
static std::uint8_t g_replay_masks[qgs::kMaxReplayEvents];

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
EMSCRIPTEN_KEEPALIVE float* qgs_ghost_xfer_ptr() { return g_ghost_xfer; }
EMSCRIPTEN_KEEPALIVE int qgs_ghost_xfer_cap() { return 640; }
EMSCRIPTEN_KEEPALIVE void qgs_commit_ghost(int count) { game.loadGhostFromPacked(g_ghost_xfer, std::clamp(count, 0, 640)); }

EMSCRIPTEN_KEEPALIVE void qgs_clear_replay() { game.clearReplayLog(); }
EMSCRIPTEN_KEEPALIVE std::uint32_t* qgs_replay_ticks_ptr() { return g_replay_ticks; }
EMSCRIPTEN_KEEPALIVE std::uint8_t* qgs_replay_masks_ptr() { return g_replay_masks; }
EMSCRIPTEN_KEEPALIVE int qgs_replay_cap() { return qgs::kMaxReplayEvents; }
EMSCRIPTEN_KEEPALIVE void qgs_commit_replay(int count, int enable_playback) {
    game.loadReplayFromPacked(g_replay_ticks, g_replay_masks, std::clamp(count, 0, qgs::kMaxReplayEvents));
    game.setReplayPlayback(enable_playback != 0);
}
EMSCRIPTEN_KEEPALIVE int qgs_export_replay() { return game.packRecordedReplay(g_replay_ticks, g_replay_masks, qgs::kMaxReplayEvents); }

EMSCRIPTEN_KEEPALIVE void qgs_emit_particle(float x, float y, float z, float vx, float vy, float vz, unsigned hex) { game.emitParticle(x, y, z, vx, vy, vz, hex); }
EMSCRIPTEN_KEEPALIVE void qgs_burst_particles(float x, float y, float z, int count, unsigned hex, float speed) { game.burstParticles(x, y, z, count, hex, speed); }
EMSCRIPTEN_KEEPALIVE void qgs_spawn_shatter(float x, float y, float z, int count, unsigned hex, float speed) { game.spawnShatter(x, y, z, count, hex, speed); }
EMSCRIPTEN_KEEPALIVE void qgs_step_vfx(float dt, float flow, int bh_pull, float warp_int, int p_cap, int s_cap) {
    game.stepVfxSimd(dt, flow, bh_pull != 0, warp_int, p_cap, s_cap);
}
EMSCRIPTEN_KEEPALIVE const float* qgs_particle_pos_ptr() { return game.particlePosData(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_particle_col_ptr() { return game.particleColData(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_streak_pos_ptr() { return game.streakPosData(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_debris_mat_ptr() { return game.debrisMatrixData(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_debris_col_ptr() { return game.debrisColorData(); }
EMSCRIPTEN_KEEPALIVE int qgs_debris_col_dirty() { return game.consumeDebrisColorDirty() ? 1 : 0; }

EMSCRIPTEN_KEEPALIVE void qgs_pack_instances(float bend_x, float bend_y) { game.packInstancedMatrices(bend_x, bend_y); }
EMSCRIPTEN_KEEPALIVE int qgs_inst_block_count() { return game.instBlockCount(); }
EMSCRIPTEN_KEEPALIVE int qgs_inst_laser_count() { return game.instLaserCount(); }
EMSCRIPTEN_KEEPALIVE int qgs_inst_orb_count() { return game.instOrbCount(); }
EMSCRIPTEN_KEEPALIVE int qgs_inst_ring_count() { return game.instRingCount(); }
EMSCRIPTEN_KEEPALIVE int qgs_inst_enemy_count() { return game.instEnemyCount(); }
EMSCRIPTEN_KEEPALIVE int qgs_inst_bolt_count() { return game.instBoltCount(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_inst_block_mat_ptr() { return game.instBlockMatrices(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_inst_block_col_ptr() { return game.instBlockColors(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_inst_laser_mat_ptr() { return game.instLaserMatrices(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_inst_laser_col_ptr() { return game.instLaserColors(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_inst_orb_mat_ptr() { return game.instOrbMatrices(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_inst_orb_col_ptr() { return game.instOrbColors(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_inst_ring_mat_ptr() { return game.instRingMatrices(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_inst_enemy_mat_ptr() { return game.instEnemyMatrices(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_inst_enemy_col_ptr() { return game.instEnemyColors(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_inst_bolt_mat_ptr() { return game.instBoltMatrices(); }
EMSCRIPTEN_KEEPALIVE const float* qgs_inst_bolt_col_ptr() { return game.instBoltColors(); }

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
