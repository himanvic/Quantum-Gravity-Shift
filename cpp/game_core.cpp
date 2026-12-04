#include "game_core.hpp"
#include <algorithm>
#include <cmath>

namespace qgs {

void Game::reset(std::uint32_t seed) {
    rng_.seed(seed); items_.clear(); packedItems_.clear();
    t_ = dist_ = spawnTimer_ = px_ = 0.0f; py_ = 0.4f; speed_ = effSpeed_ = 14.5f;
    slowTimer_ = magnetTimer_ = dashTimer_ = doubleTimer_ = comboTimer_ = 0.0f;
    countdownTimer_ = hitstopTimer_ = 0.0f; shake_ = flipSquash_ = tunnelScroll_ = 0.0f;
    camRoll_ = 0.0f; camRollVel_ = 0.0f; camBank_ = 0.0f; camFov_ = portrait_ ? 82.0f : 72.0f;
    biomeBlend_ = 0.0f; biomeIndex_ = 0; lastMilestone_ = 0;
    bufferedAction_ = ActNone; bufferTimer_ = 0.0f;
    orbs_ = bonusScore_ = combo_ = nearMisses_ = shieldSaves_ = flipsCount_ = 0;
    newlyUnlocked_ = 0; nextId_ = 1; lane_ = safeLane_ = 1; surface_ = safeSurface_ = 0;
    alive_ = true; hasShield_ = false; isNewBest_ = false;
    ghostCursor_ = 0; ghostX_ = 0.0f; ghostY_ = 0.4f; ghostRoll_ = 0.0f;
    ghostActive_ = !ghostSamples_.empty();
    spawnRow(-45.0f); packHudState();
}

void Game::startRun(std::uint32_t seed, bool withCountdown) {
    const int savedBest = bestScore_, sLvl = shieldLvl_, slLvl = slowLvl_, mLvl = magLvl_;
    reset(seed);
    bestScore_ = savedBest; shieldLvl_ = sLvl; slowLvl_ = slLvl; magLvl_ = mLvl;
    if (withCountdown) { phase_ = Phase::Countdown; countdownTimer_ = 1.35f; }
    else { phase_ = Phase::Playing; }
    packHudState();
}

void Game::pause() { if (phase_ == Phase::Playing || phase_ == Phase::Countdown) { phase_ = Phase::Paused; packHudState(); } }
void Game::resume() { if (phase_ == Phase::Paused) { phase_ = Phase::Playing; packHudState(); } }
void Game::enterMenu() { phase_ = Phase::Menu; packHudState(); }

int Game::score() const {
    const float mult = (doubleTimer_ > 0.0f) ? 2.0f : 1.0f;
    return static_cast<int>((dist_ / 2.0f) * mult) + bonusScore_;
}

void Game::setBestScore(int best) { bestScore_ = std::max(0, best); }
void Game::setUpgrades(int shieldLvl, int slowLvl, int magLvl) {
    shieldLvl_ = std::clamp(shieldLvl, 0, 5); slowLvl_ = std::clamp(slowLvl, 0, 5); magLvl_ = std::clamp(magLvl, 0, 5);
}
void Game::setQualityTier(int tier) { recommendedTier_ = std::clamp(tier, 0, 3); }
void Game::setControlMode(int mode) { controlMode_ = (mode == 1) ? 1 : 0; }
void Game::setSwipeThreshold(float px) { swipeThreshold_ = std::clamp(px, 18.0f, 90.0f); }
void Game::setReducedMotion(bool enabled) {
    reducedMotion_ = enabled;
    if (reducedMotion_) { shake_ = 0.0f; camBank_ = 0.0f; camRollVel_ = 0.0f; camRoll_ = surface_ ? 3.14159265f : 0.0f; }
}
void Game::setPortrait(bool portrait) { portrait_ = portrait; }
void Game::recordFrameTelemetry(float frameMs) {
    if (frameMs <= 0.0f || frameMs > 250.0f) return;
    avgFrameMs_ += (frameMs - avgFrameMs_) * 0.08f;
    if (avgFrameMs_ > 24.0f && recommendedTier_ > 0) { --recommendedTier_; avgFrameMs_ = 16.6f; }
    else if (avgFrameMs_ < 11.5f && recommendedTier_ < 2) { ++recommendedTier_; avgFrameMs_ = 16.6f; }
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
    ghostCursor_ = 0; ghostActive_ = true;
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
void Game::applyImmediateAction(int act) {
    if (act == ActFlip) flip(); else if (act == ActLeft) move(-1); else if (act == ActRight) move(1);
    else if (act == ActSurfFloor) setSurface(0); else if (act == ActSurfCeil) setSurface(1);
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
    surface_ = 1 - surface_; ++flipsCount_; flipSquash_ = reducedMotion_ ? 0.0f : 1.0f; return true;
}
bool Game::setSurface(int surface) { const int target = surface ? 1 : 0; return target != surface_ && flip(); }
bool Game::move(int dir) {
    if (!alive_ || phase_ != Phase::Playing) return false;
    const int next = std::clamp(lane_ + dir, 0, 2);
    if (next == lane_) return false;
    lane_ = next; flipSquash_ = reducedMotion_ ? 0.0f : 0.55f; return true;
}

void Game::runAutopilot() {
    float rowZ = -1e9f;
    for (const auto& it : items_)
        if (!it.dead && it.active && (it.kind == Kind::Block || it.kind == Kind::PhaseGate || it.kind == Kind::Sweeper) && it.z < 1.2f && it.z > rowZ)
            rowZ = it.z;
    if (rowZ < -1e8f) return;
    bool taken[3][2] = {};
    for (const auto& it : items_)
        if (!it.dead && it.active && (it.kind == Kind::Block || it.kind == Kind::PhaseGate || it.kind == Kind::Sweeper) && std::fabs(it.z - rowZ) < 0.01f)
            taken[std::clamp(static_cast<int>(std::lround(it.x / kLane)) + 1, 0, 2)][it.surface ? 1 : 0] = true;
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
    std::vector<Cell> options = {{safeLane_, 1 - safeSurface_}, {safeLane_, safeSurface_}};
    if (safeLane_ > 0) options.push_back({safeLane_ - 1, safeSurface_});
    if (safeLane_ < 2) options.push_back({safeLane_ + 1, safeSurface_});
    const Cell safe = options[std::uniform_int_distribution<std::size_t>(0, options.size() - 1)(rng_)];
    safeLane_ = safe[0]; safeSurface_ = safe[1];

    std::vector<Cell> cells;
    for (int l = 0; l < 3; ++l) for (int s = 0; s < 2; ++s)
        if (l != safeLane_ || s != safeSurface_) cells.push_back({l, s});
    std::shuffle(cells.begin(), cells.end(), rng_);

    const int blocks = std::min(4, 2 + static_cast<int>(t_ / 16.0f));
    for (int i = 0; i < blocks; ++i) {
        const float y = cells[i][1] ? kHeight - 0.8f : 0.8f, bx = (cells[i][0] - 1) * kLane;
        Kind k = Kind::Block; float phaseVal = std::uniform_real_distribution<float>(0.0f, 6.28f)(rng_);
        if (t_ > 10.0f && i == 0 && std::uniform_real_distribution<float>(0.0f, 1.0f)(rng_) < 0.25f) k = Kind::Sweeper;
        else if (t_ > 7.0f && i == blocks - 1 && std::uniform_real_distribution<float>(0.0f, 1.0f)(rng_) < 0.28f) k = Kind::PhaseGate;
        items_.push_back({nextId_++, k, bx, y, z, bx, 0.0f, 0.1f, 0.0f, phaseVal, cells[i][1], true, false, false});
    }

    const float roll = std::uniform_real_distribution<float>(0.0f, 1.0f)(rng_);
    const float pickupY = safeSurface_ ? kHeight - 0.7f : 0.7f, pickupX = (safeLane_ - 1) * kLane;
    if (roll < 0.50f) {
        items_.push_back({nextId_++, Kind::Orb, pickupX, pickupY, z, pickupX, 0.0f, 0.1f, 0.0f, 0.0f, safeSurface_, true, false, false});
    } else if (roll < 0.68f && t_ > 3.0f) {
        const int pType = std::uniform_int_distribution<int>(0, 4)(rng_);
        Kind pKind = Kind::Shield;
        if (pType == 1) pKind = Kind::SlowMo;
        else if (pType == 2) pKind = Kind::Magnet;
        else if (pType == 3) pKind = Kind::PhaseDash;
        else if (pType == 4) pKind = Kind::DoubleScore;
        items_.push_back({nextId_++, pKind, pickupX, pickupY, z, pickupX, 0.0f, 0.1f, 0.0f, 0.0f, safeSurface_, true, false, false});
    }
}

float Game::flowSpeed() const {
    if (phase_ == Phase::Playing || phase_ == Phase::Countdown) return effSpeed_;
    if (phase_ == Phase::Menu) return 9.5f;
    if (phase_ == Phase::GameOver) return effSpeed_ * 0.15f;
    return 0.0f;
}

void Game::updateBiomeAndCamera(float dt, float flow) {
    const float kPi = 3.14159265f, targetRoll = surface_ ? kPi : 0.0f;
    if (reducedMotion_) { camRoll_ = targetRoll; camRollVel_ = 0.0f; camBank_ = 0.0f; shake_ = 0.0f; }
    else {
        const float accel = 120.0f * (targetRoll - camRoll_) - 22.0f * camRollVel_;
        camRollVel_ += accel * dt; camRoll_ += camRollVel_ * dt;
        camBank_ += (-px_ * 0.032f - camBank_) * std::min(1.0f, dt * 10.0f);
        shake_ = std::max(0.0f, shake_ - dt * 1.9f);
    }
    const float baseFov = portrait_ ? 82.0f : 72.0f;
    const float targetFov = baseFov + (slowTimer_ > 0.0f ? -6.5f : 0.0f) + (dashTimer_ > 0.0f ? 8.0f : 0.0f) + (flow - 14.5f) * 0.45f;
    camFov_ += (targetFov - camFov_) * std::min(1.0f, dt * 4.2f);
    const int nextBiome = (score() / 900) % 4;
    if (nextBiome != biomeIndex_) { biomeIndex_ = nextBiome; biomeBlend_ = 0.0f; }
    else biomeBlend_ = std::min(1.0f, biomeBlend_ + dt * 0.8f);
}

void Game::updateGhost(float dt) {
    if (!ghostActive_ || ghostSamples_.empty()) return;
    while (ghostCursor_ + 1 < ghostSamples_.size() && ghostSamples_[ghostCursor_ + 1].t <= t_) ++ghostCursor_;
    if (ghostCursor_ + 1 < ghostSamples_.size()) {
        const auto& a = ghostSamples_[ghostCursor_], & b = ghostSamples_[ghostCursor_ + 1];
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
    if (nearMisses_ >= 5) grant(AchNearMiss5);
    if (score() >= 1000) grant(AchScore1000);
    if (score() >= 5000) grant(AchScore5000);
    if (shieldSaves_ >= 1) grant(AchShieldSave);
    newlyUnlocked_ |= unlocked;
}

unsigned Game::step(float dt) {
    unsigned events = 0; newlyUnlocked_ = 0;
    if (phase_ != Phase::Countdown && bufferTimer_ > 0.0f) {
        bufferTimer_ = std::max(0.0f, bufferTimer_ - dt);
        if (bufferTimer_ == 0.0f) bufferedAction_ = ActNone;
    }
    if (phase_ == Phase::Paused) { packHudState(); return 0; }
    if (phase_ == Phase::Countdown) {
        countdownTimer_ -= dt; const float flow = flowSpeed();
        tunnelScroll_ = std::fmod(tunnelScroll_ + flow * dt, 4.0f);
        updateBiomeAndCamera(dt, flow);
        if (countdownTimer_ <= 0.0f) { countdownTimer_ = 0.0f; phase_ = Phase::Playing; consumeBufferedInput(); }
        packHudState(); return 0;
    }
    if (phase_ == Phase::Menu) {
        if (!alive_ || t_ > 55.0f) reset(static_cast<std::uint32_t>(t_ * 1000.0f) + 101u);
        phase_ = Phase::Menu; t_ += dt; speed_ = effSpeed_ = 12.0f; dist_ += effSpeed_ * dt;
        px_ += ((lane_ - 1) * kLane - px_) * std::min(1.0f, dt * 16.0f);
        py_ += ((surface_ ? kHeight - 0.4f : 0.4f) - py_) * std::min(1.0f, dt * 14.0f);
        spawnTimer_ -= dt;
        if (spawnTimer_ <= 0.0f) { spawnRow(kSpawnZ); spawnTimer_ = 0.95f; }
        runAutopilot();
        for (Item& it : items_) {
            it.z += effSpeed_ * dt; it.spawnAge += dt; it.scale = std::min(1.0f, 0.15f + it.spawnAge * 3.5f);
            if (it.kind == Kind::PhaseGate) it.active = std::sin(t_ * 4.5f + it.sweepPhase) > -0.15f;
            else if (it.kind == Kind::Sweeper) it.x = it.baseX + std::sin(t_ * 3.2f + it.sweepPhase) * 0.75f;
            else if (it.kind != Kind::Block) it.rotY += dt * 2.8f;
        }
        items_.erase(std::remove_if(items_.begin(), items_.end(), [](const Item& i) { return i.dead || i.z > 10.0f; }), items_.end());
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

    consumeBufferedInput(); t_ += dt;
    if (slowTimer_ > 0.0f) slowTimer_ = std::max(0.0f, slowTimer_ - dt);
    if (magnetTimer_ > 0.0f) magnetTimer_ = std::max(0.0f, magnetTimer_ - dt);
    if (dashTimer_ > 0.0f) dashTimer_ = std::max(0.0f, dashTimer_ - dt);
    if (doubleTimer_ > 0.0f) doubleTimer_ = std::max(0.0f, doubleTimer_ - dt);
    if (comboTimer_ > 0.0f) { comboTimer_ = std::max(0.0f, comboTimer_ - dt); if (comboTimer_ == 0.0f) combo_ = 0; }
    if (flipSquash_ > 0.0f) flipSquash_ = std::max(0.0f, flipSquash_ - dt * 6.5f);

    speed_ = std::min(34.0f, 14.5f + t_ * 0.32f);
    float timeScale = 1.0f;
    if (dashTimer_ > 0.0f) timeScale = 1.75f; else if (slowTimer_ > 0.0f) timeScale = 0.56f;
    effSpeed_ = speed_ * timeScale; dist_ += effSpeed_ * dt;
    tunnelScroll_ = std::fmod(tunnelScroll_ + effSpeed_ * dt, 4.0f);

    px_ += ((lane_ - 1) * kLane - px_) * std::min(1.0f, dt * 18.0f);
    py_ += ((surface_ ? kHeight - 0.4f : 0.4f) - py_) * std::min(1.0f, dt * 15.0f);

    spawnTimer_ -= dt * timeScale;
    if (spawnTimer_ <= 0.0f) { spawnRow(kSpawnZ); spawnTimer_ = std::max(0.60f, 1.02f - t_ * 0.0055f); }

    const float magRadiusZ = -26.0f - magLvl_ * 4.0f, magPullSpeed = 11.5f + magLvl_ * 2.0f;
    for (Item& it : items_) {
        it.z += effSpeed_ * dt; it.spawnAge += dt; it.scale = std::min(1.0f, 0.15f + it.spawnAge * 3.5f);
        if (it.kind == Kind::PhaseGate) it.active = std::sin(t_ * 4.5f + it.sweepPhase) > -0.15f;
        else if (it.kind == Kind::Sweeper) it.x = it.baseX + std::sin(t_ * 3.2f + it.sweepPhase) * 0.75f;
        else if (it.kind != Kind::Block) it.rotY += dt * 2.8f;
        if (it.dead) continue;
        if (magnetTimer_ > 0.0f && it.kind == Kind::Orb && it.z > magRadiusZ && it.z < 1.5f) {
            const float pull = std::min(1.0f, dt * magPullSpeed);
            it.x += (px_ - it.x) * pull; it.y += (py_ - it.y) * pull;
        }
        const bool isHazard = (it.kind == Kind::Block || it.kind == Kind::PhaseGate || it.kind == Kind::Sweeper);
        if (isHazard && it.active && !it.grazed && it.z > 0.4f) {
            it.grazed = true;
            if (std::fabs(it.x - px_) < 2.15f && std::fabs(it.y - py_) < 1.85f) { ++nearMisses_; bonusScore_ += 25; events |= kNearMiss; }
        }
        if (std::fabs(it.z) > 1.1f) continue;
        if (isHazard) {
            if (!it.active) continue;
            const float y0 = it.surface ? kHeight - 1.6f : 0.0f, y1 = it.surface ? kHeight : 1.6f;
            if (std::fabs(it.x - px_) < 1.02f && py_ + 0.32f > y0 && py_ - 0.32f < y1 && std::fabs(it.z) < 0.72f) {
                if (dashTimer_ > 0.0f) {
                    it.dead = true; bonusScore_ += 75; hitstopTimer_ = reducedMotion_ ? 0.0f : 0.03f; events |= kShieldBreak;
                } else if (hasShield_) {
                    hasShield_ = false; ++shieldSaves_; it.dead = true;
                    hitstopTimer_ = reducedMotion_ ? 0.0f : 0.045f; shake_ = reducedMotion_ ? 0.0f : 0.85f; events |= kShieldBreak;
                } else {
                    alive_ = false; phase_ = Phase::GameOver; shake_ = reducedMotion_ ? 0.0f : 1.1f;
                    if (score() > bestScore_) { bestScore_ = score(); isNewBest_ = true; }
                    events |= kDied; break;
                }
            }
        } else if (std::fabs(it.x - px_) < 1.22f && std::fabs(it.y - py_) < 1.22f && std::fabs(it.z) < 1.0f) {
            it.dead = true;
            if (it.kind == Kind::Orb) {
                ++orbs_; ++combo_; comboTimer_ = 3.2f;
                bonusScore_ += 50 * std::min(5, 1 + combo_ / 3) * (doubleTimer_ > 0.0f ? 2 : 1);
                events |= kOrb;
            } else if (it.kind == Kind::Shield) { hasShield_ = true; bonusScore_ += 100; events |= kShieldPickup; }
            else if (it.kind == Kind::SlowMo) { slowTimer_ = 4.5f + slowLvl_ * 0.8f; bonusScore_ += 100; events |= kSlowMoPickup; }
            else if (it.kind == Kind::Magnet) { magnetTimer_ = 6.5f + magLvl_ * 1.0f; bonusScore_ += 100; events |= kMagnetPickup; }
            else if (it.kind == Kind::PhaseDash) { dashTimer_ = 2.4f; bonusScore_ += 150; events |= kDashPickup; }
            else if (it.kind == Kind::DoubleScore) { doubleTimer_ = 8.0f; bonusScore_ += 120; events |= kDoublePickup; }
        }
    }
    items_.erase(std::remove_if(items_.begin(), items_.end(), [](const Item& i) { return i.dead || i.z > 10.0f; }), items_.end());
    if (score() > bestScore_) { bestScore_ = score(); isNewBest_ = true; }
    const int milestone = score() / 500;
    if (milestone > lastMilestone_) { lastMilestone_ = milestone; events |= kBiomeShift; }
    const unsigned prevAch = achMask_; evaluateAchievements();
    if (achMask_ != prevAch) events |= kAchievement;
    updateGhost(dt); updateBiomeAndCamera(dt, flowSpeed()); packHudState();
    return events;
}

int Game::packItems() {
    packedItems_.clear(); packedItems_.reserve(items_.size() * kItemStride);
    for (const Item& it : items_)
        packedItems_.insert(packedItems_.end(), { static_cast<float>(it.id), static_cast<float>(static_cast<int>(it.kind)), it.x, it.y, it.z, it.rotY, it.scale, it.active ? 1.0f : 0.0f });
    return static_cast<int>(items_.size());
}

int Game::packHudState() {
    const float slowCap = 4.5f + slowLvl_ * 0.8f, magCap = 6.5f + magLvl_ * 1.0f;
    packedHud_[0] = static_cast<float>(phase_); packedHud_[1] = static_cast<float>(score());
    packedHud_[2] = static_cast<float>(bestScore_); packedHud_[3] = static_cast<float>(orbs_);
    packedHud_[4] = effSpeed_; packedHud_[5] = speed_ / 14.5f;
    packedHud_[6] = static_cast<float>(combo_); packedHud_[7] = comboTimer_ / 3.2f;
    packedHud_[8] = hasShield_ ? 1.0f : 0.0f; packedHud_[9] = slowTimer_;
    packedHud_[10] = std::min(1.0f, slowTimer_ / slowCap); packedHud_[11] = magnetTimer_;
    packedHud_[12] = std::min(1.0f, magnetTimer_ / magCap); packedHud_[13] = px_;
    packedHud_[14] = py_; packedHud_[15] = camRoll_; packedHud_[16] = camBank_;
    packedHud_[17] = camFov_; packedHud_[18] = shake_; packedHud_[19] = flipSquash_;
    packedHud_[20] = tunnelScroll_; packedHud_[21] = static_cast<float>(biomeIndex_);
    packedHud_[22] = biomeBlend_; packedHud_[23] = countdownTimer_;
    packedHud_[24] = dashTimer_; packedHud_[25] = std::min(1.0f, dashTimer_ / 2.4f);
    packedHud_[26] = doubleTimer_; packedHud_[27] = std::min(1.0f, doubleTimer_ / 8.0f);
    packedHud_[28] = ghostActive_ ? 1.0f : 0.0f; packedHud_[29] = ghostX_;
    packedHud_[30] = ghostY_; packedHud_[31] = ghostRoll_;
    return kHudStateCount;
}
}  // namespace qgs
