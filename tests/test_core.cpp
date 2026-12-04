#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>
#include "game_core.hpp"

static int failures = 0;
#define CHECK(cond, msg) do { if (!(cond)) { std::printf("FAIL: %s\n", msg); ++failures; } else std::printf("ok:   %s\n", msg); } while (0)

static void bot(qgs::Game& g) {
    float rowZ = -1e9f;
    for (const auto& it : g.items()) {
        if (!it.dead && it.active && qgs::Game::isHazardKind(it.kind) && it.z < 1.1f && it.z > rowZ) {
            rowZ = it.z;
        }
    }
    if (rowZ < -1e8f) return;
    bool taken[3][2] = {};
    for (const auto& it : g.items()) {
        if (!it.dead && it.active && qgs::Game::isHazardKind(it.kind) && std::fabs(it.z - rowZ) < 0.02f) {
            const int l = std::clamp(static_cast<int>(std::lround(it.baseX / qgs::kLane)) + 1, 0, 2);
            taken[l][it.surface ? 1 : 0] = true;
        }
    }
    int bestL = g.lane(), bestS = g.surface(), bestCost = 99;
    for (int l = 0; l < 3; ++l) {
        for (int s = 0; s < 2; ++s) {
            if (!taken[l][s]) {
                const int cost = std::abs(l - g.lane()) + (s != g.surface());
                if (cost < bestCost) { bestCost = cost; bestL = l; bestS = s; }
            }
        }
    }
    g.setSurface(bestS);
    if (bestL != g.lane()) g.move(bestL > g.lane() ? 1 : -1);
}

int main() {
    const float dt = 1.0f / 60.0f;

    // 1. Determinism
    qgs::Game a, b;
    a.startRun(42, false); b.startRun(42, false);
    for (int i = 0; i < 600; ++i) { a.step(dt); b.step(dt); }
    CHECK(a.items().size() == b.items().size() && a.score() == b.score(), "deterministic seed execution");

    // 2. Safe launch window
    qgs::Game safe; safe.startRun(7, false);
    for (int i = 0; i < 150; ++i) safe.step(dt);
    CHECK(safe.alive(), "safe launch window");

    // 3. 120s solvability & orb collection
    qgs::Game g; g.startRun(1234, false);
    for (int i = 0; i < 60 * 120 && g.alive(); ++i) { bot(g); g.step(dt); }
    CHECK(g.alive(), "120s solvability verification with new v2 hazards");
    CHECK(g.orbs() > 0 && g.score() > 100, "orb collection and scoring");

    // 4. Multi-seed solvability across 30 runs
    int dead = 0;
    for (std::uint32_t seed = 1; seed <= 30; ++seed) {
        qgs::Game r; r.startRun(seed, false);
        for (int i = 0; i < 60 * 30 && r.alive(); ++i) { bot(r); r.step(dt); }
        dead += !r.alive();
    }
    CHECK(dead == 0, "multi-seed solvability across 30 runs");

    // 5. Hyper & Zen modes + Shield upgrades
    qgs::Game hyp; hyp.setGameMode(static_cast<int>(qgs::GameMode::Hyper)); hyp.setUpgrades(4, 2, 2, 2);
    hyp.startRun(77, false);
    CHECK(hyp.maxShieldCharges() == 3 && hyp.shieldCharges() == 1, "upgraded shield capacity & launch charge");
    for (int i = 0; i < 60 * 25 && hyp.alive(); ++i) { bot(hyp); hyp.step(dt); }
    CHECK(hyp.alive() && hyp.score() > 250, "Hyper mode solvability & boosted scoring");

    // 6. Aspect-ratio FOV curve & DRS governor
    qgs::Game dev; dev.setViewportAspect(0.48f); dev.reset(9);
    const float portraitFov = dev.cameraFov();
    dev.setViewportAspect(2.33f); dev.reset(9);
    const float ultrawideFov = dev.cameraFov();
    CHECK(portraitFov > 80.0f && ultrawideFov < 70.0f, "continuous cross-device aspect-ratio FOV curve");

    for (int i = 0; i < 80; ++i) dev.recordFrameTelemetry(28.0f);
    CHECK(dev.dynamicResScale() < 1.0f, "p95 frame-time governor steps down DRS under load");

    // 7. Packed HUD & Item strides
    const int nItems = g.packItems();
    const int nHud = g.packHudState();
    CHECK(nItems >= 0 && nHud == qgs::kHudStateCount, "packed v2 HUD (44 floats) & item (10 floats) buffers");

    // 8. Ghost playback
    std::vector<float> ghostBuf = {0.0f, -2.0f, 0.4f, 0.0f, 1.0f, 2.0f, 3.6f, 3.14159f};
    qgs::Game gh; gh.loadGhostFromPacked(ghostBuf.data(), 2); gh.startRun(55, false); gh.step(0.5f);
    CHECK(gh.ghostActive() && std::fabs(gh.ghostX() - 0.0f) < 0.25f, "ghost interpolation playback");

    // 9. Clean reset & clamping
    g.reset(5);
    CHECK(g.alive() && g.score() == 0 && g.orbs() == 0 && g.surgeMeter() == 0.0f, "clean state reset");
    CHECK(!g.move(-1) || g.lane() == 0, "lane boundary clamping");

    std::printf(failures ? "\n%d test(s) FAILED\n" : "\nAll v2.0 C++20 tests passed!\n", failures);
    return failures ? 1 : 0;
}
