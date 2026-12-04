#pragma once
#include <array>
#include <cstdint>
#include <random>
#include <vector>

namespace qgs {

constexpr float kLane = 2.0f;
constexpr float kHeight = 4.0f;
constexpr float kSpawnZ = -96.0f;
constexpr int kItemStride = 10;     // [id, kind, x, y, z, rotY, scale, active, aux, surface]
constexpr int kHudStateCount = 54;  // v4.0 HUD + Portal Gate Z/Open + Warp Intensity
constexpr int kFxStride = 6;
constexpr int kMaxFxEvents = 64;
constexpr int kBiomeCount = 6;

enum class Kind : int {
    Block = 0, Orb = 1, Shield = 2, SlowMo = 3, Magnet = 4,
    PhaseGate = 5, Sweeper = 6, PhaseDash = 7, DoubleScore = 8,
    LaserGate = 9, HyperRing = 10, SurgeCell = 11
};

enum class Phase : int { Menu = 0, Playing = 1, Paused = 2, GameOver = 3, Countdown = 4 };
enum class GameMode : int { Endless = 0, Daily = 1, Hyper = 2, Zen = 3 };
enum class AnomalyType : int { None = 0, Wormhole = 1, BlackHole = 2 };
enum class AnomalyPhase : int { None = 0, Telegraph = 1, Active = 2, Eject = 3 };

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
    kAnomalyComplete  = 1u << 22
};

enum FxType : int { FxBurst = 1, FxShockwave = 2, FxRingPass = 3, FxSmash = 4, FxNearMiss = 5 };
enum BufferedAction : int { ActNone = 0, ActFlip = 1, ActLeft = 2, ActRight = 3, ActSurfFloor = 4, ActSurfCeil = 5, ActSurge = 6 };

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
struct FxEvent { int type = 0; float x = 0.0f, y = 0.0f, z = 0.0f; float colorHint = 0.0f, intensity = 1.0f; };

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

    Phase phase() const { return phase_; }
    GameMode gameMode() const { return mode_; }
    AnomalyType anomalyType() const { return anomalyType_; }
    AnomalyPhase anomalyPhase() const { return anomalyPhase_; }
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
    float biomeBlend() const { return biomeBlend_; }
    int bestScore() const { return bestScore_; }
    bool isNewBest() const { return isNewBest_; }
    int recommendedTier() const { return recommendedTier_; }
    float dynamicResScale() const { return dynamicResScale_; }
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
        return k == Kind::Block || k == Kind::PhaseGate || k == Kind::Sweeper || k == Kind::LaserGate;
    }

private:
    void spawnRow(float z);
    void compactItems();
    void runAutopilot();
    void consumeBufferedInput();
    void applyImmediateAction(int act);
    void updateAnomaly(float dt, unsigned& events);
    void updateBiomeAndCamera(float dt, float flow);
    void updateGhost(float dt);
    void evaluateAchievements();
    void pushFx(int type, float x, float y, float z, float colorHint, float intensity = 1.0f);
    void addSurgeCharge(float amount, unsigned& events);
    float computeBaseFov() const;

    std::mt19937 rng_;
    std::vector<Item> items_;
    std::vector<float> packedItems_;
    std::vector<GhostSample> ghostSamples_;
    std::array<float, kHudStateCount> packedHud_{};
    std::array<FxEvent, kMaxFxEvents> fxQueue_{};
    std::array<float, kMaxFxEvents * kFxStride> packedFx_{};
    int fxCount_ = 0;

    Phase phase_ = Phase::Menu;
    GameMode mode_ = GameMode::Endless;
    int controlMode_ = 0;
    int recommendedTier_ = 2;
    bool autoQuality_ = true;
    float dynamicResScale_ = 1.0f;

    int shieldLvl_ = 0, slowLvl_ = 0, magLvl_ = 0, surgeLvl_ = 0;
    float swipeThreshold_ = 34.0f;
    bool reducedMotion_ = false, portrait_ = false;
    float viewportAspect_ = 16.0f / 9.0f;

    // v4.0 Fast-Smooth Mid-Run Portal & Anomaly state (clean menu, auto-trigger in-game)
    AnomalyType anomalyType_ = AnomalyType::None;
    AnomalyPhase anomalyPhase_ = AnomalyPhase::None;
    float anomalyTimer_ = 0.0f;
    float anomalyDuration_ = 9.5f;
    int nextAnomalyScore_ = 500;
    int anomalyIndex_ = 0;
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
    int wormholesCleared_ = 0, blackHolesCleared_ = 0;
    int shieldCharges_ = 0;
    int nextId_ = 1, lane_ = 1, surface_ = 0, safeLane_ = 1, safeSurface_ = 0;
    int biomeIndex_ = 0, lastMilestone_ = 0;
    unsigned achMask_ = 0, newlyUnlocked_ = 0;
    bool alive_ = true, isNewBest_ = false, surgeWasReady_ = false;
};

}  // namespace qgs
