#include "game_core.hpp"
#include <algorithm>
#include <cmath>

namespace qgs {

Game::Game(std::uint32_t seed) {
    items_.reserve(160);
    packedItems_.reserve(160 * kItemStride);
    reset(seed);
}

int Game::maxShieldCharges() const {
    if (shieldLvl_ >= 4) return 3;
    if (shieldLvl_ >= 2) return 2;
    return 1;
}

float Game::computeBaseFov() const {
    const float clamped = std::clamp(viewportAspect_, 0.45f, 2.40f);
    if (clamped < 1.0f) return 86.0f - (clamped - 0.45f) * 14.5f;
    return 75.5f - (clamped - 1.0f) * 6.5f;
}

void Game::reset(std::uint32_t seed) {
    rng_.seed(seed);
    items_.clear();
    packedItems_.clear();
    fxCount_ = 0;
    t_ = dist_ = spawnTimer_ = px_ = 0.0f;
    py_ = 0.4f;
    const float baseSpd = (mode_ == GameMode::Hyper) ? 18.8f : (mode_ == GameMode::Zen ? 12.8f : 14.5f);
    speed_ = effSpeed_ = baseSpd;
    slowTimer_ = magnetTimer_ = dashTimer_ = doubleTimer_ = comboTimer_ = 0.0f;
    surgeMeter_ = 0.0f;
    surgeTimer_ = 0.0f;
    invulnTimer_ = 0.0f;
    zenShieldRegen_ = 0.0f;
    countdownTimer_ = hitstopTimer_ = 0.0f;
    shake_ = flipSquash_ = tunnelScroll_ = 0.0f;
    camRoll_ = camRollVel_ = camBank_ = 0.0f;
    camFov_ = computeBaseFov();
    biomeBlend_ = 0.0f;
    biomeIndex_ = 0;
    lastMilestone_ = 0;
    sectorsVisitedMask_ = 1;
    bufferedAction_ = ActNone;
    bufferTimer_ = 0.0f;
    orbs_ = bonusScore_ = combo_ = maxCombo_ = nearMisses_ = shieldSaves_ = flipsCount_ = 0;
    ringsPassed_ = surgeCount_ = 0;
    newlyUnlocked_ = 0;
    nextId_ = 1;
    lane_ = safeLane_ = 1;
    surface_ = safeSurface_ = 0;
    alive_ = true;
    isNewBest_ = false;
    surgeWasReady_ = false;
    shieldCharges_ = (mode_ == GameMode::Zen || shieldLvl_ >= 1) ? 1 : 0;
    ghostCursor_ = 0;
    ghostX_ = 0.0f;
    ghostY_ = 0.4f;
    ghostRoll_ = 0.0f;
    ghostActive_ = !ghostSamples_.empty();
    spawnRow(-48.0f);
    packHudState();
}

void Game::startRun(std::uint32_t seed, bool withCountdown) {
    const int savedBest = bestScore_;
    const int sLvl = shieldLvl_, slLvl = slowLvl_, mLvl = magLvl_, suLvl = surgeLvl_;
    const GameMode savedMode = mode_;
    reset(seed);
    bestScore_ = savedBest;
    shieldLvl_ = sLvl;
    slowLvl_ = slLvl;
    magLvl_ = mLvl;
    surgeLvl_ = suLvl;
    mode_ = savedMode;
    shieldCharges_ = (mode_ == GameMode::Zen || shieldLvl_ >= 1) ? 1 : 0;
    if (withCountdown) {
        phase_ = Phase::Countdown;
        countdownTimer_ = 1.35f;
    } else {
        phase_ = Phase::Playing;
    }
    packHudState();
}

void Game::pause() {
    if (phase_ == Phase::Playing || phase_ == Phase::Countdown) {
        phase_ = Phase::Paused;
        packHudState();
    }
}

void Game::resume() {
    if (phase_ == Phase::Paused) {
        phase_ = Phase::Playing;
        packHudState();
    }
}

void Game::enterMenu() {
    phase_ = Phase::Menu;
    packHudState();
}

int Game::score() const {
    float mult = (doubleTimer_ > 0.0f) ? 2.0f : 1.0f;
    if (surgeTimer_ > 0.0f) mult *= 1.5f;
    if (mode_ == GameMode::Hyper) mult *= 1.5f;
    return static_cast<int>((dist_ * 0.5f) * mult) + bonusScore_;
}

void Game::setBestScore(int best) { bestScore_ = std::max(0, best); }

void Game::setUpgrades(int shieldLvl, int slowLvl, int magLvl, int surgeLvl) {
    shieldLvl_ = std::clamp(shieldLvl, 0, 5);
    slowLvl_ = std::clamp(slowLvl, 0, 5);
    magLvl_ = std::clamp(magLvl, 0, 5);
    surgeLvl_ = std::clamp(surgeLvl, 0, 5);
}

void Game::setGameMode(int mode) {
    mode_ = static_cast<GameMode>(std::clamp(mode, 0, 3));
}

void Game::setQualityTier(int tier) { recommendedTier_ = std::clamp(tier, 0, 3); }
void Game::setAutoQuality(bool enabled) { autoQuality_ = enabled; if (!enabled) dynamicResScale_ = 1.0f; }
void Game::setControlMode(int mode) { controlMode_ = std::clamp(mode, 0, 2); }
void Game::setSwipeThreshold(float px) { swipeThreshold_ = std::clamp(px, 16.0f, 96.0f); }

void Game::setReducedMotion(bool enabled) {
    reducedMotion_ = enabled;
    if (reducedMotion_) {
        shake_ = 0.0f;
        camBank_ = 0.0f;
        camRollVel_ = 0.0f;
        camRoll_ = surface_ ? 3.14159265f : 0.0f;
    }
}

void Game::setPortrait(bool portrait) { portrait_ = portrait; }

void Game::setViewportAspect(float aspect) {
    if (aspect > 0.2f && aspect < 5.0f) {
        viewportAspect_ = aspect;
        portrait_ = aspect < 1.0f;
    }
}

void Game::recordFrameTelemetry(float frameMs) {
    if (frameMs <= 0.0f || frameMs > 250.0f) return;
    avgFrameMs_ += (frameMs - avgFrameMs_) * 0.08f;
    if (!autoQuality_) return;

    if (avgFrameMs_ > 19.8f) {
        ++perfBadFrames_;
        perfGoodFrames_ = 0;
        if (perfBadFrames_ >= 24) {
            perfBadFrames_ = 0;
            if (dynamicResScale_ > 0.68f) {
                dynamicResScale_ = std::max(0.65f, dynamicResScale_ - 0.10f);
            } else if (recommendedTier_ > 0) {
                --recommendedTier_;
                dynamicResScale_ = 0.90f;
            }
            avgFrameMs_ = 16.6f;
        }
    } else if (avgFrameMs_ < 12.5f) {
        ++perfGoodFrames_;
        perfBadFrames_ = 0;
        if (perfGoodFrames_ >= 90) {
            perfGoodFrames_ = 0;
            if (dynamicResScale_ < 0.99f) {
                dynamicResScale_ = std::min(1.0f, dynamicResScale_ + 0.05f);
            } else if (recommendedTier_ < 2) {
                ++recommendedTier_;
            }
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
    ghostSamples_.reserve(static_cast<std::size_t>(count));
    for (int i = 0; i < count; ++i) {
        const int base = i * 4;
        ghostSamples_.push_back({data[base], data[base + 1], data[base + 2], data[base + 3]});
    }
    ghostCursor_ = 0;
    ghostActive_ = true;
}

void Game::pushFx(int type, float x, float y, float z, float colorHint, float intensity) {
    if (fxCount_ >= kMaxFxEvents) return;
    fxQueue_[fxCount_++] = {type, x, y, z, colorHint, intensity};
}

void Game::addSurgeCharge(float amount, unsigned& events) {
    if (surgeTimer_ > 0.0f) return;
    const float bonus = 1.0f + surgeLvl_ * 0.12f;
    surgeMeter_ = std::min(1.0f, surgeMeter_ + amount * bonus);
    if (surgeMeter_ >= 1.0f && !surgeWasReady_) {
        surgeWasReady_ = true;
        events |= kSurgeReady;
    }
}

void Game::queueFlip() {
    if (!alive_ || (phase_ != Phase::Playing && phase_ != Phase::Countdown)) return;
    if (phase_ == Phase::Playing && bufferTimer_ <= 0.0f && flip()) return;
    bufferedAction_ = ActFlip;
    bufferTimer_ = 0.15f;
}

void Game::queueMove(int dir) {
    if (!alive_ || (phase_ != Phase::Playing && phase_ != Phase::Countdown)) return;
    if (phase_ == Phase::Playing && bufferTimer_ <= 0.0f && move(dir)) return;
    bufferedAction_ = (dir < 0) ? ActLeft : ActRight;
    bufferTimer_ = 0.15f;
}

void Game::queueSetSurface(int surface) {
    if (!alive_ || (phase_ != Phase::Playing && phase_ != Phase::Countdown)) return;
    const int target = surface ? 1 : 0;
    if (phase_ == Phase::Playing && bufferTimer_ <= 0.0f && setSurface(target)) return;
    bufferedAction_ = (target != 0) ? ActSurfCeil : ActSurfFloor;
    bufferTimer_ = 0.15f;
}

void Game::queueSurge() {
    if (!alive_ || phase_ != Phase::Playing) return;
    if (activateSurge()) return;
    bufferedAction_ = ActSurge;
    bufferTimer_ = 0.15f;
}

void Game::applyImmediateAction(int act) {
    if (act == ActFlip) flip();
    else if (act == ActLeft) move(-1);
    else if (act == ActRight) move(1);
    else if (act == ActSurfFloor) setSurface(0);
    else if (act == ActSurfCeil) setSurface(1);
    else if (act == ActSurge) activateSurge();
}

void Game::consumeBufferedInput() {
    if (bufferTimer_ > 0.0f && bufferedAction_ != ActNone) {
        const int act = bufferedAction_;
        bufferedAction_ = ActNone;
        bufferTimer_ = 0.0f;
        if (phase_ == Phase::Playing) applyImmediateAction(act);
        else { bufferedAction_ = act; bufferTimer_ = 0.15f; }
    }
}

bool Game::flip() {
    if (!alive_ || phase_ != Phase::Playing) return false;
    surface_ = 1 - surface_;
    ++flipsCount_;
    flipSquash_ = reducedMotion_ ? 0.0f : 1.0f;
    return true;
}

bool Game::setSurface(int surface) {
    const int target = surface ? 1 : 0;
    return target != surface_ && flip();
}

bool Game::move(int dir) {
    if (!alive_ || phase_ != Phase::Playing) return false;
    const int next = std::clamp(lane_ + dir, 0, 2);
    if (next == lane_) return false;
    lane_ = next;
    flipSquash_ = reducedMotion_ ? 0.0f : 0.55f;
    return true;
}

bool Game::activateSurge() {
    if (!alive_ || phase_ != Phase::Playing || surgeTimer_ > 0.0f || surgeMeter_ < 1.0f) return false;
    surgeMeter_ = 0.0f;
    surgeWasReady_ = false;
    surgeTimer_ = 4.0f + surgeLvl_ * 0.6f;
    ++surgeCount_;
    bonusScore_ += 200;
    shake_ = reducedMotion_ ? 0.0f : 0.75f;
    pushFx(FxShockwave, px_, py_, 0.0f, 5.0f, 1.4f);
    return true;
}

void Game::compactItems() {
    std::size_t i = 0;
    while (i < items_.size()) {
        if (items_[i].dead || items_[i].z > 11.0f) {
            items_[i] = items_.back();
            items_.pop_back();
        } else {
            ++i;
        }
    }
}

void Game::runAutopilot() {
    float rowZ = -1e9f;
    for (const auto& it : items_) {
        if (!it.dead && it.active && isHazardKind(it.kind) && it.z < 1.2f && it.z > rowZ) {
            rowZ = it.z;
        }
    }
    if (rowZ < -1e8f) return;
    bool taken[3][2] = {};
    for (const auto& it : items_) {
        if (!it.dead && it.active && isHazardKind(it.kind) && std::fabs(it.z - rowZ) < 0.02f) {
            const int l = std::clamp(static_cast<int>(std::lround(it.baseX / kLane)) + 1, 0, 2);
            taken[l][it.surface ? 1 : 0] = true;
        }
    }
    int bestL = lane_, bestS = surface_, bestCost = 99;
    for (int l = 0; l < 3; ++l) {
        for (int s = 0; s < 2; ++s) {
            if (!taken[l][s]) {
                const int cost = std::abs(l - lane_) + (s != surface_);
                if (cost < bestCost) { bestCost = cost; bestL = l; bestS = s; }
            }
        }
    }
    setSurface(bestS);
    if (bestL != lane_) move(bestL > lane_ ? 1 : -1);
}

void Game::spawnRow(float z) {
    using Cell = std::array<int, 2>;
    std::vector<Cell> options = {{safeLane_, 1 - safeSurface_}, {safeLane_, safeSurface_}};
    if (safeLane_ > 0) options.push_back({safeLane_ - 1, safeSurface_});
    if (safeLane_ < 2) options.push_back({safeLane_ + 1, safeSurface_});
    const Cell safe = options[std::uniform_int_distribution<std::size_t>(0, options.size() - 1)(rng_)];
    safeLane_ = safe[0];
    safeSurface_ = safe[1];

    std::vector<Cell> cells;
    cells.reserve(5);
    for (int l = 0; l < 3; ++l) {
        for (int s = 0; s < 2; ++s) {
            if (l != safeLane_ || s != safeSurface_) cells.push_back({l, s});
        }
    }
    std::shuffle(cells.begin(), cells.end(), rng_);

    const int maxBlocks = (mode_ == GameMode::Zen) ? 3 : 4;
    const int blocks = std::min(maxBlocks, 2 + static_cast<int>(t_ / 15.0f));
    std::uniform_real_distribution<float> u01(0.0f, 1.0f);
    std::uniform_real_distribution<float> uPhase(0.0f, 6.283185f);

    for (int i = 0; i < blocks; ++i) {
        const float y = cells[i][1] ? kHeight - 0.8f : 0.8f;
        const float bx = (cells[i][0] - 1) * kLane;
        Kind k = Kind::Block;
        const float phaseVal = uPhase(rng_);
        const float r = u01(rng_);
        if (t_ > 12.0f && i == 0 && r < 0.24f) k = Kind::Sweeper;
        else if (t_ > 8.0f && i == blocks - 1 && r < 0.28f) k = Kind::PhaseGate;
        else if (t_ > 15.0f && i == 1 && r < 0.22f) k = Kind::LaserGate;
        items_.push_back({nextId_++, k, bx, y, z, bx, 0.0f, 0.1f, 0.0f, phaseVal, 0.0f, cells[i][1], true, false, false});
    }

    const float roll = u01(rng_);
    const float pickupY = safeSurface_ ? kHeight - 0.7f : 0.7f;
    const float pickupX = (safeLane_ - 1) * kLane;

    if (roll < 0.44f) {
        items_.push_back({nextId_++, Kind::Orb, pickupX, pickupY, z, pickupX, 0.0f, 0.1f, 0.0f, 0.0f, 0.0f, safeSurface_, true, false, false});
    } else if (roll < 0.56f && t_ > 5.0f) {
        items_.push_back({nextId_++, Kind::HyperRing, pickupX, pickupY, z, pickupX, 0.0f, 0.1f, 0.0f, 0.0f, 0.0f, safeSurface_, true, false, false});
    } else if (roll < 0.74f && t_ > 2.5f) {
        const int pType = std::uniform_int_distribution<int>(0, 5)(rng_);
        Kind pKind = Kind::Shield;
        if (pType == 1) pKind = Kind::SlowMo;
        else if (pType == 2) pKind = Kind::Magnet;
        else if (pType == 3) pKind = Kind::PhaseDash;
        else if (pType == 4) pKind = Kind::DoubleScore;
        else if (pType == 5) pKind = Kind::SurgeCell;
        items_.push_back({nextId_++, pKind, pickupX, pickupY, z, pickupX, 0.0f, 0.1f, 0.0f, 0.0f, 0.0f, safeSurface_, true, false, false});
    }
}

float Game::flowSpeed() const {
    if (phase_ == Phase::Playing || phase_ == Phase::Countdown) return effSpeed_;
    if (phase_ == Phase::Menu) return 10.5f;
    if (phase_ == Phase::GameOver) return effSpeed_ * 0.15f;
    return 0.0f;
}

void Game::updateBiomeAndCamera(float dt, float flow) {
    constexpr float kPi = 3.14159265f;
    const float targetRoll = surface_ ? kPi : 0.0f;
    if (reducedMotion_) {
        camRoll_ = targetRoll;
        camRollVel_ = 0.0f;
        camBank_ = 0.0f;
        shake_ = 0.0f;
    } else {
        const float accel = 135.0f * (targetRoll - camRoll_) - 23.0f * camRollVel_;
        camRollVel_ += accel * dt;
        camRoll_ += camRollVel_ * dt;
        camBank_ += (-px_ * 0.034f - camBank_) * std::min(1.0f, dt * 11.0f);
        shake_ = std::max(0.0f, shake_ - dt * 2.0f);
    }

    const float baseFov = computeBaseFov();
    const float targetFov = baseFov
        + (slowTimer_ > 0.0f ? -6.5f : 0.0f)
        + (dashTimer_ > 0.0f ? 8.5f : 0.0f)
        + (surgeTimer_ > 0.0f ? 10.5f : 0.0f)
        + (flow - 14.5f) * 0.42f;
    camFov_ += (targetFov - camFov_) * std::min(1.0f, dt * 4.5f);

    const int nextBiome = (score() / 850) % kBiomeCount;
    if (nextBiome != biomeIndex_) {
        biomeIndex_ = nextBiome;
        biomeBlend_ = 0.0f;
        sectorsVisitedMask_ |= (1 << biomeIndex_);
    } else {
        biomeBlend_ = std::min(1.0f, biomeBlend_ + dt * 0.85f);
    }
}

void Game::updateGhost(float dt) {
    if (!ghostActive_ || ghostSamples_.empty()) return;
    while (ghostCursor_ + 1 < ghostSamples_.size() && ghostSamples_[ghostCursor_ + 1].t <= t_) {
        ++ghostCursor_;
    }
    if (ghostCursor_ + 1 < ghostSamples_.size()) {
        const auto& a = ghostSamples_[ghostCursor_];
        const auto& b = ghostSamples_[ghostCursor_ + 1];
        const float u = std::clamp((t_ - a.t) / std::max(0.0001f, b.t - a.t), 0.0f, 1.0f);
        ghostX_ = a.x + (b.x - a.x) * u;
        ghostY_ = a.y + (b.y - a.y) * u;
        ghostRoll_ = a.roll + (b.roll - a.roll) * u;
    } else {
        const auto& last = ghostSamples_.back();
        ghostX_ = last.x;
        ghostY_ = last.y;
        ghostRoll_ = last.roll;
        if (t_ > last.t + dt) ghostActive_ = false;
    }
}

void Game::evaluateAchievements() {
    unsigned unlocked = 0;
    auto grant = [&](unsigned flag) {
        if (!(achMask_ & flag)) { achMask_ |= flag; unlocked |= flag; }
    };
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
    if (mode_ == GameMode::Hyper && score() >= 2000) grant(AchHyperMode2k);
    if (sectorsVisitedMask_ == ((1 << kBiomeCount) - 1)) grant(AchSectorMaster);
    newlyUnlocked_ |= unlocked;
}

unsigned Game::step(float dt) {
    unsigned events = 0;
    newlyUnlocked_ = 0;
    fxCount_ = 0;

    if (phase_ != Phase::Countdown && bufferTimer_ > 0.0f) {
        bufferTimer_ = std::max(0.0f, bufferTimer_ - dt);
        if (bufferTimer_ == 0.0f) bufferedAction_ = ActNone;
    }
    if (phase_ == Phase::Paused) { packHudState(); return 0; }

    if (phase_ == Phase::Countdown) {
        countdownTimer_ -= dt;
        const float flow = flowSpeed();
        tunnelScroll_ = std::fmod(tunnelScroll_ + flow * dt, 4.0f);
        updateBiomeAndCamera(dt, flow);
        if (countdownTimer_ <= 0.0f) {
            countdownTimer_ = 0.0f;
            phase_ = Phase::Playing;
            consumeBufferedInput();
        }
        packHudState();
        return 0;
    }

    if (phase_ == Phase::Menu) {
        if (!alive_ || t_ > 55.0f) reset(static_cast<std::uint32_t>(t_ * 1000.0f) + 101u);
        phase_ = Phase::Menu;
        t_ += dt;
        speed_ = effSpeed_ = 12.5f;
        dist_ += effSpeed_ * dt;
        px_ += ((lane_ - 1) * kLane - px_) * std::min(1.0f, dt * 16.0f);
        py_ += ((surface_ ? kHeight - 0.4f : 0.4f) - py_) * std::min(1.0f, dt * 14.0f);
        spawnTimer_ -= dt;
        if (spawnTimer_ <= 0.0f) { spawnRow(kSpawnZ); spawnTimer_ = 0.92f; }
        runAutopilot();
        for (Item& it : items_) {
            it.z += effSpeed_ * dt;
            it.spawnAge += dt;
            it.scale = std::min(1.0f, 0.15f + it.spawnAge * 3.6f);
            if (it.kind == Kind::PhaseGate) it.active = std::sin(t_ * 4.5f + it.sweepPhase) > -0.15f;
            else if (it.kind == Kind::Sweeper) it.x = it.baseX + std::sin(t_ * 3.2f + it.sweepPhase) * 0.72f;
            else if (it.kind == Kind::LaserGate) {
                it.aux = std::clamp((it.z - (-45.0f)) / 30.0f, 0.0f, 1.0f);
                it.active = it.aux > 0.35f;
            } else if (it.kind != Kind::Block) {
                it.rotY += dt * 2.8f;
            }
        }
        compactItems();
        tunnelScroll_ = std::fmod(tunnelScroll_ + flowSpeed() * dt, 4.0f);
        updateBiomeAndCamera(dt, flowSpeed());
        packHudState();
        return 0;
    }

    if (phase_ == Phase::GameOver) {
        tunnelScroll_ = std::fmod(tunnelScroll_ + flowSpeed() * dt, 4.0f);
        updateBiomeAndCamera(dt, flowSpeed());
        packHudState();
        return 0;
    }

    if (hitstopTimer_ > 0.0f) {
        hitstopTimer_ = std::max(0.0f, hitstopTimer_ - dt);
        updateBiomeAndCamera(dt, flowSpeed());
        packHudState();
        return 0;
    }

    const int prevSurgeCount = surgeCount_;
    consumeBufferedInput();
    if (surgeCount_ > prevSurgeCount) events |= kSurgeStart;

    t_ += dt;
    if (slowTimer_ > 0.0f) slowTimer_ = std::max(0.0f, slowTimer_ - dt);
    if (magnetTimer_ > 0.0f) magnetTimer_ = std::max(0.0f, magnetTimer_ - dt);
    if (dashTimer_ > 0.0f) dashTimer_ = std::max(0.0f, dashTimer_ - dt);
    if (doubleTimer_ > 0.0f) doubleTimer_ = std::max(0.0f, doubleTimer_ - dt);
    if (surgeTimer_ > 0.0f) surgeTimer_ = std::max(0.0f, surgeTimer_ - dt);
    if (invulnTimer_ > 0.0f) invulnTimer_ = std::max(0.0f, invulnTimer_ - dt);
    if (comboTimer_ > 0.0f) {
        comboTimer_ = std::max(0.0f, comboTimer_ - dt);
        if (comboTimer_ == 0.0f) combo_ = 0;
    }
    if (flipSquash_ > 0.0f) flipSquash_ = std::max(0.0f, flipSquash_ - dt * 6.5f);

    if (mode_ == GameMode::Zen && shieldCharges_ < maxShieldCharges()) {
        zenShieldRegen_ += dt;
        if (zenShieldRegen_ >= 8.0f) {
            zenShieldRegen_ = 0.0f;
            ++shieldCharges_;
            events |= kShieldPickup;
        }
    }

    const float maxSpd = (mode_ == GameMode::Hyper) ? 40.0f : (mode_ == GameMode::Zen ? 26.0f : 35.0f);
    const float startSpd = (mode_ == GameMode::Hyper) ? 18.8f : (mode_ == GameMode::Zen ? 12.8f : 14.5f);
    const float accelRate = (mode_ == GameMode::Hyper) ? 0.42f : (mode_ == GameMode::Zen ? 0.22f : 0.33f);
    speed_ = std::min(maxSpd, startSpd + t_ * accelRate);

    float timeScale = 1.0f;
    if (surgeTimer_ > 0.0f) timeScale = 1.55f;
    else if (dashTimer_ > 0.0f) timeScale = 1.75f;
    else if (slowTimer_ > 0.0f) timeScale = 0.56f;

    effSpeed_ = speed_ * timeScale;
    dist_ += effSpeed_ * dt;
    tunnelScroll_ = std::fmod(tunnelScroll_ + effSpeed_ * dt, 4.0f);

    px_ += ((lane_ - 1) * kLane - px_) * std::min(1.0f, dt * 19.0f);
    py_ += ((surface_ ? kHeight - 0.4f : 0.4f) - py_) * std::min(1.0f, dt * 16.0f);

    spawnTimer_ -= dt * timeScale;
    if (spawnTimer_ <= 0.0f) {
        spawnRow(kSpawnZ);
        const float minGap = (mode_ == GameMode::Hyper) ? 0.54f : 0.60f;
        spawnTimer_ = std::max(minGap, 1.02f - t_ * 0.0055f);
    }

    const float magRadiusZ = -28.0f - magLvl_ * 4.5f;
    const float magPullSpeed = 12.0f + magLvl_ * 2.2f;
    const bool magnetActive = (magnetTimer_ > 0.0f || surgeTimer_ > 0.0f);

    for (Item& it : items_) {
        it.z += effSpeed_ * dt;
        it.spawnAge += dt;
        it.scale = std::min(1.0f, 0.15f + it.spawnAge * 3.6f);

        if (it.kind == Kind::PhaseGate) {
            it.active = std::sin(t_ * 4.5f + it.sweepPhase) > -0.15f;
        } else if (it.kind == Kind::Sweeper) {
            it.x = it.baseX + std::sin(t_ * 3.2f + it.sweepPhase) * 0.72f;
        } else if (it.kind == Kind::LaserGate) {
            it.aux = std::clamp((it.z - (-45.0f)) / 30.0f, 0.0f, 1.0f);
            it.active = it.aux > 0.35f;
        } else if (it.kind != Kind::Block) {
            it.rotY += dt * 2.8f;
            if (it.kind == Kind::HyperRing) it.aux = std::fmod(t_ * 3.0f, 6.283185f);
        }

        if (it.dead) continue;

        if (magnetActive && (it.kind == Kind::Orb || it.kind == Kind::SurgeCell) && it.z > magRadiusZ && it.z < 1.5f) {
            const float pull = std::min(1.0f, dt * magPullSpeed);
            it.x += (px_ - it.x) * pull;
            it.y += (py_ - it.y) * pull;
        }

        const bool hazard = isHazardKind(it.kind);
        if (hazard && it.active && !it.grazed && it.z > 0.4f) {
            it.grazed = true;
            if (std::fabs(it.x - px_) < 2.15f && std::fabs(it.y - py_) < 1.85f) {
                ++nearMisses_;
                bonusScore_ += 25;
                addSurgeCharge(0.12f, events);
                pushFx(FxNearMiss, px_, py_, 0.0f, 2.0f, 0.8f);
                events |= kNearMiss;
            }
        }

        if (std::fabs(it.z) > 1.15f) continue;

        if (hazard) {
            if (!it.active || invulnTimer_ > 0.0f) continue;
            const float y0 = it.surface ? kHeight - 1.6f : 0.0f;
            const float y1 = it.surface ? kHeight : 1.6f;
            const float hitHalfX = (it.kind == Kind::LaserGate) ? 1.06f : 1.00f;
            if (std::fabs(it.x - px_) < hitHalfX && py_ + 0.32f > y0 && py_ - 0.32f < y1 && std::fabs(it.z) < 0.72f) {
                if (surgeTimer_ > 0.0f || dashTimer_ > 0.0f) {
                    it.dead = true;
                    bonusScore_ += (surgeTimer_ > 0.0f) ? 100 : 75;
                    hitstopTimer_ = reducedMotion_ ? 0.0f : 0.028f;
                    shake_ = reducedMotion_ ? 0.0f : 0.45f;
                    pushFx(FxSmash, it.x, it.y, 0.0f, 4.0f, 1.2f);
                    events |= (kShieldBreak | kSmash);
                } else if (shieldCharges_ > 0) {
                    --shieldCharges_;
                    ++shieldSaves_;
                    invulnTimer_ = 0.65f;
                    it.dead = true;
                    hitstopTimer_ = reducedMotion_ ? 0.0f : 0.045f;
                    shake_ = reducedMotion_ ? 0.0f : 0.85f;
                    pushFx(FxShockwave, px_, py_, 0.0f, 1.0f, 1.1f);
                    events |= kShieldBreak;
                } else {
                    alive_ = false;
                    phase_ = Phase::GameOver;
                    shake_ = reducedMotion_ ? 0.0f : 1.15f;
                    if (score() > bestScore_) { bestScore_ = score(); isNewBest_ = true; }
                    pushFx(FxBurst, px_, py_, 0.0f, 3.0f, 1.6f);
                    events |= kDied;
                    break;
                }
            }
        } else if (std::fabs(it.x - px_) < 1.25f && std::fabs(it.y - py_) < 1.25f && std::fabs(it.z) < 1.05f) {
            it.dead = true;
            const int scoreMult = (doubleTimer_ > 0.0f ? 2 : 1) * (surgeTimer_ > 0.0f ? 2 : 1);
            if (it.kind == Kind::Orb) {
                ++orbs_;
                ++combo_;
                maxCombo_ = std::max(maxCombo_, combo_);
                comboTimer_ = 3.3f;
                bonusScore_ += 50 * std::min(6, 1 + combo_ / 3) * scoreMult;
                addSurgeCharge(0.08f, events);
                pushFx(FxBurst, it.x, it.y, 0.0f, 2.0f, 0.7f);
                events |= kOrb;
            } else if (it.kind == Kind::HyperRing) {
                ++ringsPassed_;
                combo_ += 2;
                maxCombo_ = std::max(maxCombo_, combo_);
                comboTimer_ = 3.5f;
                bonusScore_ += 150 * scoreMult;
                addSurgeCharge(0.25f, events);
                pushFx(FxRingPass, it.x, it.y, 0.0f, 5.0f, 1.1f);
                events |= kHyperRing;
            } else if (it.kind == Kind::SurgeCell) {
                bonusScore_ += 120 * scoreMult;
                addSurgeCharge(0.45f, events);
                pushFx(FxBurst, it.x, it.y, 0.0f, 5.0f, 1.0f);
                events |= kSurgePickup;
            } else if (it.kind == Kind::Shield) {
                shieldCharges_ = std::min(maxShieldCharges(), shieldCharges_ + 1);
                bonusScore_ += 100;
                events |= kShieldPickup;
            } else if (it.kind == Kind::SlowMo) {
                slowTimer_ = 4.5f + slowLvl_ * 0.8f;
                bonusScore_ += 100;
                events |= kSlowMoPickup;
            } else if (it.kind == Kind::Magnet) {
                magnetTimer_ = 6.5f + magLvl_ * 1.0f;
                bonusScore_ += 100;
                events |= kMagnetPickup;
            } else if (it.kind == Kind::PhaseDash) {
                dashTimer_ = 2.5f;
                bonusScore_ += 150;
                events |= kDashPickup;
            } else if (it.kind == Kind::DoubleScore) {
                doubleTimer_ = 8.0f;
                bonusScore_ += 120;
                events |= kDoublePickup;
            }
        }
    }

    compactItems();

    if (score() > bestScore_) { bestScore_ = score(); isNewBest_ = true; }
    const int milestone = score() / 850;
    if (milestone > lastMilestone_) { lastMilestone_ = milestone; events |= kBiomeShift; }

    const unsigned prevAch = achMask_;
    evaluateAchievements();
    if (achMask_ != prevAch) events |= kAchievement;

    updateGhost(dt);
    updateBiomeAndCamera(dt, flowSpeed());
    packHudState();
    return events;
}

int Game::packItems() {
    packedItems_.clear();
    packedItems_.reserve(items_.size() * kItemStride);
    for (const Item& it : items_) {
        packedItems_.insert(packedItems_.end(), {
            static_cast<float>(it.id),
            static_cast<float>(static_cast<int>(it.kind)),
            it.x, it.y, it.z, it.rotY, it.scale,
            it.active ? 1.0f : 0.0f,
            it.aux,
            static_cast<float>(it.surface)
        });
    }
    return static_cast<int>(items_.size());
}

int Game::packFxEvents() {
    for (int i = 0; i < fxCount_; ++i) {
        const int o = i * kFxStride;
        const FxEvent& e = fxQueue_[i];
        packedFx_[o + 0] = static_cast<float>(e.type);
        packedFx_[o + 1] = e.x;
        packedFx_[o + 2] = e.y;
        packedFx_[o + 3] = e.z;
        packedFx_[o + 4] = e.colorHint;
        packedFx_[o + 5] = e.intensity;
    }
    return fxCount_;
}

int Game::packHudState() {
    const float slowCap = 4.5f + slowLvl_ * 0.8f;
    const float magCap = 6.5f + magLvl_ * 1.0f;
    const float surgeCap = 4.0f + surgeLvl_ * 0.6f;
    packedHud_[0]  = static_cast<float>(phase_);
    packedHud_[1]  = static_cast<float>(score());
    packedHud_[2]  = static_cast<float>(bestScore_);
    packedHud_[3]  = static_cast<float>(orbs_);
    packedHud_[4]  = effSpeed_;
    packedHud_[5]  = speed_ / 14.5f;
    packedHud_[6]  = static_cast<float>(combo_);
    packedHud_[7]  = comboTimer_ / 3.3f;
    packedHud_[8]  = shieldCharges_ > 0 ? 1.0f : 0.0f;
    packedHud_[9]  = slowTimer_;
    packedHud_[10] = std::min(1.0f, slowTimer_ / slowCap);
    packedHud_[11] = magnetTimer_;
    packedHud_[12] = std::min(1.0f, magnetTimer_ / magCap);
    packedHud_[13] = px_;
    packedHud_[14] = py_;
    packedHud_[15] = camRoll_;
    packedHud_[16] = camBank_;
    packedHud_[17] = camFov_;
    packedHud_[18] = shake_;
    packedHud_[19] = flipSquash_;
    packedHud_[20] = tunnelScroll_;
    packedHud_[21] = static_cast<float>(biomeIndex_);
    packedHud_[22] = biomeBlend_;
    packedHud_[23] = countdownTimer_;
    packedHud_[24] = dashTimer_;
    packedHud_[25] = std::min(1.0f, dashTimer_ / 2.5f);
    packedHud_[26] = doubleTimer_;
    packedHud_[27] = std::min(1.0f, doubleTimer_ / 8.0f);
    packedHud_[28] = ghostActive_ ? 1.0f : 0.0f;
    packedHud_[29] = ghostX_;
    packedHud_[30] = ghostY_;
    packedHud_[31] = ghostRoll_;
    // v2.0 Extended HUD & Telemetry slots
    packedHud_[32] = surgeMeter_;
    packedHud_[33] = surgeTimer_;
    packedHud_[34] = std::min(1.0f, surgeTimer_ / surgeCap);
    packedHud_[35] = static_cast<float>(shieldCharges_);
    packedHud_[36] = static_cast<float>(maxShieldCharges());
    packedHud_[37] = invulnTimer_;
    packedHud_[38] = dynamicResScale_;
    packedHud_[39] = static_cast<float>(recommendedTier_);
    packedHud_[40] = avgFrameMs_;
    packedHud_[41] = static_cast<float>(ringsPassed_);
    packedHud_[42] = static_cast<float>(mode_);
    packedHud_[43] = dist_;
    return kHudStateCount;
}

}  // namespace qgs
