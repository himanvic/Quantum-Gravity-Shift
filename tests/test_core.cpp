#include <algorithm>
#include <cmath>
#include <cstdio>
#include <vector>
#include "game_core.hpp"

static int failures = 0;
#define CHECK(cond, msg) do { if (!(cond)) { std::printf("FAIL: %s\n", msg); ++failures; } else std::printf("ok:   %s\n", msg); } while (0)

static void bot(qgs::Game& g) {
    float rowZ = -1e9f;
    for (const auto& it : g.items())
        if (!it.dead && it.active && (it.kind == qgs::Kind::Block || it.kind == qgs::Kind::PhaseGate || it.kind == qgs::Kind::Sweeper) && it.z < 0.9f && it.z > rowZ)
            rowZ = it.z;
    if (rowZ < -1e8f) return;
    bool taken[3][2] = {};
    for (const auto& it : g.items())
        if (!it.dead && it.active && (it.kind == qgs::Kind::Block || it.kind == qgs::Kind::PhaseGate || it.kind == qgs::Kind::Sweeper) && std::fabs(it.z - rowZ) < 0.01f)
            taken[std::clamp(static_cast<int>(std::lround(it.x / qgs::kLane)) + 1, 0, 2)][it.surface ? 1 : 0] = true;
    int bestL = g.lane(), bestS = g.surface(), bestCost = 99;
    for (int l = 0; l < 3; ++l) for (int s = 0; s < 2; ++s) {
        if (!taken[l][s]) {
            const int cost = std::abs(l - g.lane()) + (s != g.surface());
            if (cost < bestCost) { bestCost = cost; bestL = l; bestS = s; }
        }
    }
    g.setSurface(bestS);
    if (bestL != g.lane()) g.move(bestL > g.lane() ? 1 : -1);
}

int main() {
    const float dt = 1.0f / 60.0f;
    qgs::Game a, b; a.startRun(42, false); b.startRun(42, false);
    for (int i = 0; i < 600; ++i) { a.step(dt); b.step(dt); }
    CHECK(a.items().size() == b.items().size() && a.score() == b.score(), "deterministic seed execution");

    qgs::Game safe; safe.startRun(7, false);
    for (int i = 0; i < 150; ++i) safe.step(dt);
    CHECK(safe.alive(), "safe launch window");

    qgs::Game g; g.startRun(1234, false);
    for (int i = 0; i < 60 * 120 && g.alive(); ++i) { bot(g); g.step(dt); }
    CHECK(g.alive(), "120s solvability verification");
    CHECK(g.orbs() > 0 && g.score() > 100, "orb collection and scoring");

    int dead = 0;
    for (std::uint32_t seed = 1; seed <= 30; ++seed) {
        qgs::Game r; r.startRun(seed, false);
        for (int i = 0; i < 60 * 30 && r.alive(); ++i) { bot(r); r.step(dt); }
        dead += !r.alive();
    }
    CHECK(dead == 0, "multi-seed solvability across 30 runs");

    std::vector<float> ghostBuf = {0.0f, -2.0f, 0.4f, 0.0f, 1.0f, 2.0f, 3.6f, 3.14159f};
    qgs::Game gh; gh.loadGhostFromPacked(ghostBuf.data(), 2); gh.startRun(55, false); gh.step(0.5f);
    CHECK(gh.ghostActive() && std::fabs(gh.ghostX() - 0.0f) < 0.25f, "ghost interpolation playback");

    g.reset(5);
    CHECK(g.alive() && g.score() == 0 && g.orbs() == 0 && !g.hasShield(), "clean state reset");
    CHECK(!g.move(-1) || g.lane() == 0, "lane boundary clamping");

    std::printf(failures ? "\n%d test(s) FAILED\n" : "\nAll tests passed\n", failures);
    return failures ? 1 : 0;
}
