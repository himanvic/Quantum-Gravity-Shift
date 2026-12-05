#include "game_core.hpp"
#include <algorithm>
#include <cmath>
#include <cstring>

#ifdef __wasm_simd128__
#include <wasm_simd128.h>
#endif

namespace qgs {

namespace {
constexpr std::uint32_t kColHazardFill      = 0x6b0f3b;
constexpr std::uint32_t kColSweeperFill     = 0xbe185d;
constexpr std::uint32_t kColPhaseActiveFill = 0x581c87;
constexpr std::uint32_t kColPhaseIdleFill   = 0x1e293b;
constexpr std::uint32_t kColLaserFill       = 0xe11d48;
constexpr std::uint32_t kColOrb             = 0xffb938;
constexpr std::uint32_t kColShield          = 0x35f0c8;
constexpr std::uint32_t kColSlowMo          = 0x38bdf8;
constexpr std::uint32_t kColMagnet          = 0xd946ef;
constexpr std::uint32_t kColDash            = 0xfb923c;
constexpr std::uint32_t kColDouble          = 0xa3e635;
constexpr std::uint32_t kColSurgeCell       = 0xc084fc;
}  // namespace

Game::Game(std::uint32_t seed) : vfxRng_(0x9e3779b9u ^ seed) {
    items_.reserve(180);
    packedItems_.reserve(180 * kItemStride);
    recordedReplay_.reserve(kMaxReplayEvents);
    initStreaksAndDebris();
    reset(seed);
}

void Game::initStreaksAndDebris() {
    std::uniform_real_distribution<float> ux(-7.0f, 7.0f);
    std::uniform_real_distribution<float> uy(0.0f, kHeight);
    std::uniform_real_distribution<float> uz(-110.0f, 0.0f);
    for (int i = 0; i < kMaxStreaks; ++i) {
        streaks_.x[i] = ux(vfxRng_);
        streaks_.y[i] = uy(vfxRng_);
        streaks_.z[i] = uz(vfxRng_);
        streaks_.posOut[i * 3]     = streaks_.x[i];
        streaks_.posOut[i * 3 + 1] = streaks_.y[i];
        streaks_.posOut[i * 3 + 2] = streaks_.z[i];
    }
    for (int i = 0; i < kMaxParticles; ++i) {
        particles_.x[i] = 0.0f; particles_.y[i] = -999.0f; particles_.z[i] = 0.0f;
        particles_.life[i] = 0.0f;
        particles_.posOut[i * 3] = 0.0f; particles_.posOut[i * 3 + 1] = -999.0f; particles_.posOut[i * 3 + 2] = 0.0f;
    }
    for (int i = 0; i < kMaxDebris; ++i) {
        debris_.life[i] = 0.0f;
        writeMatrix4(&debris_.matrices[i * 16], 0.0f, -999.0f, 0.0f, 0.0f, 0.0f, 0.0f, 0.001f, 0.001f, 0.001f);
        debris_.colors[i * 3] = 1.0f; debris_.colors[i * 3 + 1] = 1.0f; debris_.colors[i * 3 + 2] = 1.0f;
    }
    debris_.colorDirty = true;
}

void Game::writeMatrix4(float* dst, float tx, float ty, float tz, float rx, float ry, float rz, float sx, float sy, float sz) {
    const float cx = std::cos(rx), sxr = std::sin(rx);
    const float cy = std::cos(ry), syr = std::sin(ry);
    const float cz = std::cos(rz), szr = std::sin(rz);
    const float ae = cx * cz, af = cx * szr, be = sxr * cz, bf = sxr * szr;

    dst[0] = (cy * cz) * sx; dst[1] = (af + be * syr) * sx; dst[2] = (bf - ae * syr) * sx; dst[3] = 0.0f;
    dst[4] = (-cy * szr) * sy; dst[5] = (ae - bf * syr) * sy; dst[6] = (be + af * syr) * sy; dst[7] = 0.0f;
    dst[8] = syr * sz; dst[9] = (-sxr * cy) * sz; dst[10] = (cx * cy) * sz; dst[11] = 0.0f;
    dst[12] = tx; dst[13] = ty; dst[14] = tz; dst[15] = 1.0f;
}

void Game::writeHexRgb(float* dst, std::uint32_t hex, float mult) {
    constexpr float inv255 = 1.0f / 255.0f;
    dst[0] = static_cast<float>((hex >> 16) & 0xFFu) * inv255 * mult;
    dst[1] = static_cast<float>((hex >> 8)  & 0xFFu) * inv255 * mult;
    dst[2] = static_cast<float>( hex        & 0xFFu) * inv255 * mult;
}

int Game::maxShieldCharges() const {
    if (shieldLvl_ >= 4) return 3;
    if (shieldLvl_ >= 2) return 2;
    return 1;
}

float Game::computeBaseFov() const {
    const float clamped = std::clamp(viewportAspect_, 0.42f, 3.55f);
    if (clamped < 1.0f) return 89.5f - (clamped - 0.42f) * 23.0f;
    if (clamped > 2.2f) return std::max(63.0f, 67.5f - (clamped - 2.2f) * 3.4f);
    return 75.5f - (clamped - 1.0f) * 6.6f;
}

void Game::reset(std::uint32_t seed) {
    rng_.seed(seed);
    items_.clear(); packedItems_.clear(); recordedReplay_.clear();
    playbackCursor_ = 0; tickCount_ = 0; fxCount_ = 0;
    t_ = dist_ = spawnTimer_ = px_ = 0.0f; py_ = 0.4f;
    const float baseSpd = (mode_ == GameMode::Hyper) ? 18.8f : (mode_ == GameMode::Zen ? 12.8f : 14.5f);
    speed_ = effSpeed_ = baseSpd;
    slowTimer_ = magnetTimer_ = dashTimer_ = doubleTimer_ = comboTimer_ = 0.0f;
    surgeMeter_ = surgeTimer_ = invulnTimer_ = zenShieldRegen_ = 0.0f;
    countdownTimer_ = hitstopTimer_ = 0.0f;
    shake_ = flipSquash_ = tunnelScroll_ = 0.0f;
    camRoll_ = camRollVel_ = camBank_ = 0.0f;
    camFov_ = computeBaseFov();
    biomeBlend_ = 0.0f; biomeIndex_ = 0; lastMilestone_ = 0;
    sectorIndex_ = 0; sectorsCleared_ = 0; sectorDist_ = 0.0f; sectorProgress_ = 0.0f;
    splitGateActive_ = false; splitGateSpawnedForSector_ = false; splitGateZ_ = -120.0f;

    anomalyType_ = AnomalyType::None; anomalyPhase_ = AnomalyPhase::None;
    gauntletType_ = GauntletType::None; singularityBossActive_ = false;
    anomalyTimer_ = 0.0f; anomalyDuration_ = 9.5f; nextAnomalyScore_ = 500;
    anomalyIndex_ = 0; blackHoleCount_ = 0;
    tunnelRoundness_ = 0.0f; tunnelBendX_ = tunnelBendY_ = tunnelTwist_ = 0.0f;
    portalGateZ_ = -120.0f; portalGateOpen_ = 0.0f; warpIntensity_ = 0.0f;
    patternRemaining_ = patternType_ = patternStep_ = 0;

    bufferedAction_ = ActNone; bufferTimer_ = 0.0f;
    orbs_ = bonusScore_ = combo_ = maxCombo_ = nearMisses_ = shieldSaves_ = flipsCount_ = 0;
    ringsPassed_ = surgeCount_ = wormholesCleared_ = blackHolesCleared_ = bossesCleared_ = bossCoresHit_ = 0;
    enemiesDestroyed_ = empDeflects_ = 0;
    lockTargetId_ = 0; lockProgress_ = 0.0f; lockTargetX_ = lockTargetY_ = 0.0f; lockTargetZ_ = -120.0f;
    fireCooldown_ = overchargeTimer_ = bossFireTimer_ = 0.0f; pendingEmpPulse_ = false;
    newlyUnlocked_ = 0; nextId_ = 1; lane_ = safeLane_ = 1; surface_ = safeSurface_ = 0;
    alive_ = true; isNewBest_ = false; surgeWasReady_ = false;
    shieldCharges_ = (mode_ == GameMode::Zen || shieldLvl_ >= 1) ? 1 : 0;
    ghostCursor_ = 0; ghostX_ = 0.0f; ghostY_ = 0.4f; ghostRoll_ = 0.0f;
    ghostActive_ = !ghostSamples_.empty();
    spawnRow(-48.0f);
    packHudState();
}

void Game::startRun(std::uint32_t seed, bool withCountdown) {
    const int savedBest = bestScore_, sLvl = shieldLvl_, slLvl = slowLvl_, mLvl = magLvl_, suLvl = surgeLvl_;
    const GameMode savedMode = mode_;
    reset(seed);
    bestScore_ = savedBest; shieldLvl_ = sLvl; slowLvl_ = slLvl; magLvl_ = mLvl; surgeLvl_ = suLvl; mode_ = savedMode;
    shieldCharges_ = (mode_ == GameMode::Zen || shieldLvl_ >= 1) ? 1 : 0;
    if (withCountdown) { phase_ = Phase::Countdown; countdownTimer_ = 1.35f; }
    else phase_ = Phase::Playing;
    packHudState();
}

void Game::pause() { if (phase_ == Phase::Playing || phase_ == Phase::Countdown) { phase_ = Phase::Paused; packHudState(); } }
void Game::resume() { if (phase_ == Phase::Paused) { phase_ = Phase::Playing; packHudState(); } }
void Game::enterMenu() {
    phase_ = Phase::Menu; anomalyType_ = AnomalyType::None; anomalyPhase_ = AnomalyPhase::None;
    gauntletType_ = GauntletType::None; singularityBossActive_ = false;
    tunnelRoundness_ = 0.0f; tunnelBendX_ = tunnelBendY_ = tunnelTwist_ = 0.0f;
    portalGateOpen_ = 0.0f; warpIntensity_ = 0.0f;
    packHudState();
}

int Game::score() const {
    float mult = (doubleTimer_ > 0.0f) ? 2.0f : 1.0f;
    if (surgeTimer_ > 0.0f) mult *= 1.5f;
    if (mode_ == GameMode::Hyper) mult *= 1.5f;
    if (anomalyPhase_ == AnomalyPhase::Active && anomalyType_ == AnomalyType::Wormhole) mult *= 2.0f;
    if (singularityBossActive_) mult *= 1.75f;
    return static_cast<int>((dist_ * 0.5f) * mult) + bonusScore_;
}

void Game::setBestScore(int best) { bestScore_ = std::max(0, best); }
void Game::setUpgrades(int shieldLvl, int slowLvl, int magLvl, int surgeLvl) {
    shieldLvl_ = std::clamp(shieldLvl, 0, 5); slowLvl_ = std::clamp(slowLvl, 0, 5);
    magLvl_ = std::clamp(magLvl, 0, 5); surgeLvl_ = std::clamp(surgeLvl, 0, 5);
}
void Game::setGameMode(int mode) { mode_ = static_cast<GameMode>(std::clamp(mode, 0, 3)); }
void Game::setQualityTier(int tier) { recommendedTier_ = std::clamp(tier, 0, 3); }
void Game::setAutoQuality(bool enabled) {
    autoQuality_ = enabled;
    if (!enabled) { dynamicResScale_ = 1.0f; bloomScale_ = 0.5f; thermalLoad_ = 0.0f; }
}
void Game::setControlMode(int mode) { controlMode_ = std::clamp(mode, 0, 2); }
void Game::setSwipeThreshold(float px) { swipeThreshold_ = std::clamp(px, 16.0f, 96.0f); }
void Game::setReducedMotion(bool enabled) {
    reducedMotion_ = enabled;
    if (reducedMotion_) {
        shake_ = 0.0f; camBank_ = 0.0f; camRollVel_ = 0.0f;
        camRoll_ = surface_ ? 3.14159265f : 0.0f;
        tunnelBendX_ = tunnelBendY_ = 0.0f;
    }
}
void Game::setPortrait(bool portrait) { portrait_ = portrait; }
void Game::setViewportAspect(float aspect) {
    if (std::isfinite(aspect) && aspect > 0.2f && aspect < 5.0f) { viewportAspect_ = aspect; portrait_ = aspect < 1.0f; }
}

void Game::triggerAnomalyForTest(int type) {
    anomalyType_ = (type == 2) ? AnomalyType::BlackHole : AnomalyType::Wormhole;
    anomalyPhase_ = AnomalyPhase::Telegraph; anomalyTimer_ = 0.85f;
    if (anomalyType_ == AnomalyType::BlackHole) {
        ++blackHoleCount_; singularityBossActive_ = (blackHoleCount_ % 3 == 0);
        anomalyDuration_ = singularityBossActive_ ? 12.0f : 10.0f;
    } else { singularityBossActive_ = false; anomalyDuration_ = 9.2f; }
    portalGateZ_ = -86.0f; portalGateOpen_ = 0.05f;
}

void Game::recordFrameTelemetry(float frameMs) {
    if (!std::isfinite(frameMs) || frameMs <= 0.0f || frameMs > 250.0f) return;
    avgFrameMs_ += (frameMs - avgFrameMs_) * 0.08f;

    thermalAccumMs_ += frameMs; ++thermalSamples_; thermalBucketTime_ += frameMs * 0.001f;
    if (thermalBucketTime_ >= 1.0f && thermalSamples_ > 0) {
        thermalBuckets_[thermalIdx_] = thermalAccumMs_ / static_cast<float>(thermalSamples_);
        thermalIdx_ = (thermalIdx_ + 1) % 30;
        thermalAccumMs_ = 0.0f; thermalSamples_ = 0; thermalBucketTime_ = 0.0f;

        float earlySum = 0.0f, recentSum = 0.0f; int earlyN = 0, recentN = 0;
        for (int i = 0; i < 10; ++i) {
            const float e = thermalBuckets_[(thermalIdx_ + i) % 30];
            const float r = thermalBuckets_[(thermalIdx_ + 20 + i) % 30];
            if (e > 0.1f) { earlySum += e; ++earlyN; }
            if (r > 0.1f) { recentSum += r; ++recentN; }
        }
        if (earlyN >= 5 && recentN >= 5) {
            const float drift = (recentSum / recentN) - (earlySum / earlyN);
            thermalLoad_ = std::clamp(drift / 6.0f, 0.0f, 1.0f);
            if (autoQuality_ && drift > 2.2f && (recentSum / recentN) > 15.5f) {
                bloomScale_ = std::max(0.25f, bloomScale_ - 0.08f);
                dynamicResScale_ = std::max(0.70f, dynamicResScale_ - 0.05f);
            }
        }
    }

    if (!autoQuality_) return;
    if (avgFrameMs_ > 19.5f) {
        ++perfBadFrames_; perfGoodFrames_ = 0;
        if (perfBadFrames_ >= 24) {
            perfBadFrames_ = 0;
            if (bloomScale_ > 0.30f) bloomScale_ = std::max(0.25f, bloomScale_ - 0.125f);
            if (dynamicResScale_ > 0.72f) dynamicResScale_ = std::max(0.70f, dynamicResScale_ - 0.08f);
            else if (recommendedTier_ > 0) { --recommendedTier_; dynamicResScale_ = 0.90f; }
            avgFrameMs_ = 16.6f;
        }
    } else if (avgFrameMs_ < 12.2f && thermalLoad_ < 0.25f) {
        ++perfGoodFrames_; perfBadFrames_ = 0;
        if (perfGoodFrames_ >= 90) {
            perfGoodFrames_ = 0;
            if (dynamicResScale_ < 0.99f) dynamicResScale_ = std::min(1.0f, dynamicResScale_ + 0.05f);
            else if (bloomScale_ < 0.49f) bloomScale_ = std::min(0.50f, bloomScale_ + 0.08f);
            else if (recommendedTier_ < 2) ++recommendedTier_;
            avgFrameMs_ = 15.5f;
        }
    } else {
        perfBadFrames_ = std::max(0, perfBadFrames_ - 1);
        perfGoodFrames_ = std::max(0, perfGoodFrames_ - 1);
    }
}

void Game::clearGhost() { ghostSamples_.clear(); ghostActive_ = false; }
void Game::loadGhostFromPacked(const float* data, int count) {
    ghostSamples_.clear();
    if (!data || count <= 0) { ghostActive_ = false; return; }
    const int safeCount = std::min(count, 640);
    ghostSamples_.reserve(static_cast<std::size_t>(safeCount));
    for (int i = 0; i < safeCount; ++i) {
        const int base = i * 4;
        ghostSamples_.push_back({data[base], data[base + 1], data[base + 2], data[base + 3]});
    }
    ghostCursor_ = 0; ghostActive_ = true;
}

void Game::clearReplayLog() { playbackReplay_.clear(); playbackCursor_ = 0; replayPlayback_ = false; }
void Game::loadReplayFromPacked(const std::uint32_t* ticks, const std::uint8_t* masks, int count) {
    playbackReplay_.clear(); playbackCursor_ = 0;
    if (!ticks || !masks || count <= 0) return;
    const int safeCount = std::min(count, kMaxReplayEvents);
    playbackReplay_.reserve(static_cast<std::size_t>(safeCount));
    std::uint32_t prevTick = 0;
    for (int i = 0; i < safeCount; ++i) {
        const std::uint32_t tk = ticks[i];
        const std::uint8_t mk = static_cast<std::uint8_t>(masks[i] & 0x3Fu);
        if (mk == 0 || tk < prevTick || tk > 216000u) continue;
        playbackReplay_.push_back({tk, mk});
        prevTick = tk;
    }
}
void Game::setReplayPlayback(bool enabled) { replayPlayback_ = enabled && !playbackReplay_.empty(); playbackCursor_ = 0; }
int Game::packRecordedReplay(std::uint32_t* ticksOut, std::uint8_t* masksOut, int cap) const {
    if (!ticksOut || !masksOut || cap <= 0) return 0;
    const int n = std::min(cap, static_cast<int>(recordedReplay_.size()));
    for (int i = 0; i < n; ++i) { ticksOut[i] = recordedReplay_[i].tick; masksOut[i] = recordedReplay_[i].mask; }
    return n;
}

void Game::recordActionBit(std::uint8_t bit) {
    if (replayPlayback_ || phase_ != Phase::Playing) return;
    if (!recordedReplay_.empty() && recordedReplay_.back().tick == tickCount_) recordedReplay_.back().mask |= bit;
    else if (static_cast<int>(recordedReplay_.size()) < kMaxReplayEvents) recordedReplay_.push_back({tickCount_, bit});
}

void Game::consumeReplayForTick() {
    if (!replayPlayback_) return;
    while (playbackCursor_ < playbackReplay_.size() && playbackReplay_[playbackCursor_].tick <= tickCount_) {
        if (playbackReplay_[playbackCursor_].tick == tickCount_) {
            const std::uint8_t m = playbackReplay_[playbackCursor_].mask;
            if (m & BitFlip) flip();
            if (m & BitLeft) move(-1);
            if (m & BitRight) move(1);
            if (m & BitSurfFloor) setSurface(0);
            if (m & BitSurfCeil) setSurface(1);
            if (m & BitSurge) activateSurge();
        }
        ++playbackCursor_;
    }
}

void Game::emitParticle(float x, float y, float z, float vx, float vy, float vz, std::uint32_t hex) {
    const int i = particles_.cursor;
    particles_.cursor = (particles_.cursor + 1) % kMaxParticles;
    particles_.x[i] = x; particles_.y[i] = y; particles_.z[i] = z;
    particles_.vx[i] = vx; particles_.vy[i] = vy; particles_.vz[i] = vz;
    constexpr float inv255 = 1.0f / 255.0f;
    particles_.r[i] = static_cast<float>((hex >> 16) & 0xFFu) * inv255;
    particles_.g[i] = static_cast<float>((hex >> 8)  & 0xFFu) * inv255;
    particles_.b[i] = static_cast<float>( hex        & 0xFFu) * inv255;
    particles_.life[i] = 1.0f;
}

void Game::burstParticles(float x, float y, float z, int count, std::uint32_t hex, float speed) {
    const int n = std::clamp(count, 0, 128);
    std::uniform_real_distribution<float> u(-0.5f, 0.5f);
    for (int i = 0; i < n; ++i) emitParticle(x, y, z, u(vfxRng_) * speed, u(vfxRng_) * speed, u(vfxRng_) * speed, hex);
}

void Game::spawnShatter(float x, float y, float z, int count, std::uint32_t hex, float speed) {
    const int n = std::clamp(count, 0, kMaxDebris);
    std::uniform_real_distribution<float> u(-0.5f, 0.5f);
    std::uniform_real_distribution<float> uRot(0.0f, 6.283185f);
    for (int i = 0; i < n; ++i) {
        const int idx = debris_.cursor;
        debris_.cursor = (debris_.cursor + 1) % kMaxDebris;
        debris_.x[idx] = x + u(vfxRng_) * 0.6f; debris_.y[idx] = y + u(vfxRng_) * 0.6f; debris_.z[idx] = z + u(vfxRng_) * 0.4f;
        debris_.vx[idx] = u(vfxRng_) * speed * 1.4f; debris_.vy[idx] = (u(vfxRng_) + 0.15f) * speed * 1.2f; debris_.vz[idx] = (u(vfxRng_) + 0.30f) * speed;
        debris_.rx[idx] = uRot(vfxRng_); debris_.ry[idx] = uRot(vfxRng_); debris_.rz[idx] = uRot(vfxRng_);
        debris_.life[idx] = 1.0f;
        writeHexRgb(&debris_.colors[idx * 3], hex, 1.0f);
    }
    debris_.colorDirty = true;
}

void Game::stepVfxSimd(float dt, float flow, bool blackHolePull, float warpInt, int activeParticles, int activeStreaks) {
    const float safeDt = std::isfinite(dt) ? std::clamp(dt, 0.0f, 0.05f) : 0.0f;
    const int pCap = std::clamp((activeParticles + 3) & ~3, 0, kMaxParticles);
    const int sCap = std::clamp((activeStreaks + 3) & ~3, 0, kMaxStreaks);
    const float streakDz = flow * (1.0f + warpInt * 0.75f) * (blackHolePull ? 1.25f : 1.0f) * safeDt;
    const float bhDecay = 1.0f - safeDt * 0.25f, bhPullY = safeDt * 0.25f;

#ifdef __wasm_simd128__
    const v128_t vDt = wasm_f32x4_splat(safeDt);
    const v128_t vFlowDt = wasm_f32x4_splat(flow * safeDt);
    const v128_t vLifeDecay = wasm_f32x4_splat(safeDt * 1.4f);
    const v128_t vFade = wasm_f32x4_splat(std::max(0.0f, 1.0f - safeDt * 1.6f));
    const v128_t vZero = wasm_f32x4_splat(0.0f);
    const v128_t vHiddenY = wasm_f32x4_splat(-999.0f);
    const v128_t vBhDec = wasm_f32x4_splat(bhDecay);
    const v128_t vBhY = wasm_f32x4_splat(bhPullY);
    const v128_t vTwo = wasm_f32x4_splat(2.0f);

    for (int i = 0; i < pCap; i += 4) {
        v128_t lf = wasm_v128_load(&particles_.life[i]);
        if (!wasm_v128_any_true(wasm_f32x4_gt(lf, vZero))) continue;
        v128_t px = wasm_f32x4_add(wasm_v128_load(&particles_.x[i]), wasm_f32x4_mul(wasm_v128_load(&particles_.vx[i]), vDt));
        v128_t py = wasm_f32x4_add(wasm_v128_load(&particles_.y[i]), wasm_f32x4_mul(wasm_v128_load(&particles_.vy[i]), vDt));
        v128_t pz = wasm_f32x4_add(wasm_v128_load(&particles_.z[i]), wasm_f32x4_add(wasm_f32x4_mul(wasm_v128_load(&particles_.vz[i]), vDt), vFlowDt));
        if (blackHolePull) {
            px = wasm_f32x4_mul(px, vBhDec);
            py = wasm_f32x4_add(py, wasm_f32x4_mul(wasm_f32x4_sub(vTwo, py), vBhY));
        }
        lf = wasm_f32x4_sub(lf, vLifeDecay);
        py = wasm_v128_bitselect(py, vHiddenY, wasm_f32x4_gt(lf, vZero));
        lf = wasm_f32x4_max(lf, vZero);
        wasm_v128_store(&particles_.x[i], px); wasm_v128_store(&particles_.y[i], py); wasm_v128_store(&particles_.z[i], pz);
        wasm_v128_store(&particles_.r[i], wasm_f32x4_mul(wasm_v128_load(&particles_.r[i]), vFade));
        wasm_v128_store(&particles_.g[i], wasm_f32x4_mul(wasm_v128_load(&particles_.g[i]), vFade));
        wasm_v128_store(&particles_.b[i], wasm_f32x4_mul(wasm_v128_load(&particles_.b[i]), vFade));
        wasm_v128_store(&particles_.life[i], lf);
        for (int lane = 0; lane < 4; ++lane) {
            const int idx = i + lane, o = idx * 3;
            particles_.posOut[o] = particles_.x[idx]; particles_.posOut[o + 1] = particles_.y[idx]; particles_.posOut[o + 2] = particles_.z[idx];
            particles_.colOut[o] = particles_.r[idx]; particles_.colOut[o + 1] = particles_.g[idx]; particles_.colOut[o + 2] = particles_.b[idx];
        }
    }

    const v128_t vSDz = wasm_f32x4_splat(streakDz);
    for (int i = 0; i < sCap; i += 4) {
        v128_t sx = wasm_v128_load(&streaks_.x[i]), sy = wasm_v128_load(&streaks_.y[i]);
        v128_t sz = wasm_f32x4_add(wasm_v128_load(&streaks_.z[i]), vSDz);
        if (blackHolePull) { sx = wasm_f32x4_mul(sx, vBhDec); sy = wasm_f32x4_add(sy, wasm_f32x4_mul(wasm_f32x4_sub(vTwo, sy), vBhY)); }
        wasm_v128_store(&streaks_.x[i], sx); wasm_v128_store(&streaks_.y[i], sy); wasm_v128_store(&streaks_.z[i], sz);
        for (int lane = 0; lane < 4; ++lane) {
            const int idx = i + lane;
            if (streaks_.z[idx] > 8.0f) {
                streaks_.x[idx] = (static_cast<float>((vfxRng_() & 0xFFFFu)) / 65535.0f - 0.5f) * 14.0f;
                streaks_.y[idx] = (static_cast<float>((vfxRng_() & 0xFFFFu)) / 65535.0f) * kHeight;
                streaks_.z[idx] = -108.0f;
            }
            const int o = idx * 3;
            streaks_.posOut[o] = streaks_.x[idx]; streaks_.posOut[o + 1] = streaks_.y[idx]; streaks_.posOut[o + 2] = streaks_.z[idx];
        }
    }
#else
    const float fade = std::max(0.0f, 1.0f - safeDt * 1.6f);
    for (int i = 0; i < pCap; ++i) {
        if (particles_.life[i] <= 0.0f) continue;
        particles_.x[i] += particles_.vx[i] * safeDt;
        particles_.y[i] += particles_.vy[i] * safeDt;
        particles_.z[i] += (particles_.vz[i] + flow) * safeDt;
        if (blackHolePull) { particles_.x[i] *= bhDecay; particles_.y[i] += (2.0f - particles_.y[i]) * bhPullY; }
        particles_.life[i] -= safeDt * 1.4f;
        particles_.r[i] *= fade; particles_.g[i] *= fade; particles_.b[i] *= fade;
        if (particles_.life[i] <= 0.0f) { particles_.life[i] = 0.0f; particles_.y[i] = -999.0f; }
        const int o = i * 3;
        particles_.posOut[o] = particles_.x[i]; particles_.posOut[o + 1] = particles_.y[i]; particles_.posOut[o + 2] = particles_.z[i];
        particles_.colOut[o] = particles_.r[i]; particles_.colOut[o + 1] = particles_.g[i]; particles_.colOut[o + 2] = particles_.b[i];
    }
    for (int i = 0; i < sCap; ++i) {
        streaks_.z[i] += streakDz;
        if (blackHolePull) { streaks_.x[i] *= bhDecay; streaks_.y[i] += (2.0f - streaks_.y[i]) * bhPullY; }
        if (streaks_.z[i] > 8.0f) {
            streaks_.x[i] = (static_cast<float>((vfxRng_() & 0xFFFFu)) / 65535.0f - 0.5f) * 14.0f;
            streaks_.y[i] = (static_cast<float>((vfxRng_() & 0xFFFFu)) / 65535.0f) * kHeight;
            streaks_.z[i] = -108.0f;
        }
        const int o = i * 3;
        streaks_.posOut[o] = streaks_.x[i]; streaks_.posOut[o + 1] = streaks_.y[i]; streaks_.posOut[o + 2] = streaks_.z[i];
    }
#endif

    for (int i = 0; i < kMaxDebris; ++i) {
        if (debris_.life[i] <= 0.0f) continue;
        debris_.life[i] -= safeDt * 1.15f;
        debris_.x[i] += debris_.vx[i] * safeDt; debris_.y[i] += debris_.vy[i] * safeDt; debris_.z[i] += (debris_.vz[i] + flow * 0.45f) * safeDt;
        debris_.vy[i] -= 9.5f * safeDt; debris_.rx[i] += safeDt * 7.0f; debris_.ry[i] += safeDt * 5.0f;
        if (debris_.life[i] <= 0.0f) {
            debris_.life[i] = 0.0f;
            writeMatrix4(&debris_.matrices[i * 16], 0.0f, -999.0f, 0.0f, 0.0f, 0.0f, 0.0f, 0.001f, 0.001f, 0.001f);
        } else {
            const float sc = 0.4f + debris_.life[i] * 0.9f;
            writeMatrix4(&debris_.matrices[i * 16], debris_.x[i], debris_.y[i], debris_.z[i], debris_.rx[i], debris_.ry[i], debris_.rz[i], sc, sc, sc);
        }
    }
}

void Game::packInstancedMatrices(float bendX, float bendY) {
    instBlockCount_ = instLaserCount_ = instOrbCount_ = instRingCount_ = instEnemyCount_ = instBoltCount_ = 0;
    for (const Item& it : items_) {
        const float depth = std::max(0.0f, -it.z) / 96.0f, d2 = depth * depth;
        const float tx = it.x + bendX * d2 * 18.0f, ty = it.y + bendY * d2 * 12.0f, tz = it.z;
        const float sc = (it.scale > 0.001f) ? it.scale : 1.0f;
        if (it.kind == Kind::Block || it.kind == Kind::Sweeper || it.kind == Kind::PhaseGate) {
            if (instBlockCount_ >= kMaxInstPerType) continue;
            writeMatrix4(&blockMat_[instBlockCount_ * 16], tx, ty, tz, 0.0f, it.rotY, 0.0f, sc, sc, sc);
            std::uint32_t hex = kColHazardFill;
            if (it.kind == Kind::PhaseGate) hex = it.active ? kColPhaseActiveFill : kColPhaseIdleFill;
            else if (it.kind == Kind::Sweeper) hex = kColSweeperFill;
            writeHexRgb(&blockCol_[instBlockCount_ * 3], hex, 1.0f);
            ++instBlockCount_;
        } else if (it.kind == Kind::LaserGate) {
            if (instLaserCount_ >= kMaxInstPerType) continue;
            writeMatrix4(&laserMat_[instLaserCount_ * 16], tx, ty, tz, 0.0f, it.rotY, 0.0f, sc, sc, sc);
            writeHexRgb(&laserCol_[instLaserCount_ * 3], kColLaserFill, 0.45f + it.aux * 0.8f);
            ++instLaserCount_;
        } else if (isEnemyKind(it.kind)) {
            if (instEnemyCount_ >= kMaxInstPerType) continue;
            const float es = sc * (it.kind == Kind::RailTurret ? 1.15f : 1.05f);
            writeMatrix4(&enemyMat_[instEnemyCount_ * 16], tx, ty, tz, 0.0f, it.rotY, it.surface ? 3.14159265f : 0.0f, es, es, es);
            std::uint32_t eHex = (it.kind == Kind::HunterDrone) ? 0xff5e3a : (it.kind == Kind::RailTurret ? 0xf59e0b : 0xf43f5e);
            writeHexRgb(&enemyCol_[instEnemyCount_ * 3], eHex, 0.85f + std::min(1.0f, it.aux) * 0.45f);
            ++instEnemyCount_;
        } else if (it.kind == Kind::PlayerBolt || it.kind == Kind::EnemyBolt) {
            if (instBoltCount_ >= kMaxInstPerType) continue;
            writeMatrix4(&boltMat_[instBoltCount_ * 16], tx, ty, tz, 0.0f, 0.0f, 0.0f, 1.0f, 1.0f, it.kind == Kind::PlayerBolt ? 1.6f : 1.2f);
            writeHexRgb(&boltCol_[instBoltCount_ * 3], it.kind == Kind::PlayerBolt ? 0x00f5d4 : 0xff5e3a, 1.35f);
            ++instBoltCount_;
        } else if (it.kind == Kind::HyperRing) {
            if (instRingCount_ >= kMaxInstPerType) continue;
            writeMatrix4(&ringMat_[instRingCount_ * 16], tx, ty, tz, 0.0f, it.rotY, it.aux, sc, sc, sc);
            ++instRingCount_;
        } else {
            if (instOrbCount_ >= kMaxInstPerType) continue;
            const float osc = sc * ((it.kind == Kind::BossCore) ? 1.65f : (it.kind == Kind::Orb ? 1.0f : 1.25f));
            writeMatrix4(&orbMat_[instOrbCount_ * 16], tx, ty, tz, 0.0f, it.rotY, 0.0f, osc, osc, osc);
            std::uint32_t hex = kColOrb;
            switch (it.kind) {
                case Kind::Shield: hex = kColShield; break;
                case Kind::SlowMo: hex = kColSlowMo; break;
                case Kind::Magnet: hex = kColMagnet; break;
                case Kind::PhaseDash: hex = kColDash; break;
                case Kind::DoubleScore: hex = kColDouble; break;
                case Kind::SurgeCell: hex = kColSurgeCell; break;
                case Kind::BossCore: hex = 0xff3d7f; break;
                default: hex = kColOrb; break;
            }
            writeHexRgb(&orbCol_[instOrbCount_ * 3], hex, 1.0f);
            ++instOrbCount_;
        }
    }
}

void Game::pushFx(int type, float x, float y, float z, float colorHint, float intensity) {
    if (fxCount_ >= kMaxFxEvents) return;
    fxQueue_[fxCount_++] = {type, x, y, z, colorHint, intensity};
}

void Game::addSurgeCharge(float amount, unsigned& events) {
    if (surgeTimer_ > 0.0f) return;
    surgeMeter_ = std::min(1.0f, surgeMeter_ + amount * (1.0f + surgeLvl_ * 0.12f));
    if (surgeMeter_ >= 1.0f && !surgeWasReady_) { surgeWasReady_ = true; events |= kSurgeReady; }
}

void Game::queueFlip() {
    if (!alive_ || (phase_ != Phase::Playing && phase_ != Phase::Countdown)) return;
    if (phase_ == Phase::Playing && bufferTimer_ <= 0.0f && flip()) return;
    bufferedAction_ = ActFlip; bufferTimer_ = 0.15f;
}
void Game::queueMove(int dir) {
    if (!alive_ || (phase_ != Phase::Playing && phase_ != Phase::Countdown)) return;
    if (phase_ == Phase::Playing && bufferTimer_ <= 0.0f && move(dir)) return;
    bufferedAction_ = (dir < 0) ? ActLeft : ActRight; bufferTimer_ = 0.15f;
}
void Game::queueSetSurface(int surface) {
    if (!alive_ || (phase_ != Phase::Playing && phase_ != Phase::Countdown)) return;
    const int target = surface ? 1 : 0;
    if (phase_ == Phase::Playing && bufferTimer_ <= 0.0f && setSurface(target)) return;
    bufferedAction_ = (target != 0) ? ActSurfCeil : ActSurfFloor; bufferTimer_ = 0.15f;
}
void Game::queueSurge() {
    if (!alive_ || phase_ != Phase::Playing) return;
    if (activateSurge()) return;
    bufferedAction_ = ActSurge; bufferTimer_ = 0.15f;
}

void Game::applyImmediateAction(int act) {
    if (act == ActFlip) flip(); else if (act == ActLeft) move(-1); else if (act == ActRight) move(1);
    else if (act == ActSurfFloor) setSurface(0); else if (act == ActSurfCeil) setSurface(1); else if (act == ActSurge) activateSurge();
}

void Game::consumeBufferedInput() {
    if (bufferTimer_ > 0.0f && bufferedAction_ != ActNone) {
        const int act = bufferedAction_; bufferedAction_ = ActNone; bufferTimer_ = 0.0f;
        if (phase_ == Phase::Playing) applyImmediateAction(act);
        else { bufferedAction_ = act; bufferTimer_ = 0.15f; }
    }
}

bool Game::flip() {
    if (!alive_ || phase_ != Phase::Playing) return false;
    surface_ = 1 - surface_; ++flipsCount_; flipSquash_ = reducedMotion_ ? 0.0f : 1.0f;
    pendingEmpPulse_ = true; recordActionBit(BitFlip); return true;
}
bool Game::setSurface(int surface) {
    const int target = surface ? 1 : 0;
    if (target == surface_ || !alive_ || phase_ != Phase::Playing) return false;
    surface_ = target; ++flipsCount_; flipSquash_ = reducedMotion_ ? 0.0f : 1.0f;
    pendingEmpPulse_ = true; recordActionBit(target ? BitSurfCeil : BitSurfFloor); return true;
}
bool Game::move(int dir) {
    if (!alive_ || phase_ != Phase::Playing) return false;
    const int next = std::clamp(lane_ + dir, 0, 2);
    if (next == lane_) return false;
    lane_ = next; flipSquash_ = reducedMotion_ ? 0.0f : 0.55f;
    recordActionBit(dir < 0 ? BitLeft : BitRight); return true;
}
bool Game::activateSurge() {
    if (!alive_ || phase_ != Phase::Playing || surgeTimer_ > 0.0f || surgeMeter_ < 1.0f) return false;
    surgeMeter_ = 0.0f; surgeWasReady_ = false; surgeTimer_ = 4.0f + surgeLvl_ * 0.6f;
    ++surgeCount_; bonusScore_ += 200; shake_ = reducedMotion_ ? 0.0f : 0.75f;
    pushFx(FxShockwave, px_, py_, 0.0f, 5.0f, 1.4f);
    recordActionBit(BitSurge); return true;
}

void Game::compactItems() {
    std::size_t i = 0;
    while (i < items_.size()) {
        if (items_[i].dead || items_[i].z > 11.0f) { items_[i] = items_.back(); items_.pop_back(); }
        else ++i;
    }
}

void Game::runAutopilot() {
    float rowZ = -1e9f;
    for (const auto& it : items_)
        if (!it.dead && it.active && isHazardKind(it.kind) && it.z < 1.2f && it.z > rowZ) rowZ = it.z;
    if (rowZ < -1e8f) return;
    bool taken[3][2] = {};
    for (const auto& it : items_)
        if (!it.dead && it.active && isHazardKind(it.kind) && std::fabs(it.z - rowZ) < 0.02f)
            taken[std::clamp(static_cast<int>(std::lround(it.baseX / kLane)) + 1, 0, 2)][it.surface ? 1 : 0] = true;
    int bestL = lane_, bestS = surface_, bestCost = 99;
    for (int l = 0; l < 3; ++l) for (int s = 0; s < 2; ++s) {
        if (!taken[l][s]) {
            const int cost = std::abs(l - lane_) + (s != surface_);
            if (cost < bestCost) { bestCost = cost; bestL = l; bestS = s; }
        }
    }
    setSurface(bestS);
    if (bestL != lane_) move(bestL > lane_ ? 1 : -1);
}

void Game::spawnRow(float z) {
    using Cell = std::array<int, 2>;
    const bool inWormhole = (anomalyPhase_ == AnomalyPhase::Active && anomalyType_ == AnomalyType::Wormhole);
    const bool inBlackHole = (anomalyPhase_ == AnomalyPhase::Active && anomalyType_ == AnomalyType::BlackHole);

    if (patternRemaining_ <= 0 && !inWormhole && !singularityBossActive_ && t_ > 6.0f &&
        std::uniform_real_distribution<float>(0.0f, 1.0f)(rng_) < 0.28f) {
        patternType_ = std::uniform_int_distribution<int>(1, 3)(rng_);
        gauntletType_ = static_cast<GauntletType>(patternType_);
        patternRemaining_ = 5; patternStep_ = 0;
    }

    if (singularityBossActive_) {
        safeLane_ = 1;
        if (patternStep_ % 2 == 0) safeSurface_ = 1 - safeSurface_;
        ++patternStep_; gauntletType_ = GauntletType::None;
    } else if (inWormhole) {
        const int prevL = safeLane_;
        safeLane_ = std::clamp(safeLane_ + ((patternStep_ % 2 == 0) ? 1 : -1), 0, 2);
        if (safeLane_ == prevL) safeSurface_ = 1 - safeSurface_;
        ++patternStep_; gauntletType_ = GauntletType::None;
    } else if (patternRemaining_ > 0) {
        if (gauntletType_ == GauntletType::LaserSlalom) {
            safeLane_ = std::clamp(safeLane_ + ((patternStep_ % 2 == 0) ? 1 : -1), 0, 2);
        } else if (gauntletType_ == GauntletType::OrbHelix) {
            if (patternStep_ % 2 == 0) safeLane_ = std::clamp(safeLane_ + ((patternStep_ % 4 == 0) ? 1 : -1), 0, 2);
            else safeSurface_ = 1 - safeSurface_;
        } else {
            safeSurface_ = 1 - safeSurface_;
        }
        --patternRemaining_; ++patternStep_;
        if (patternRemaining_ == 0) gauntletType_ = GauntletType::None;
    } else {
        std::vector<Cell> options = {{safeLane_, 1 - safeSurface_}, {safeLane_, safeSurface_}};
        if (safeLane_ > 0) options.push_back({safeLane_ - 1, safeSurface_});
        if (safeLane_ < 2) options.push_back({safeLane_ + 1, safeSurface_});
        const Cell safe = options[std::uniform_int_distribution<std::size_t>(0, options.size() - 1)(rng_)];
        safeLane_ = safe[0]; safeSurface_ = safe[1];
    }

    std::vector<Cell> cells; cells.reserve(5);
    for (int l = 0; l < 3; ++l) for (int s = 0; s < 2; ++s) if (l != safeLane_ || s != safeSurface_) cells.push_back({l, s});
    std::shuffle(cells.begin(), cells.end(), rng_);

    int blocks = std::min((mode_ == GameMode::Zen) ? 3 : 4, 2 + static_cast<int>(t_ / 15.0f));
    if (singularityBossActive_) blocks = 4; else if (inWormhole) blocks = 1; else if (inBlackHole) blocks = 4;

    std::uniform_real_distribution<float> u01(0.0f, 1.0f);
    std::uniform_real_distribution<float> uPhase(0.0f, 6.283185f);

    for (int i = 0; i < blocks; ++i) {
        const float y = cells[i][1] ? kHeight - 0.8f : 0.8f, bx = (cells[i][0] - 1) * kLane;
        Kind k = Kind::Block;
        const float phaseVal = uPhase(rng_), r = u01(rng_);
        if (gauntletType_ == GauntletType::LaserSlalom && i < 2) k = Kind::LaserGate;
        else if (singularityBossActive_ && cells[i][0] != 1) k = Kind::LaserGate;
        else if (t_ > 12.0f && i == 0 && r < 0.24f) k = Kind::Sweeper;
        else if (t_ > 8.0f && i == blocks - 1 && r < 0.28f) k = Kind::PhaseGate;
        else if (t_ > 15.0f && i == 1 && r < 0.22f) k = Kind::LaserGate;
        // Sector-Paced Active AI Enemies (starts at 4s so players engage drones immediately)
        if (t_ > 4.0f && !inWormhole && !singularityBossActive_ && i == 0) {
            if (sectorIndex_ == 0 && r > 0.45f) k = Kind::HunterDrone;
            else if (sectorIndex_ == 1 && r > 0.40f) k = (r > 0.70f) ? Kind::RailTurret : Kind::HunterDrone;
            else if (sectorIndex_ >= 2 && r > 0.35f) k = (r > 0.70f) ? Kind::Interceptor : (r > 0.52f ? Kind::RailTurret : Kind::HunterDrone);
        }
        items_.push_back({nextId_++, k, bx, y, z, bx, 0.0f, 0.1f, 0.0f, phaseVal, 0.0f, cells[i][1], true, false, false});
    }

    const float roll = u01(rng_), pickupY = safeSurface_ ? kHeight - 0.7f : 0.7f, pickupX = (safeLane_ - 1) * kLane;
    if (singularityBossActive_ && (patternStep_ % 2 == 1) && bossCoresHit_ < 3) {
        items_.push_back({nextId_++, Kind::BossCore, pickupX, pickupY, z, pickupX, 0.0f, 0.1f, 0.0f, 0.0f, 0.0f, safeSurface_, true, false, false});
    } else if (gauntletType_ == GauntletType::OrbHelix) {
        items_.push_back({nextId_++, Kind::Orb, pickupX, pickupY, z, pickupX, 0.0f, 0.1f, 0.0f, 0.0f, 0.0f, safeSurface_, true, false, false});
    } else if (inWormhole) {
        items_.push_back({nextId_++, (roll < 0.42f) ? Kind::HyperRing : Kind::Orb, pickupX, pickupY, z, pickupX, 0.0f, 0.1f, 0.0f, 0.0f, 0.0f, safeSurface_, true, false, false});
    } else if (roll < 0.44f) {
        items_.push_back({nextId_++, Kind::Orb, pickupX, pickupY, z, pickupX, 0.0f, 0.1f, 0.0f, 0.0f, 0.0f, safeSurface_, true, false, false});
    } else if (roll < 0.56f && t_ > 5.0f) {
        items_.push_back({nextId_++, Kind::HyperRing, pickupX, pickupY, z, pickupX, 0.0f, 0.1f, 0.0f, 0.0f, 0.0f, safeSurface_, true, false, false});
    } else if (roll < 0.74f && t_ > 2.5f) {
        const int pType = std::uniform_int_distribution<int>(0, 5)(rng_);
        Kind pKind = Kind::Shield;
        if (pType == 1) pKind = Kind::SlowMo; else if (pType == 2) pKind = Kind::Magnet;
        else if (pType == 3) pKind = Kind::PhaseDash; else if (pType == 4) pKind = Kind::DoubleScore; else if (pType == 5) pKind = Kind::SurgeCell;
        items_.push_back({nextId_++, pKind, pickupX, pickupY, z, pickupX, 0.0f, 0.1f, 0.0f, 0.0f, 0.0f, safeSurface_, true, false, false});
    }
}

void Game::updateAnomaly(float dt, unsigned& events) {
    if (phase_ != Phase::Playing) {
        tunnelRoundness_ += (0.0f - tunnelRoundness_) * std::min(1.0f, dt * 6.0f);
        tunnelBendX_ += (0.0f - tunnelBendX_) * std::min(1.0f, dt * 6.0f);
        tunnelBendY_ += (0.0f - tunnelBendY_) * std::min(1.0f, dt * 6.0f);
        portalGateOpen_ = std::max(0.0f, portalGateOpen_ - dt * 4.0f);
        warpIntensity_ = std::max(0.0f, warpIntensity_ - dt * 4.0f);
        return;
    }

    if (anomalyPhase_ == AnomalyPhase::None && score() >= nextAnomalyScore_) {
        nextAnomalyScore_ += 750;
        anomalyType_ = (anomalyIndex_ % 2 == 0) ? AnomalyType::Wormhole : AnomalyType::BlackHole;
        ++anomalyIndex_;
        anomalyPhase_ = AnomalyPhase::Telegraph; anomalyTimer_ = 0.85f;
        if (anomalyType_ == AnomalyType::BlackHole) {
            ++blackHoleCount_; singularityBossActive_ = (blackHoleCount_ % 3 == 0);
            anomalyDuration_ = singularityBossActive_ ? 12.0f : 10.0f;
            if (singularityBossActive_) events |= kBossStart;
        } else { singularityBossActive_ = false; anomalyDuration_ = 9.2f; }
        portalGateZ_ = -86.0f; portalGateOpen_ = 0.05f;
        events |= kAnomalyTelegraph;
    }

    if (anomalyPhase_ == AnomalyPhase::Telegraph) {
        anomalyTimer_ -= dt;
        const float u = std::clamp(1.0f - (anomalyTimer_ / 0.85f), 0.0f, 1.0f);
        const float smoothU = u * u * (3.0f - 2.0f * u);
        portalGateOpen_ = std::min(1.0f, smoothU * 1.35f);
        portalGateZ_ = -86.0f + smoothU * 90.0f;
        tunnelRoundness_ += (0.45f * smoothU - tunnelRoundness_) * std::min(1.0f, dt * 8.0f);
        warpIntensity_ += (0.55f * smoothU - warpIntensity_) * std::min(1.0f, dt * 8.0f);
        if (anomalyTimer_ <= 0.0f) {
            anomalyPhase_ = AnomalyPhase::Active; anomalyTimer_ = anomalyDuration_;
            portalGateOpen_ = 0.0f; portalGateZ_ = -120.0f;
            invulnTimer_ = std::max(invulnTimer_, 0.9f); shake_ = reducedMotion_ ? 0.0f : 0.85f;
            events |= kAnomalyEnter;
        }
    } else if (anomalyPhase_ == AnomalyPhase::Active) {
        anomalyTimer_ -= dt;
        tunnelRoundness_ += (1.0f - tunnelRoundness_) * std::min(1.0f, dt * 8.5f);
        warpIntensity_ += (1.0f - warpIntensity_) * std::min(1.0f, dt * 6.5f);
        if (anomalyTimer_ <= 0.95f) {
            const float eu = std::clamp(1.0f - (anomalyTimer_ / 0.95f), 0.0f, 1.0f);
            const float smoothEu = eu * eu * (3.0f - 2.0f * eu);
            portalGateOpen_ = std::min(1.0f, smoothEu * 1.4f); portalGateZ_ = -86.0f + smoothEu * 90.0f;
        } else { portalGateOpen_ = 0.0f; portalGateZ_ = -120.0f; }

        if (!reducedMotion_) {
            if (anomalyType_ == AnomalyType::Wormhole) {
                tunnelBendX_ += (std::sin(t_ * 1.05f) * 0.78f - tunnelBendX_) * std::min(1.0f, dt * 4.5f);
                tunnelBendY_ += (std::cos(t_ * 0.78f) * 0.46f - tunnelBendY_) * std::min(1.0f, dt * 4.5f);
                tunnelTwist_ = std::fmod(tunnelTwist_ + 1.65f * dt, 6.283185f);
            } else {
                const float mult = singularityBossActive_ ? 1.4f : 1.0f;
                tunnelBendX_ += (std::sin(t_ * 0.6f) * 0.28f * mult - tunnelBendX_) * std::min(1.0f, dt * 3.5f);
                tunnelBendY_ += (std::cos(t_ * 0.5f) * 0.22f * mult - tunnelBendY_) * std::min(1.0f, dt * 3.5f);
                tunnelTwist_ = std::fmod(tunnelTwist_ - 1.15f * mult * dt, 6.283185f);
            }
        }
        if (anomalyTimer_ <= 0.0f) {
            anomalyPhase_ = AnomalyPhase::Eject; anomalyTimer_ = 0.45f;
            portalGateOpen_ = 0.0f; portalGateZ_ = -120.0f;
            invulnTimer_ = std::max(invulnTimer_, 0.9f); shake_ = reducedMotion_ ? 0.0f : 0.7f;
            if (anomalyType_ == AnomalyType::BlackHole) {
                ++blackHolesCleared_;
                if (singularityBossActive_) { ++bossesCleared_; bonusScore_ += 1000; } else bonusScore_ += 500;
                addSurgeCharge(1.0f, events);
            } else { ++wormholesCleared_; bonusScore_ += 250; }
            singularityBossActive_ = false; events |= kAnomalyComplete;
        }
    } else if (anomalyPhase_ == AnomalyPhase::Eject) {
        anomalyTimer_ -= dt;
        tunnelRoundness_ += (0.0f - tunnelRoundness_) * std::min(1.0f, dt * 9.5f);
        tunnelBendX_ += (0.0f - tunnelBendX_) * std::min(1.0f, dt * 9.5f);
        tunnelBendY_ += (0.0f - tunnelBendY_) * std::min(1.0f, dt * 9.5f);
        warpIntensity_ += (0.0f - warpIntensity_) * std::min(1.0f, dt * 7.5f);
        if (anomalyTimer_ <= 0.0f) {
            anomalyPhase_ = AnomalyPhase::None; anomalyType_ = AnomalyType::None;
            tunnelRoundness_ = tunnelBendX_ = tunnelBendY_ = warpIntensity_ = 0.0f;
        }
    } else {
        tunnelRoundness_ += (0.0f - tunnelRoundness_) * std::min(1.0f, dt * 6.0f);
        tunnelBendX_ += (0.0f - tunnelBendX_) * std::min(1.0f, dt * 6.0f);
        tunnelBendY_ += (0.0f - tunnelBendY_) * std::min(1.0f, dt * 6.0f);
        warpIntensity_ += (0.0f - warpIntensity_) * std::min(1.0f, dt * 5.0f);
        portalGateOpen_ = 0.0f;
    }
}

float Game::flowSpeed() const {
    if (phase_ == Phase::Playing || phase_ == Phase::Countdown) return effSpeed_;
    if (phase_ == Phase::Menu) return 11.5f;
    if (phase_ == Phase::GameOver) return effSpeed_ * 0.15f;
    return 0.0f;
}

void Game::updateBiomeAndCamera(float dt, float flow) {
    constexpr float kPi = 3.14159265f;
    const float targetRoll = surface_ ? kPi : 0.0f;
    if (reducedMotion_) { camRoll_ = targetRoll; camRollVel_ = 0.0f; camBank_ = 0.0f; shake_ = 0.0f; }
    else {
        const float accel = 135.0f * (targetRoll - camRoll_) - 23.0f * camRollVel_;
        camRollVel_ += accel * dt; camRoll_ += camRollVel_ * dt;
        camBank_ += (-px_ * 0.034f - camBank_) * std::min(1.0f, dt * 11.0f);
        shake_ = std::max(0.0f, shake_ - dt * 2.2f);
    }
    const float baseFov = computeBaseFov();
    const float anomalyFov = warpIntensity_ * ((anomalyType_ == AnomalyType::Wormhole) ? 15.0f : 10.0f);
    const float targetFov = baseFov + anomalyFov + (slowTimer_ > 0.0f ? -6.5f : 0.0f) + (dashTimer_ > 0.0f ? 8.5f : 0.0f) + (surgeTimer_ > 0.0f ? 10.5f : 0.0f) + (flow - 14.5f) * 0.42f;
    camFov_ += (targetFov - camFov_) * std::min(1.0f, dt * 7.5f);
    const int nextBiome = (score() / 850) % kBiomeCount;
    if (nextBiome != biomeIndex_) { biomeIndex_ = nextBiome; biomeBlend_ = 0.0f; }
    else biomeBlend_ = std::min(1.0f, biomeBlend_ + dt * 0.85f);
}

void Game::updateGhost(float dt) {
    if (!ghostActive_ || ghostSamples_.empty()) return;
    while (ghostCursor_ + 1 < ghostSamples_.size() && ghostSamples_[ghostCursor_ + 1].t <= t_) ++ghostCursor_;
    if (ghostCursor_ + 1 < ghostSamples_.size()) {
        const auto& a = ghostSamples_[ghostCursor_]; const auto& b = ghostSamples_[ghostCursor_ + 1];
        const float u = std::clamp((t_ - a.t) / std::max(0.0001f, b.t - a.t), 0.0f, 1.0f);
        ghostX_ = a.x + (b.x - a.x) * u; ghostY_ = a.y + (b.y - a.y) * u; ghostRoll_ = a.roll + (b.roll - a.roll) * u;
    } else {
        const auto& last = ghostSamples_.back();
        ghostX_ = last.x; ghostY_ = last.y; ghostRoll_ = last.roll;
        if (t_ > last.t + dt) ghostActive_ = false;
    }
}

void Game::evaluateAchievements() {
    unsigned unlocked = 0;
    auto grant = [&](unsigned flag) { if (!(achMask_ & flag)) { achMask_ |= flag; unlocked |= flag; } };
    if (orbs_ >= 1) grant(AchFirstOrb);
    if (combo_ >= 10) grant(AchStreak10);
    if (combo_ >= 25) grant(AchStreak25);
    if (nearMisses_ >= 5) grant(AchNearMiss5);
    if (score() >= 1000) grant(AchScore1000);
    if (score() >= 5000) grant(AchScore5000);
    if (score() >= 15000) grant(AchScore15000);
    if (shieldSaves_ >= 1) grant(AchShieldSave);
    if (surgeCount_ >= 1) grant(AchFirstSurge);
    if (ringsPassed_ >= 5) grant(AchHyperRing5);
    if (wormholesCleared_ >= 1) grant(AchWormholeClear);
    if (blackHolesCleared_ >= 1) grant(AchBlackHoleClr);
    newlyUnlocked_ |= unlocked;
}

unsigned Game::step(float rawDt) {
    const float dt = std::isfinite(rawDt) ? std::clamp(rawDt, 0.0f, 0.05f) : 0.0f;
    unsigned events = 0; newlyUnlocked_ = 0; fxCount_ = 0;
    if (phase_ != Phase::Countdown && bufferTimer_ > 0.0f) { bufferTimer_ = std::max(0.0f, bufferTimer_ - dt); if (bufferTimer_ == 0.0f) bufferedAction_ = ActNone; }
    if (phase_ == Phase::Paused) { packHudState(); return 0; }
    if (phase_ == Phase::Countdown) {
        countdownTimer_ -= dt; const float flow = flowSpeed();
        tunnelScroll_ = std::fmod(tunnelScroll_ + flow * dt, 4.0f); updateBiomeAndCamera(dt, flow);
        if (countdownTimer_ <= 0.0f) { countdownTimer_ = 0.0f; phase_ = Phase::Playing; consumeBufferedInput(); }
        packHudState(); return 0;
    }
    if (phase_ == Phase::Menu) {
        if (!alive_ || t_ > 75.0f) reset(static_cast<std::uint32_t>(t_ * 1000.0f) + 101u);
        phase_ = Phase::Menu; t_ += dt; speed_ = effSpeed_ = 12.8f; dist_ += effSpeed_ * dt;
        px_ += ((lane_ - 1) * kLane - px_) * std::min(1.0f, dt * 16.0f);
        py_ += ((surface_ ? kHeight - 0.4f : 0.4f) - py_) * std::min(1.0f, dt * 14.0f);
        spawnTimer_ -= dt; if (spawnTimer_ <= 0.0f) { spawnRow(kSpawnZ); spawnTimer_ = 0.90f; }
        runAutopilot();
        for (Item& it : items_) {
            it.z += effSpeed_ * dt; it.spawnAge += dt; it.scale = std::min(1.0f, 0.15f + it.spawnAge * 3.6f);
            if (it.kind == Kind::PhaseGate && it.z < -6.0f) it.active = std::sin(t_ * 4.5f + it.sweepPhase) > -0.15f;
            else if (it.kind == Kind::Sweeper) it.x = it.baseX + std::sin(t_ * 3.2f + it.sweepPhase) * 0.72f;
            else if (it.kind == Kind::LaserGate) { it.aux = std::clamp((it.z + 45.0f) / 30.0f, 0.0f, 1.0f); it.active = it.aux > 0.35f; }
            else if (it.kind != Kind::Block) it.rotY += dt * 2.8f;
        }
        compactItems(); updateAnomaly(dt, events);
        tunnelScroll_ = std::fmod(tunnelScroll_ + flowSpeed() * dt, 4.0f);
        updateBiomeAndCamera(dt, flowSpeed()); packHudState(); return 0;
    }
    if (phase_ == Phase::GameOver) {
        tunnelScroll_ = std::fmod(tunnelScroll_ + flowSpeed() * dt, 4.0f);
        updateBiomeAndCamera(dt, flowSpeed()); packHudState(); return 0;
    }
    if (hitstopTimer_ > 0.0f) {
        hitstopTimer_ = std::max(0.0f, hitstopTimer_ - dt);
        updateBiomeAndCamera(dt, flowSpeed()); packHudState(); return 0;
    }

    ++tickCount_;
    const int prevSurgeCount = surgeCount_;
    consumeReplayForTick(); consumeBufferedInput();
    if (surgeCount_ > prevSurgeCount) events |= kSurgeStart;

    t_ += dt;
    if (slowTimer_ > 0.0f) slowTimer_ = std::max(0.0f, slowTimer_ - dt);
    if (magnetTimer_ > 0.0f) magnetTimer_ = std::max(0.0f, magnetTimer_ - dt);
    if (dashTimer_ > 0.0f) dashTimer_ = std::max(0.0f, dashTimer_ - dt);
    if (doubleTimer_ > 0.0f) doubleTimer_ = std::max(0.0f, doubleTimer_ - dt);
    if (surgeTimer_ > 0.0f) surgeTimer_ = std::max(0.0f, surgeTimer_ - dt);
    if (invulnTimer_ > 0.0f) invulnTimer_ = std::max(0.0f, invulnTimer_ - dt);
    if (comboTimer_ > 0.0f) { comboTimer_ = std::max(0.0f, comboTimer_ - dt); if (comboTimer_ == 0.0f) combo_ = 0; }
    if (flipSquash_ > 0.0f) flipSquash_ = std::max(0.0f, flipSquash_ - dt * 6.5f);
    if (mode_ == GameMode::Zen && shieldCharges_ < maxShieldCharges()) {
        zenShieldRegen_ += dt;
        if (zenShieldRegen_ >= 8.0f) { zenShieldRegen_ = 0.0f; ++shieldCharges_; events |= kShieldPickup; }
    }

    updateAnomaly(dt, events);
    const float maxSpd = (mode_ == GameMode::Hyper) ? 42.0f : (mode_ == GameMode::Zen ? 26.0f : 36.0f);
    const float startSpd = (mode_ == GameMode::Hyper) ? 18.8f : (mode_ == GameMode::Zen ? 12.8f : 14.5f);
    const float accelRate = (mode_ == GameMode::Hyper) ? 0.42f : (mode_ == GameMode::Zen ? 0.22f : 0.34f);
    speed_ = std::min(maxSpd, startSpd + t_ * accelRate);

    float timeScale = 1.0f;
    if (surgeTimer_ > 0.0f) timeScale = 1.55f; else if (dashTimer_ > 0.0f) timeScale = 1.75f; else if (slowTimer_ > 0.0f) timeScale = 0.56f;
    if (anomalyPhase_ == AnomalyPhase::Telegraph) timeScale *= (1.0f + warpIntensity_ * 0.28f);
    else if (anomalyPhase_ == AnomalyPhase::Active) timeScale *= (anomalyType_ == AnomalyType::Wormhole) ? 1.45f : (singularityBossActive_ ? 1.38f : 1.30f);

    effSpeed_ = speed_ * timeScale; dist_ += effSpeed_ * dt;
    // v7.0 Odyssey Sector Progression & Split-Gate Route Choice
    sectorDist_ += effSpeed_ * dt;
    sectorProgress_ = std::clamp(sectorDist_ / kSectorLength, 0.0f, 1.0f);
    if (!splitGateSpawnedForSector_ && sectorProgress_ >= 0.86f && anomalyPhase_ == AnomalyPhase::None) {
        splitGateSpawnedForSector_ = true;
        splitGateActive_ = true;
        splitGateZ_ = -92.0f;
        events |= kSplitGateSpawn;
    }
    if (splitGateActive_) {
        splitGateZ_ += effSpeed_ * dt;
        if (splitGateZ_ >= 0.0f) {
            splitGateActive_ = false;
            splitGateZ_ = -120.0f;
            if (lane_ == 0) {
                // Left Gate: High-Risk Warp Shortcut (2x Score, +40% Surge, +250 pts)
                bonusScore_ += 250;
                doubleTimer_ = std::max(doubleTimer_, 5.5f);
                overchargeTimer_ = std::max(overchargeTimer_, 6.0f);
                addSurgeCharge(0.40f, events);
                events |= kRouteRisk;
            } else {
                // Right/Center Gate: Aegis Repair Conduit (+1 Shield, +100 pts, brief invuln)
                shieldCharges_ = std::min(maxShieldCharges(), shieldCharges_ + 1);
                invulnTimer_ = std::max(invulnTimer_, 1.0f);
                for (Item& it : items_) if (it.kind == Kind::EnemyBolt) it.dead = true;
                bonusScore_ += 100;
                events |= kRouteSafe;
            }
            ++sectorsCleared_;
            sectorIndex_ = (sectorIndex_ + 1) % kSectorCount;
            sectorDist_ = 0.0f;
            sectorProgress_ = 0.0f;
            splitGateSpawnedForSector_ = false;
            events |= kSectorShift;
        }
    } else if (sectorDist_ >= kSectorLength * 1.15f) {
        ++sectorsCleared_;
        sectorIndex_ = (sectorIndex_ + 1) % kSectorCount;
        sectorDist_ = 0.0f;
        sectorProgress_ = 0.0f;
        splitGateSpawnedForSector_ = false;
        events |= kSectorShift;
    }
    tunnelScroll_ = std::fmod(tunnelScroll_ + effSpeed_ * dt, 4.0f);

    const float flipResponsiveness = (anomalyPhase_ == AnomalyPhase::Active && anomalyType_ == AnomalyType::BlackHole) ? 13.5f : (sectorIndex_ == 2 ? 14.5f : 17.5f);
    px_ += ((lane_ - 1) * kLane - px_) * std::min(1.0f, dt * 20.0f);
    py_ += ((surface_ ? kHeight - 0.4f : 0.4f) - py_) * std::min(1.0f, dt * flipResponsiveness);

    spawnTimer_ -= dt * timeScale;
    if (spawnTimer_ <= 0.0f) {
        spawnRow(kSpawnZ);
        spawnTimer_ = std::max((mode_ == GameMode::Hyper) ? 0.54f : 0.60f, 1.02f - t_ * 0.0055f);
    }

    const float magRadiusZ = -28.0f - magLvl_ * 4.5f, magPullSpeed = 12.0f + magLvl_ * 2.2f;
    const bool magnetActive = (magnetTimer_ > 0.0f || surgeTimer_ > 0.0f);

    if (fireCooldown_ > 0.0f) fireCooldown_ = std::max(0.0f, fireCooldown_ - dt);
    if (overchargeTimer_ > 0.0f) overchargeTimer_ = std::max(0.0f, overchargeTimer_ - dt);

    // 1. Flip-EMP Deflect: Vaporize nearby enemy bolts on gravity flip
    if (pendingEmpPulse_) {
        pendingEmpPulse_ = false;
        for (Item& it : items_) {
            if (!it.dead && it.kind == Kind::EnemyBolt && it.z > -9.5f && it.z < 2.0f && std::fabs(it.x - px_) < 3.0f) {
                it.dead = true; ++empDeflects_; ++combo_; maxCombo_ = std::max(maxCombo_, combo_); comboTimer_ = 3.3f;
                bonusScore_ += 150; addSurgeCharge(0.18f, events); events |= kEmpDeflect;
            }
        }
    }

    // 2. Active Dreadnought Boss lane barrage
    if (singularityBossActive_) {
        bossFireTimer_ -= dt;
        if (bossFireTimer_ <= 0.0f) {
            bossFireTimer_ = 1.65f;
            const float bx = (lane_ - 1) * kLane;
            const float by = surface_ ? kHeight - 0.8f : 0.8f;
            items_.push_back({nextId_++, Kind::EnemyBolt, bx, by, -68.0f, bx, 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, surface_, true, false, false});
        }
    }

    // 3. Auto-Lock Nose Cannon (zero extra buttons)
    int bestTargetIdx = -1;
    float bestTargetZ = -1e9f;
    for (std::size_t idx = 0; idx < items_.size(); ++idx) {
        const Item& it = items_[idx];
        if (it.dead || (!isEnemyKind(it.kind) && it.kind != Kind::BossCore)) continue;
        if (it.z < -68.0f || it.z > -4.0f) continue;
        if (it.surface == surface_ && std::fabs(it.x - px_) < 1.35f && it.z > bestTargetZ) {
            bestTargetZ = it.z; bestTargetIdx = static_cast<int>(idx);
        }
    }
    if (bestTargetIdx >= 0) {
        const Item& tgt = items_[static_cast<std::size_t>(bestTargetIdx)];
        const bool newLock = (lockTargetId_ != tgt.id);
        lockTargetId_ = tgt.id;
        lockTargetX_ = tgt.x; lockTargetY_ = tgt.y; lockTargetZ_ = tgt.z;
        const float lockRate = (overchargeTimer_ > 0.0f) ? 11.0f : 5.0f;
        const float prevProg = lockProgress_;
        lockProgress_ = std::min(1.0f, lockProgress_ + dt * lockRate);
        if (newLock || (prevProg < 0.35f && lockProgress_ >= 0.35f)) events |= kLockOn;
        if (lockProgress_ >= 1.0f && fireCooldown_ <= 0.0f) {
            fireCooldown_ = (overchargeTimer_ > 0.0f) ? 0.16f : 0.30f;
            lockProgress_ = 0.35f;
            items_.push_back({nextId_++, Kind::PlayerBolt, px_, py_, -1.0f, px_, 0.0f, 1.0f, 0.0f, 0.0f, 0.0f, surface_, true, false, false});
        }
    } else {
        lockTargetId_ = 0;
        lockProgress_ = std::max(0.0f, lockProgress_ - dt * 6.0f);
        lockTargetZ_ = -120.0f;
    }

    std::vector<Item> spawnedBolts;

    for (std::size_t idx = 0; idx < items_.size(); ++idx) {
        Item& it = items_[idx];
        if (it.dead) continue;
        if (it.kind == Kind::PlayerBolt) {
            it.z -= (effSpeed_ + 62.0f) * dt;
            if (it.z < -85.0f) { it.dead = true; continue; }
            for (Item& tgt : items_) {
                if (tgt.dead || (!isEnemyKind(tgt.kind) && tgt.kind != Kind::BossCore)) continue;
                if (std::fabs(tgt.z - it.z) < 2.2f && std::fabs(tgt.x - it.x) < 1.35f && std::fabs(tgt.y - it.y) < 1.35f) {
                    it.dead = true; tgt.dead = true;
                    if (tgt.kind == Kind::BossCore) {
                        ++bossCoresHit_; bonusScore_ += 250; addSurgeCharge(0.35f, events);
                        hitstopTimer_ = reducedMotion_ ? 0.0f : 0.025f; shake_ = reducedMotion_ ? 0.0f : 0.75f;
                        events |= kBossCoreHit;
                        if (singularityBossActive_ && bossCoresHit_ >= 3) {
                            ++bossesCleared_; ++blackHolesCleared_; bonusScore_ += 1500; orbs_ += 50;
                            addSurgeCharge(1.0f, events); singularityBossActive_ = false;
                            anomalyPhase_ = AnomalyPhase::Eject; anomalyTimer_ = 0.45f;
                            portalGateOpen_ = 0.0f; portalGateZ_ = -120.0f; invulnTimer_ = std::max(invulnTimer_, 1.2f);
                            events |= (kBossShattered | kAnomalyComplete);
                        }
                    } else {
                        ++enemiesDestroyed_; ++combo_; maxCombo_ = std::max(maxCombo_, combo_); comboTimer_ = 3.3f;
                        bonusScore_ += (tgt.kind == Kind::Interceptor ? 260 : 200);
                        if (tgt.kind == Kind::Interceptor) orbs_ += 3;
                        addSurgeCharge(0.18f, events);
                        hitstopTimer_ = reducedMotion_ ? 0.0f : 0.024f;
                        shake_ = reducedMotion_ ? 0.0f : 0.35f;
                        events |= kEnemyKill;
                    }
                    break;
                }
            }
            continue;
        }
        if (it.kind == Kind::EnemyBolt) {
            it.z += (effSpeed_ * 1.48f) * dt;
            it.scale = 1.0f;
            if (std::fabs(it.z) < 0.85f && std::fabs(it.x - px_) < 0.95f && std::fabs(it.y - py_) < 0.95f && invulnTimer_ <= 0.0f) {
                if (surgeTimer_ > 0.0f || dashTimer_ > 0.0f) {
                    it.dead = true; bonusScore_ += 100; events |= kEmpDeflect;
                } else if (shieldCharges_ > 0) {
                    --shieldCharges_; ++shieldSaves_; invulnTimer_ = 0.65f; it.dead = true;
                    shake_ = reducedMotion_ ? 0.0f : 0.75f; events |= kShieldBreak;
                } else {
                    alive_ = false; phase_ = Phase::GameOver; shake_ = reducedMotion_ ? 0.0f : 1.15f;
                    if (score() > bestScore_) { bestScore_ = score(); isNewBest_ = true; }
                    events |= kDied; break;
                }
            }
            continue;
        }
        it.z += effSpeed_ * dt; it.spawnAge += dt; it.scale = std::min(1.0f, 0.15f + it.spawnAge * 3.6f);
        if (it.kind == Kind::PhaseGate && it.z < -6.0f) it.active = std::sin(t_ * 4.5f + it.sweepPhase) > -0.15f;
        else if (it.kind == Kind::Sweeper) it.x = it.baseX + std::sin(t_ * 3.2f + it.sweepPhase) * 0.72f;
        else if (it.kind == Kind::LaserGate) { it.aux = std::clamp((it.z + 45.0f) / 30.0f, 0.0f, 1.0f); it.active = it.aux > 0.35f; }
        else if (it.kind == Kind::HunterDrone) {
            if (it.z < -26.0f) {
                it.x += (px_ - it.x) * std::min(1.0f, dt * 1.6f);
                it.aux = std::clamp((it.z + 60.0f) / 34.0f, 0.0f, 1.0f);
            } else {
                it.z += effSpeed_ * 0.22f * dt;
                it.aux = 1.0f;
            }
        } else if (it.kind == Kind::RailTurret) {
            if (it.z > -54.0f && it.z < -22.0f && it.aux < 2.0f) {
                it.aux += dt * 2.2f;
                if (it.aux >= 1.0f && it.aux < 2.0f) {
                    it.aux = 2.5f;
                    spawnedBolts.push_back({nextId_++, Kind::EnemyBolt, it.x, it.y, it.z + 1.2f, it.x, 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, it.surface, true, false, false});
                }
            }
        } else if (it.kind == Kind::Interceptor) {
            it.x = std::clamp(it.baseX + std::sin(t_ * 3.8f + it.sweepPhase) * 1.45f, -kLane, kLane);
            it.rotY = std::cos(t_ * 3.8f + it.sweepPhase) * 0.4f;
        }
        else if (it.kind != Kind::Block) { it.rotY += dt * 2.8f; if (it.kind == Kind::HyperRing) it.aux = std::fmod(t_ * 3.0f, 6.283185f); }
        if (it.dead) continue;

        if (magnetActive && (it.kind == Kind::Orb || it.kind == Kind::SurgeCell) && it.z > magRadiusZ && it.z < 1.5f) {
            const float pull = std::min(1.0f, dt * magPullSpeed);
            it.x += (px_ - it.x) * pull; it.y += (py_ - it.y) * pull;
        }
        const bool hazard = isHazardKind(it.kind);
        if (hazard && it.active && !it.grazed && it.z > 0.4f) {
            it.grazed = true;
            if (std::fabs(it.x - px_) < 2.15f && std::fabs(it.y - py_) < 1.85f) {
                ++nearMisses_; bonusScore_ += 25; addSurgeCharge(0.12f, events); events |= kNearMiss;
            }
        }
        if (std::fabs(it.z) > 1.15f) continue;

        if (hazard) {
            if (!it.active || invulnTimer_ > 0.0f) continue;
            const float y0 = it.surface ? kHeight - 1.6f : 0.0f, y1 = it.surface ? kHeight : 1.6f;
            const float hitHalfX = (it.kind == Kind::LaserGate) ? 1.06f : 1.00f;
            if (std::fabs(it.x - px_) < hitHalfX && py_ + 0.32f > y0 && py_ - 0.32f < y1 && std::fabs(it.z) < 0.72f) {
                if (surgeTimer_ > 0.0f || dashTimer_ > 0.0f) {
                    it.dead = true; bonusScore_ += (surgeTimer_ > 0.0f) ? 100 : 75;
                    hitstopTimer_ = reducedMotion_ ? 0.0f : 0.028f; shake_ = reducedMotion_ ? 0.0f : 0.45f;
                    events |= (kShieldBreak | kSmash);
                } else if (shieldCharges_ > 0) {
                    --shieldCharges_; ++shieldSaves_; invulnTimer_ = 0.65f; it.dead = true;
                    hitstopTimer_ = reducedMotion_ ? 0.0f : 0.045f; shake_ = reducedMotion_ ? 0.0f : 0.85f;
                    events |= kShieldBreak;
                } else {
                    alive_ = false; phase_ = Phase::GameOver; shake_ = reducedMotion_ ? 0.0f : 1.15f;
                    if (score() > bestScore_) { bestScore_ = score(); isNewBest_ = true; }
                    events |= kDied; break;
                }
            }
        } else if (std::fabs(it.x - px_) < 1.25f && std::fabs(it.y - py_) < 1.25f && std::fabs(it.z) < 1.05f) {
            it.dead = true;
            const int scoreMult = (doubleTimer_ > 0.0f ? 2 : 1) * (surgeTimer_ > 0.0f ? 2 : 1);
            if (it.kind == Kind::Orb) { ++orbs_; ++combo_; maxCombo_ = std::max(maxCombo_, combo_); comboTimer_ = 3.3f; bonusScore_ += 50 * std::min(6, 1 + combo_ / 3) * scoreMult; addSurgeCharge(0.08f, events); events |= kOrb; }
            else if (it.kind == Kind::HyperRing) { ++ringsPassed_; combo_ += 2; maxCombo_ = std::max(maxCombo_, combo_); comboTimer_ = 3.5f; bonusScore_ += 150 * scoreMult; addSurgeCharge(0.25f, events); events |= kHyperRing; }
            else if (it.kind == Kind::SurgeCell) { bonusScore_ += 120 * scoreMult; addSurgeCharge(0.45f, events); events |= kSurgePickup; }
            else if (it.kind == Kind::Shield) { shieldCharges_ = std::min(maxShieldCharges(), shieldCharges_ + 1); bonusScore_ += 100; events |= kShieldPickup; }
            else if (it.kind == Kind::SlowMo) { slowTimer_ = 4.5f + slowLvl_ * 0.8f; bonusScore_ += 100; events |= kSlowMoPickup; }
            else if (it.kind == Kind::Magnet) { magnetTimer_ = 6.5f + magLvl_ * 1.0f; bonusScore_ += 100; events |= kMagnetPickup; }
            else if (it.kind == Kind::PhaseDash) { dashTimer_ = 2.5f; bonusScore_ += 150; events |= kDashPickup; }
            else if (it.kind == Kind::DoubleScore) { doubleTimer_ = 8.0f; bonusScore_ += 120; events |= kDoublePickup; }
            else if (it.kind == Kind::BossCore) {
                ++bossCoresHit_;
                bonusScore_ += 250 * scoreMult;
                addSurgeCharge(0.35f, events);
                shake_ = reducedMotion_ ? 0.0f : 0.75f;
                events |= kBossCoreHit;
                if (singularityBossActive_ && bossCoresHit_ >= 3) {
                    ++bossesCleared_; ++blackHolesCleared_;
                    bonusScore_ += 1500; orbs_ += 50;
                    addSurgeCharge(1.0f, events);
                    singularityBossActive_ = false;
                    anomalyPhase_ = AnomalyPhase::Eject;
                    anomalyTimer_ = 0.45f;
                    portalGateOpen_ = 0.0f; portalGateZ_ = -120.0f;
                    invulnTimer_ = std::max(invulnTimer_, 1.2f);
                    events |= (kBossShattered | kAnomalyComplete);
                }
            }
        }
    }

    for (const Item& b : spawnedBolts) items_.push_back(b);
    compactItems();
    if (score() > bestScore_) { bestScore_ = score(); isNewBest_ = true; }
    const int milestone = score() / 850;
    if (milestone > lastMilestone_) { lastMilestone_ = milestone; events |= kBiomeShift; }
    const unsigned prevAch = achMask_; evaluateAchievements();
    if (achMask_ != prevAch) events |= kAchievement;

    updateGhost(dt); updateBiomeAndCamera(dt, flowSpeed()); packHudState();
    return events;
}

int Game::packItems() {
    packedItems_.clear(); packedItems_.reserve(items_.size() * kItemStride);
    for (const Item& it : items_) {
        packedItems_.insert(packedItems_.end(), {
            static_cast<float>(it.id), static_cast<float>(static_cast<int>(it.kind)),
            it.x, it.y, it.z, it.rotY, it.scale, it.active ? 1.0f : 0.0f, it.aux, static_cast<float>(it.surface)
        });
    }
    return static_cast<int>(items_.size());
}

int Game::packFxEvents() {
    for (int i = 0; i < fxCount_; ++i) {
        const int o = i * kFxStride; const FxEvent& e = fxQueue_[i];
        packedFx_[o] = static_cast<float>(e.type); packedFx_[o + 1] = e.x; packedFx_[o + 2] = e.y;
        packedFx_[o + 3] = e.z; packedFx_[o + 4] = e.colorHint; packedFx_[o + 5] = e.intensity;
    }
    return fxCount_;
}

int Game::packHudState() {
    const float slowCap = 4.5f + slowLvl_ * 0.8f, magCap = 6.5f + magLvl_ * 1.0f, surgeCap = 4.0f + surgeLvl_ * 0.6f;
    packedHud_[0] = static_cast<float>(phase_); packedHud_[1] = static_cast<float>(score()); packedHud_[2] = static_cast<float>(bestScore_);
    packedHud_[3] = static_cast<float>(orbs_); packedHud_[4] = effSpeed_; packedHud_[5] = effSpeed_ / 14.5f;
    packedHud_[6] = static_cast<float>(combo_); packedHud_[7] = comboTimer_ / 3.3f; packedHud_[8] = shieldCharges_ > 0 ? 1.0f : 0.0f;
    packedHud_[9] = slowTimer_; packedHud_[10] = std::min(1.0f, slowTimer_ / slowCap); packedHud_[11] = magnetTimer_; packedHud_[12] = std::min(1.0f, magnetTimer_ / magCap);
    packedHud_[13] = px_; packedHud_[14] = py_; packedHud_[15] = camRoll_; packedHud_[16] = camBank_; packedHud_[17] = camFov_;
    packedHud_[18] = shake_; packedHud_[19] = flipSquash_; packedHud_[20] = tunnelScroll_;
    packedHud_[21] = static_cast<float>(biomeIndex_); packedHud_[22] = biomeBlend_; packedHud_[23] = countdownTimer_;
    packedHud_[24] = dashTimer_; packedHud_[25] = std::min(1.0f, dashTimer_ / 2.5f); packedHud_[26] = doubleTimer_; packedHud_[27] = std::min(1.0f, doubleTimer_ / 8.0f);
    packedHud_[28] = ghostActive_ ? 1.0f : 0.0f; packedHud_[29] = ghostX_; packedHud_[30] = ghostY_; packedHud_[31] = ghostRoll_;
    packedHud_[32] = surgeMeter_; packedHud_[33] = surgeTimer_; packedHud_[34] = std::min(1.0f, surgeTimer_ / surgeCap);
    packedHud_[35] = static_cast<float>(shieldCharges_); packedHud_[36] = static_cast<float>(maxShieldCharges()); packedHud_[37] = invulnTimer_;
    packedHud_[38] = dynamicResScale_; packedHud_[39] = static_cast<float>(recommendedTier_); packedHud_[40] = avgFrameMs_;
    packedHud_[41] = static_cast<float>(ringsPassed_); packedHud_[42] = static_cast<float>(mode_); packedHud_[43] = dist_;
    packedHud_[44] = static_cast<float>(anomalyType_); packedHud_[45] = static_cast<float>(anomalyPhase_);
    packedHud_[46] = (anomalyPhase_ == AnomalyPhase::Active) ? std::clamp(anomalyTimer_ / std::max(0.1f, anomalyDuration_), 0.0f, 1.0f) : 0.0f;
    packedHud_[47] = tunnelRoundness_; packedHud_[48] = tunnelBendX_; packedHud_[49] = tunnelBendY_; packedHud_[50] = tunnelTwist_;
    packedHud_[51] = portalGateZ_; packedHud_[52] = portalGateOpen_; packedHud_[53] = warpIntensity_;
    packedHud_[54] = bloomScale_; packedHud_[55] = thermalLoad_; packedHud_[56] = singularityBossActive_ ? 1.0f : 0.0f; packedHud_[57] = static_cast<float>(gauntletType_);
    packedHud_[58] = static_cast<float>(sectorIndex_);
    packedHud_[59] = sectorProgress_;
    packedHud_[60] = splitGateActive_ ? 1.0f : 0.0f;
    packedHud_[61] = splitGateZ_;
    packedHud_[62] = static_cast<float>(bossCoresHit_);
    packedHud_[63] = lockProgress_;
    packedHud_[64] = lockTargetX_;
    packedHud_[65] = lockTargetY_;
    packedHud_[66] = lockTargetZ_;
    packedHud_[67] = overchargeTimer_;
    return kHudStateCount;
}

}  // namespace qgs
