#pragma once
#include <array>
#include <cstdint>
#include <random>
#include <vector>

namespace qgs {

constexpr float kLane = 2.0f;
constexpr float kHeight = 4.0f;
constexpr float kSpawnZ = -90.0f;
constexpr int kItemStride = 8;
constexpr int kHudStateCount = 32;

enum class Kind : int {
    Block = 0, Orb = 1, Shield = 2, SlowMo = 3, Magnet = 4,
    PhaseGate = 5, Sweeper = 6, PhaseDash = 7, DoubleScore = 8
};

enum class Phase : int {
    Menu = 0, Playing = 1, Paused = 2, GameOver = 3, Countdown = 4
};

enum Event : unsigned {
    kOrb = 4, kDied = 8, kShieldPickup = 16, kShieldBreak = 32, kSlowMoPickup = 64,
    kMagnetPickup = 128, kNearMiss = 256, kFlip = 512, kLaneMove = 1024,
    kBiomeShift = 2048, kDashPickup = 4096, kDoublePickup = 8192, kAchievement = 16384
};

enum BufferedAction : int {
    ActNone = 0, ActFlip = 1, ActLeft = 2, ActRight = 3, ActSurfFloor = 4, ActSurfCeil = 5
};

enum AchievementFlag : unsigned {
    AchFirstOrb = 1u << 0, AchStreak10 = 1u << 1, AchNearMiss5 = 1u << 2,
    AchScore1000 = 1u << 3, AchScore5000 = 1u << 4, AchShieldSave = 1u << 5
};

struct Item {
    int id; Kind kind; float x, y, z;
    float baseX = 0.0f, rotY = 0.0f, scale = 1.0f, spawnAge = 0.0f, sweepPhase = 0.0f;
    int surface = 0; bool active = true, dead = false, grazed = false;
};

struct GhostSample { float t, x, y, roll; };

class Game {
public:
    explicit Game(std::uint32_t seed = 1) { reset(seed); }
    void reset(std::uint32_t seed);
    void startRun(std::uint32_t seed, bool withCountdown = false);
    void pause(); void resume(); void enterMenu();
    unsigned step(float dt);
    void queueFlip(); void queueMove(int dir); void queueSetSurface(int surface);
    bool flip(); bool setSurface(int surface); bool move(int dir);
    void setBestScore(int best); void setUpgrades(int shieldLvl, int slowLvl, int magLvl);
    void setQualityTier(int tier); void setControlMode(int mode); void setSwipeThreshold(float px);
    void setReducedMotion(bool enabled); void setPortrait(bool portrait);
    void recordFrameTelemetry(float frameMs); void clearGhost();
    void loadGhostFromPacked(const float* data, int count);

    Phase phase() const { return phase_; } bool alive() const { return alive_; }
    float px() const { return px_; } float py() const { return py_; }
    float speed() const { return effSpeed_; } float flowSpeed() const;
    int surface() const { return surface_; } int lane() const { return lane_; }
    int orbs() const { return orbs_; } int combo() const { return combo_; }
    int nearMisses() const { return nearMisses_; } int shieldSaves() const { return shieldSaves_; }
    int flipsCount() const { return flipsCount_; } float runTime() const { return t_; }
    unsigned achievementMask() const { return achMask_; } unsigned unlockedThisRun() const { return newlyUnlocked_; }
    bool hasShield() const { return hasShield_; } float slowTimer() const { return slowTimer_; }
    float magnetTimer() const { return magnetTimer_; } float dashTimer() const { return dashTimer_; }
    float doubleTimer() const { return doubleTimer_; } float countdownTimer() const { return countdownTimer_; }
    float cameraRoll() const { return camRoll_; } float cameraBank() const { return camBank_; }
    float cameraFov() const { return camFov_; } float shake() const { return shake_; }
    float flipSquash() const { return flipSquash_; } float tunnelScroll() const { return tunnelScroll_; }
    int biomeIndex() const { return biomeIndex_; } float biomeBlend() const { return biomeBlend_; }
    int bestScore() const { return bestScore_; } bool isNewBest() const { return isNewBest_; }
    int recommendedTier() const { return recommendedTier_; } int score() const;

    const std::vector<GhostSample>& ghostSamples() const { return ghostSamples_; }
    bool hasGhost() const { return !ghostSamples_.empty(); }
    float ghostX() const { return ghostX_; } float ghostY() const { return ghostY_; }
    float ghostRoll() const { return ghostRoll_; } bool ghostActive() const { return ghostActive_; }

    int packItems(); const float* itemData() const { return packedItems_.data(); }
    int packHudState(); const float* hudData() const { return packedHud_.data(); }
    const std::vector<Item>& items() const { return items_; }

private:
    void spawnRow(float z); void runAutopilot(); void consumeBufferedInput();
    void applyImmediateAction(int act); void updateBiomeAndCamera(float dt, float flow);
    void updateGhost(float dt); void evaluateAchievements();

    std::mt19937 rng_; std::vector<Item> items_; std::vector<float> packedItems_;
    std::vector<GhostSample> ghostSamples_; std::array<float, kHudStateCount> packedHud_{};
    Phase phase_ = Phase::Menu; int controlMode_ = 0, recommendedTier_ = 2;
    int shieldLvl_ = 0, slowLvl_ = 0, magLvl_ = 0;
    float swipeThreshold_ = 34.0f; bool reducedMotion_ = false, portrait_ = false;
    int bufferedAction_ = ActNone; float bufferTimer_ = 0.0f;
    float t_ = 0.0f, dist_ = 0.0f, speed_ = 14.5f, effSpeed_ = 14.5f;
    float spawnTimer_ = 0.0f, px_ = 0.0f, py_ = 0.4f;
    float slowTimer_ = 0.0f, magnetTimer_ = 0.0f, dashTimer_ = 0.0f, doubleTimer_ = 0.0f;
    float comboTimer_ = 0.0f, countdownTimer_ = 0.0f, hitstopTimer_ = 0.0f;
    float shake_ = 0.0f, flipSquash_ = 0.0f, tunnelScroll_ = 0.0f;
    float camRoll_ = 0.0f, camRollVel_ = 0.0f, camBank_ = 0.0f, camFov_ = 72.0f;
    float avgFrameMs_ = 16.6f, biomeBlend_ = 0.0f;
    std::size_t ghostCursor_ = 0; float ghostX_ = 0.0f, ghostY_ = 0.4f, ghostRoll_ = 0.0f;
    bool ghostActive_ = false;
    int orbs_ = 0, bonusScore_ = 0, combo_ = 0, bestScore_ = 0;
    int nearMisses_ = 0, shieldSaves_ = 0, flipsCount_ = 0;
    int nextId_ = 1, lane_ = 1, surface_ = 0, safeLane_ = 1, safeSurface_ = 0;
    int biomeIndex_ = 0, lastMilestone_ = 0; unsigned achMask_ = 0, newlyUnlocked_ = 0;
    bool alive_ = true, hasShield_ = false, isNewBest_ = false;
};
}  // namespace qgs
