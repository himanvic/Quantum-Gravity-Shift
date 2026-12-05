#pragma once
#include <array>
#include <cstdint>
#include <random>
#include <vector>

namespace qgs {

constexpr float kLane = 2.0f;
constexpr float kHeight = 4.0f;
constexpr float kSpawnZ = -96.0f;
constexpr int kItemStride = 10;
constexpr int kHudStateCount = 68;
constexpr int kSectorCount = 4;
constexpr float kSectorLength = 650.0f;
constexpr int kFxStride = 6;
constexpr int kMaxFxEvents = 64;
constexpr int kBiomeCount = 6;

constexpr int kMaxParticles = 800;
constexpr int kMaxStreaks = 224;
constexpr int kMaxDebris = 64;
constexpr int kMaxInstPerType = 140;
constexpr int kMaxReplayEvents = 512;

enum class Kind : int {
    Block = 0, Orb = 1, Shield = 2, SlowMo = 3, Magnet = 4,
    PhaseGate = 5, Sweeper = 6, PhaseDash = 7, DoubleScore = 8,
    LaserGate = 9, HyperRing = 10, SurgeCell = 11, BossCore = 12,
    HunterDrone = 13, RailTurret = 14, Interceptor = 15, EnemyBolt = 16, PlayerBolt = 17
};

enum class Phase : int { Menu = 0, Playing = 1, Paused = 2, GameOver = 3, Countdown = 4 };
enum class GameMode : int { Endless = 0, Daily = 1, Hyper = 2, Zen = 3 };
enum class AnomalyType : int { None = 0, Wormhole = 1, BlackHole = 2 };
enum class AnomalyPhase : int { None = 0, Telegraph = 1, Active = 2, Eject = 3 };
enum class GauntletType : int { None = 0, LaserSlalom = 1, OrbHelix = 2, DoubleFlipCorridor = 3 };

enum Event : unsigned {
    kOrb              = 1u << 2,
    kDied             = 1u << 3,
    kShieldPickup     = 1u << 4,
    kShieldBreak      = 1u << 5,
    kSlowMoPickup     = 1u << 6,
    kMagnetPickup     = 1u << 7,
    kNearMiss         = 1u << 8,
    kFlip             = 1u << 9,
    kLaneMove         = 1u << 10,
    kBiomeShift       = 1u << 11,
    kDashPickup       = 1u << 12,
    kDoublePickup     = 1u << 13,
    kAchievement      = 1u << 14,
    kSurgeReady       = 1u << 15,
    kSurgeStart       = 1u << 16,
    kHyperRing        = 1u << 17,
    kSurgePickup      = 1u << 18,
    kSmash            = 1u << 19,
    kAnomalyTelegraph = 1u << 20,
    kAnomalyEnter     = 1u << 21,
    kAnomalyComplete  = 1u << 22,
    kBossStart        = 1u << 23,
    kSectorShift      = 1u << 24,
    kSplitGateSpawn   = 1u << 25,
    kRouteRisk        = 1u << 26,
    kRouteSafe        = 1u << 27,
    kBossCoreHit      = 1u << 28,
    kBossShattered    = 1u << 29,
    kLockOn           = 1u << 30,
    kEnemyKill        = 1u << 0,
    kEmpDeflect       = 1u << 1
};

enum FxType : int { FxBurst = 1, FxShockwave = 2, FxRingPass = 3, FxSmash = 4, FxNearMiss = 5 };
enum BufferedAction : int { ActNone = 0, ActFlip = 1, ActLeft = 2, ActRight = 3, ActSurfFloor = 4, ActSurfCeil = 5, ActSurge = 6 };

enum ActionBit : std::uint8_t {
    BitFlip      = 1u << 0,
    BitLeft      = 1u << 1,
    BitRight     = 1u << 2,
    BitSurfFloor = 1u << 3,
    BitSurfCeil  = 1u << 4,
    BitSurge     = 1u << 5
};

enum AchievementFlag : unsigned {
    AchFirstOrb      = 1u << 0,
    AchStreak10      = 1u << 1,
    AchNearMiss5     = 1u << 2,
    AchScore1000     = 1u << 3,
    AchScore5000     = 1u << 4,
    AchShieldSave    = 1u << 5,
    AchStreak25      = 1u << 6,
    AchScore15000    = 1u << 7,
    AchFirstSurge    = 1u << 8,
    AchHyperRing5    = 1u << 9,
    AchWormholeClear = 1u << 10,
    AchBlackHoleClr  = 1u << 11
};

struct alignas(32) Item {
    int id = 0;
    Kind kind = Kind::Block;
    float x = 0.0f, y = 0.0f, z = 0.0f;
    float baseX = 0.0f, rotY = 0.0f, scale = 1.0f, spawnAge = 0.0f, sweepPhase = 0.0f;
    float aux = 0.0f;
    int surface = 0;
    bool active = true, dead = false, grazed = false;
};

struct GhostSample { float t, x, y, roll; };
struct ReplayEvent { std::uint32_t tick = 0; std::uint8_t mask = 0; };
struct FxEvent { int type = 0; float x = 0.0f, y = 0.0f, z = 0.0f; float colorHint = 0.0f, intensity = 1.0f; };

struct alignas(16) SoaParticles {
    alignas(16) float x[kMaxParticles]{};
    alignas(16) float y[kMaxParticles]{};
    alignas(16) float z[kMaxParticles]{};
    alignas(16) float vx[kMaxParticles]{};
    alignas(16) float vy[kMaxParticles]{};
    alignas(16) float vz[kMaxParticles]{};
    alignas(16) float r[kMaxParticles]{};
    alignas(16) float g[kMaxParticles]{};
    alignas(16) float b[kMaxParticles]{};
    alignas(16) float life[kMaxParticles]{};
    alignas(16) float posOut[kMaxParticles * 3]{};
    alignas(16) float colOut[kMaxParticles * 3]{};
    int cursor = 0;
};

struct alignas(16) SoaStreaks {
    alignas(16) float x[kMaxStreaks]{};
    alignas(16) float y[kMaxStreaks]{};
    alignas(16) float z[kMaxStreaks]{};
    alignas(16) float posOut[kMaxStreaks * 3]{};
};

struct alignas(16) SoaDebris {
    alignas(16) float x[kMaxDebris]{};
    alignas(16) float y[kMaxDebris]{};
    alignas(16) float z[kMaxDebris]{};
    alignas(16) float vx[kMaxDebris]{};
    alignas(16) float vy[kMaxDebris]{};
    alignas(16) float vz[kMaxDebris]{};
    alignas(16) float rx[kMaxDebris]{};
    alignas(16) float ry[kMaxDebris]{};
    alignas(16) float rz[kMaxDebris]{};
    alignas(16) float life[kMaxDebris]{};
    alignas(16) float matrices[kMaxDebris * 16]{};
    alignas(16) float colors[kMaxDebris * 3]{};
    int cursor = 0;
    bool colorDirty = false;
};

class Game {
public:
    explicit Game(std::uint32_t seed = 1);

    void reset(std::uint32_t seed);
    void startRun(std::uint32_t seed, bool withCountdown = false);
    void pause();
    void resume();
    void enterMenu();

    unsigned step(float dt);

    void queueFlip();
    void queueMove(int dir);
    void queueSetSurface(int surface);
    void queueSurge();

    bool flip();
    bool setSurface(int surface);
    bool move(int dir);
    bool activateSurge();

    void setBestScore(int best);
    void setUpgrades(int shieldLvl, int slowLvl, int magLvl, int surgeLvl = 0);
    void setGameMode(int mode);
    void setQualityTier(int tier);
    void setAutoQuality(bool enabled);
    void setControlMode(int mode);
    void setSwipeThreshold(float px);
    void setReducedMotion(bool enabled);
    void setPortrait(bool portrait);
    void setViewportAspect(float aspect);
    void recordFrameTelemetry(float frameMs);
    void triggerAnomalyForTest(int type);

    void clearGhost();
    void loadGhostFromPacked(const float* data, int count);
    void clearReplayLog();
    void loadReplayFromPacked(const std::uint32_t* ticks, const std::uint8_t* masks, int count);
    void setReplayPlayback(bool enabled);
    int recordedReplayCount() const { return static_cast<int>(recordedReplay_.size()); }
    int packRecordedReplay(std::uint32_t* ticksOut, std::uint8_t* masksOut, int cap) const;

    void emitParticle(float x, float y, float z, float vx, float vy, float vz, std::uint32_t hex);
    void burstParticles(float x, float y, float z, int count, std::uint32_t hex, float speed);
    void spawnShatter(float x, float y, float z, int count, std::uint32_t hex, float speed = 9.0f);
    void stepVfxSimd(float dt, float flow, bool blackHolePull, float warpInt, int activeParticles, int activeStreaks);

    void packInstancedMatrices(float bendX, float bendY);
    int instBlockCount() const { return instBlockCount_; }
    int instLaserCount() const { return instLaserCount_; }
    int instOrbCount() const { return instOrbCount_; }
    int instRingCount() const { return instRingCount_; }
    int instEnemyCount() const { return instEnemyCount_; }
    int instBoltCount() const { return instBoltCount_; }
    const float* instBlockMatrices() const { return blockMat_.data(); }
    const float* instBlockColors() const { return blockCol_.data(); }
    const float* instLaserMatrices() const { return laserMat_.data(); }
    const float* instLaserColors() const { return laserCol_.data(); }
    const float* instOrbMatrices() const { return orbMat_.data(); }
    const float* instOrbColors() const { return orbCol_.data(); }
    const float* instRingMatrices() const { return ringMat_.data(); }
    const float* instEnemyMatrices() const { return enemyMat_.data(); }
    const float* instEnemyColors() const { return enemyCol_.data(); }
    const float* instBoltMatrices() const { return boltMat_.data(); }
    const float* instBoltColors() const { return boltCol_.data(); }

    const float* particlePosData() const { return particles_.posOut; }
    const float* particleColData() const { return particles_.colOut; }
    const float* streakPosData() const { return streaks_.posOut; }
    const float* debrisMatrixData() const { return debris_.matrices; }
    const float* debrisColorData() const { return debris_.colors; }
    bool consumeDebrisColorDirty() { bool d = debris_.colorDirty; debris_.colorDirty = false; return d; }

    Phase phase() const { return phase_; }
    GameMode gameMode() const { return mode_; }
    AnomalyType anomalyType() const { return anomalyType_; }
    AnomalyPhase anomalyPhase() const { return anomalyPhase_; }
    GauntletType gauntletType() const { return gauntletType_; }
    bool singularityBossActive() const { return singularityBossActive_; }
    float tunnelRoundness() const { return tunnelRoundness_; }
    float tunnelBendX() const { return tunnelBendX_; }
    float tunnelBendY() const { return tunnelBendY_; }
    float tunnelTwist() const { return tunnelTwist_; }
    float portalGateZ() const { return portalGateZ_; }
    float portalGateOpen() const { return portalGateOpen_; }
    float warpIntensity() const { return warpIntensity_; }
    bool alive() const { return alive_; }
    float px() const { return px_; }
    float py() const { return py_; }
    float speed() const { return effSpeed_; }
    float flowSpeed() const;
    int surface() const { return surface_; }
    int lane() const { return lane_; }
    int orbs() const { return orbs_; }
    int combo() const { return combo_; }
    int maxCombo() const { return maxCombo_; }
    int nearMisses() const { return nearMisses_; }
    int shieldSaves() const { return shieldSaves_; }
    int flipsCount() const { return flipsCount_; }
    int ringsPassed() const { return ringsPassed_; }
    int surgeCount() const { return surgeCount_; }
    int wormholesCleared() const { return wormholesCleared_; }
    int blackHolesCleared() const { return blackHolesCleared_; }
    int bossesCleared() const { return bossesCleared_; }
    int bossCoresHit() const { return bossCoresHit_; }
    int enemiesDestroyed() const { return enemiesDestroyed_; }
    int empDeflects() const { return empDeflects_; }
    std::uint32_t tickCount() const { return tickCount_; }
    float runTime() const { return t_; }
    float distanceMeters() const { return dist_; }
    unsigned achievementMask() const { return achMask_; }
    unsigned unlockedThisRun() const { return newlyUnlocked_; }

    bool hasShield() const { return shieldCharges_ > 0; }
    int shieldCharges() const { return shieldCharges_; }
    int maxShieldCharges() const;
    float slowTimer() const { return slowTimer_; }
    float magnetTimer() const { return magnetTimer_; }
    float dashTimer() const { return dashTimer_; }
    float doubleTimer() const { return doubleTimer_; }
    float surgeMeter() const { return surgeMeter_; }
    float surgeTimer() const { return surgeTimer_; }
    float invulnTimer() const { return invulnTimer_; }
    float countdownTimer() const { return countdownTimer_; }

    float cameraRoll() const { return camRoll_; }
    float cameraBank() const { return camBank_; }
    float cameraFov() const { return camFov_; }
    float shake() const { return shake_; }
    float flipSquash() const { return flipSquash_; }
    float tunnelScroll() const { return tunnelScroll_; }
    int biomeIndex() const { return biomeIndex_; }
    int sectorIndex() const { return sectorIndex_; }
    float sectorProgress() const { return sectorProgress_; }
    bool splitGateActive() const { return splitGateActive_; }
    float splitGateZ() const { return splitGateZ_; }
    int sectorsCleared() const { return sectorsCleared_; }
    float biomeBlend() const { return biomeBlend_; }
    int bestScore() const { return bestScore_; }
    bool isNewBest() const { return isNewBest_; }
    int recommendedTier() const { return recommendedTier_; }
    float dynamicResScale() const { return dynamicResScale_; }
    float bloomScale() const { return bloomScale_; }
    float thermalLoad() const { return thermalLoad_; }
    float avgFrameMs() const { return avgFrameMs_; }
    int score() const;

    const std::vector<GhostSample>& ghostSamples() const { return ghostSamples_; }
    bool hasGhost() const { return !ghostSamples_.empty(); }
    float ghostX() const { return ghostX_; }
    float ghostY() const { return ghostY_; }
    float ghostRoll() const { return ghostRoll_; }
    bool ghostActive() const { return ghostActive_; }

    int packItems();
    const float* itemData() const { return packedItems_.data(); }
    int packHudState();
    const float* hudData() const { return packedHud_.data(); }
    int packFxEvents();
    const float* fxData() const { return packedFx_.data(); }
    const std::vector<Item>& items() const { return items_; }

    static bool isHazardKind(Kind k) {
        return k == Kind::Block || k == Kind::PhaseGate || k == Kind::Sweeper || k == Kind::LaserGate ||
               k == Kind::HunterDrone || k == Kind::RailTurret || k == Kind::Interceptor || k == Kind::EnemyBolt;
    }
    static bool isEnemyKind(Kind k) {
        return k == Kind::HunterDrone || k == Kind::RailTurret || k == Kind::Interceptor;
    }

private:
    void initStreaksAndDebris();
    void spawnRow(float z);
    void compactItems();
    void runAutopilot();
    void consumeBufferedInput();
    void applyImmediateAction(int act);
    void recordActionBit(std::uint8_t bit);
    void consumeReplayForTick();
    void updateAnomaly(float dt, unsigned& events);
    void updateBiomeAndCamera(float dt, float flow);
    void updateGhost(float dt);
    void evaluateAchievements();
    void pushFx(int type, float x, float y, float z, float colorHint, float intensity = 1.0f);
    void addSurgeCharge(float amount, unsigned& events);
    float computeBaseFov() const;
    static void writeMatrix4(float* dst, float tx, float ty, float tz, float rx, float ry, float rz, float sx, float sy, float sz);
    static void writeHexRgb(float* dst, std::uint32_t hex, float mult = 1.0f);

    std::mt19937 rng_;
    std::mt19937 vfxRng_;
    std::vector<Item> items_;
    std::vector<float> packedItems_;
    std::vector<GhostSample> ghostSamples_;
    std::vector<ReplayEvent> recordedReplay_;
    std::vector<ReplayEvent> playbackReplay_;
    std::size_t playbackCursor_ = 0;
    bool replayPlayback_ = false;
    std::uint32_t tickCount_ = 0;

    std::array<float, kHudStateCount> packedHud_{};
    std::array<FxEvent, kMaxFxEvents> fxQueue_{};
    std::array<float, kMaxFxEvents * kFxStride> packedFx_{};
    int fxCount_ = 0;

    SoaParticles particles_{};
    SoaStreaks streaks_{};
    SoaDebris debris_{};

    std::array<float, kMaxInstPerType * 16> blockMat_{};
    std::array<float, kMaxInstPerType * 3> blockCol_{};
    std::array<float, kMaxInstPerType * 16> laserMat_{};
    std::array<float, kMaxInstPerType * 3> laserCol_{};
    std::array<float, kMaxInstPerType * 16> orbMat_{};
    std::array<float, kMaxInstPerType * 3> orbCol_{};
    std::array<float, kMaxInstPerType * 16> ringMat_{};
    std::array<float, kMaxInstPerType * 16> enemyMat_{};
    std::array<float, kMaxInstPerType * 3> enemyCol_{};
    std::array<float, kMaxInstPerType * 16> boltMat_{};
    std::array<float, kMaxInstPerType * 3> boltCol_{};
    int instBlockCount_ = 0, instLaserCount_ = 0, instOrbCount_ = 0, instRingCount_ = 0;
    int instEnemyCount_ = 0, instBoltCount_ = 0;

    Phase phase_ = Phase::Menu;
    GameMode mode_ = GameMode::Endless;
    int controlMode_ = 0;
    int recommendedTier_ = 2;
    bool autoQuality_ = true;
    float dynamicResScale_ = 1.0f;
    float bloomScale_ = 0.5f;
    float thermalLoad_ = 0.0f;

    std::array<float, 30> thermalBuckets_{};
    int thermalIdx_ = 0;
    int thermalSamples_ = 0;
    float thermalAccumMs_ = 0.0f;
    float thermalBucketTime_ = 0.0f;

    int shieldLvl_ = 0, slowLvl_ = 0, magLvl_ = 0, surgeLvl_ = 0;
    float swipeThreshold_ = 34.0f;
    bool reducedMotion_ = false, portrait_ = false;
    float viewportAspect_ = 16.0f / 9.0f;

    AnomalyType anomalyType_ = AnomalyType::None;
    AnomalyPhase anomalyPhase_ = AnomalyPhase::None;
    GauntletType gauntletType_ = GauntletType::None;
    bool singularityBossActive_ = false;
    float anomalyTimer_ = 0.0f;
    float anomalyDuration_ = 9.5f;
    int nextAnomalyScore_ = 500;
    int anomalyIndex_ = 0;
    int blackHoleCount_ = 0;
    float tunnelRoundness_ = 0.0f;
    float tunnelBendX_ = 0.0f, tunnelBendY_ = 0.0f, tunnelTwist_ = 0.0f;
    float portalGateZ_ = -120.0f;
    float portalGateOpen_ = 0.0f;
    float warpIntensity_ = 0.0f;
    int patternRemaining_ = 0, patternType_ = 0, patternStep_ = 0;

    int bufferedAction_ = ActNone;
    float bufferTimer_ = 0.0f;

    float t_ = 0.0f, dist_ = 0.0f, speed_ = 14.5f, effSpeed_ = 14.5f;
    float spawnTimer_ = 0.0f, px_ = 0.0f, py_ = 0.4f;
    float slowTimer_ = 0.0f, magnetTimer_ = 0.0f, dashTimer_ = 0.0f, doubleTimer_ = 0.0f;
    float surgeMeter_ = 0.0f, surgeTimer_ = 0.0f, invulnTimer_ = 0.0f, zenShieldRegen_ = 0.0f;
    float comboTimer_ = 0.0f, countdownTimer_ = 0.0f, hitstopTimer_ = 0.0f;
    float shake_ = 0.0f, flipSquash_ = 0.0f, tunnelScroll_ = 0.0f;
    float camRoll_ = 0.0f, camRollVel_ = 0.0f, camBank_ = 0.0f, camFov_ = 72.0f;
    float avgFrameMs_ = 16.6f, biomeBlend_ = 0.0f;
    int perfGoodFrames_ = 0, perfBadFrames_ = 0;

    std::size_t ghostCursor_ = 0;
    float ghostX_ = 0.0f, ghostY_ = 0.4f, ghostRoll_ = 0.0f;
    bool ghostActive_ = false;

    int orbs_ = 0, bonusScore_ = 0, combo_ = 0, maxCombo_ = 0, bestScore_ = 0;
    int nearMisses_ = 0, shieldSaves_ = 0, flipsCount_ = 0, ringsPassed_ = 0, surgeCount_ = 0;
    int wormholesCleared_ = 0, blackHolesCleared_ = 0, bossesCleared_ = 0, bossCoresHit_ = 0;
    int enemiesDestroyed_ = 0, empDeflects_ = 0;
    int lockTargetId_ = 0;
    float lockProgress_ = 0.0f, lockTargetX_ = 0.0f, lockTargetY_ = 0.0f, lockTargetZ_ = -120.0f;
    float fireCooldown_ = 0.0f, overchargeTimer_ = 0.0f, bossFireTimer_ = 0.0f;
    bool pendingEmpPulse_ = false;
    int shieldCharges_ = 0;
    int nextId_ = 1, lane_ = 1, surface_ = 0, safeLane_ = 1, safeSurface_ = 0;
    int biomeIndex_ = 0, lastMilestone_ = 0;
    int sectorIndex_ = 0, sectorsCleared_ = 0;
    float sectorDist_ = 0.0f, sectorProgress_ = 0.0f;
    bool splitGateActive_ = false, splitGateSpawnedForSector_ = false;
    float splitGateZ_ = -120.0f;
    unsigned achMask_ = 0, newlyUnlocked_ = 0;
    bool alive_ = true, isNewBest_ = false, surgeWasReady_ = false;
};

}  // namespace qgs
