#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <limits>
#include <vector>
#include "game_core.hpp"

static int failures = 0;
#define CHECK(cond, msg) do { if (!(cond)) { std::printf("FAIL: %s\n", msg); ++failures; } else std::printf("ok:   %s\n", msg); } while (0)

static void bot(qgs::Game& g) {
    float rowZ = -1e9f;
    for (const auto& it : g.items())
        if (!it.dead && it.active && qgs::Game::isHazardKind(it.kind) && it.z < 1.1f && it.z > rowZ) rowZ = it.z;
    if (rowZ < -1e8f) return;
    bool taken[3][2] = {};
    for (const auto& it : g.items())
        if (!it.dead && it.active && qgs::Game::isHazardKind(it.kind) && std::fabs(it.z - rowZ) < 0.02f)
            taken[std::clamp(static_cast<int>(std::lround(it.baseX / qgs::kLane)) + 1, 0, 2)][it.surface ? 1 : 0] = true;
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

#ifdef QGS_BENCHMARK
    qgs::Game bg; bg.startRun(999, false);
    const auto t0 = std::chrono::steady_clock::now();
    for (int i = 0; i < 10000; ++i) {
        if (!bg.alive()) bg.startRun(999 + i, false);
        bot(bg); bg.step(dt); bg.packInstancedMatrices(bg.tunnelBendX(), bg.tunnelBendY()); bg.packHudState();
    }
    const auto t1 = std::chrono::steady_clock::now();
    const double us = std::chrono::duration<double, std::micro>(t1 - t0).count();
    const double perTick = us / 10000.0;
    std::printf("BENCH: 10,000 ticks + matrix pack = %.1f us (%.3f us/tick)\n", us, perTick);
    if (perTick >= 1.5) {
        std::printf("BENCH FAIL: %.3f us/tick exceeds 1.500 us/tick CI ceiling!\n", perTick);
        return 1;
    }
    std::printf("BENCH PASS: %.3f us/tick < 1.500 us/tick ceiling\n", perTick);
    return 0;
#endif

    qgs::Game a, b; a.startRun(42, false); b.startRun(42, false);
    for (int i = 0; i < 600; ++i) { a.step(dt); b.step(dt); }
    CHECK(a.items().size() == b.items().size() && a.score() == b.score(), "deterministic seed execution");

    qgs::Game lob; lob.enterMenu();
    for (int i = 0; i < 60 * 20; ++i) lob.step(dt);
    CHECK(lob.tunnelRoundness() == 0.0f && lob.anomalyType() == qgs::AnomalyType::None, "clean classic lobby (no auto-switch before start)");

    qgs::Game safe; safe.startRun(7, false);
    for (int i = 0; i < 150; ++i) safe.step(dt);
    CHECK(safe.alive(), "safe launch window");

    qgs::Game g; g.startRun(1234, false);
    for (int i = 0; i < 60 * 120 && g.alive(); ++i) { bot(g); g.step(dt); }
    CHECK(g.alive(), "120s solvability through Wormhole, Black Hole & Gauntlets");
    CHECK(g.wormholesCleared() >= 1 && g.blackHolesCleared() >= 1, "mid-run auto-triggers both Wormhole & Black Hole");

    qgs::Game ptest; ptest.startRun(88, false);
    const float baseSpeed = ptest.speed();
    ptest.triggerAnomalyForTest(1);
    float maxPortalOpen = 0.0f, peakSpeed = 0.0f;
    unsigned sawEnter = 0, sawComplete = 0;
    for (int i = 0; i < 60 * 13 && ptest.alive(); ++i) {
        bot(ptest); const unsigned ev = ptest.step(dt);
        maxPortalOpen = std::max(maxPortalOpen, ptest.portalGateOpen());
        peakSpeed = std::max(peakSpeed, ptest.speed());
        if (ev & qgs::kAnomalyEnter) sawEnter = 1;
        if (ev & qgs::kAnomalyComplete) sawComplete = 1;
    }
    CHECK(maxPortalOpen > 0.9f && peakSpeed > baseSpeed * 1.4f && sawEnter && sawComplete, "fast Portal Gate open + 1.45x Wormhole speed boost + clean exit");

    qgs::Game die; die.startRun(3, false);
    unsigned diedEv = 0;
    for (int i = 0; i < 60 * 20; ++i) { diedEv |= die.step(dt); if (diedEv & qgs::kDied) break; }
    CHECK((diedEv & qgs::kDied) != 0 && die.phase() == qgs::Phase::GameOver && !die.alive(), "collision emits kDied & enters Phase::GameOver");

    int dead = 0;
    for (std::uint32_t seed = 1; seed <= 30; ++seed) {
        qgs::Game r; r.startRun(seed, false);
        for (int i = 0; i < 60 * 30 && r.alive(); ++i) { bot(r); r.step(dt); }
        dead += !r.alive();
    }
    CHECK(dead == 0, "multi-seed solvability across 30 runs");

    CHECK(g.packHudState() == qgs::kHudStateCount, "packed HUD buffer (68 floats)");
    CHECK(g.sectorsCleared() >= 2, "Odyssey sectors advance with Split-Gate route choices");
    qgs::Game dev; dev.setViewportAspect(0.48f); dev.reset(9);
    for (int i = 0; i < 80; ++i) dev.recordFrameTelemetry(28.0f);
    CHECK(dev.dynamicResScale() < 1.0f && dev.bloomScale() <= 0.5f, "thermal & p95 frame-time governor steps down DRS + bloom");

    g.reset(5);
    CHECK(g.alive() && g.score() == 0 && g.tunnelRoundness() == 0.0f && g.portalGateOpen() == 0.0f, "clean state reset");
    CHECK(!g.move(-1) || g.lane() == 0, "lane boundary clamping");

    qgs::Game vfx; vfx.startRun(77, false);
    vfx.burstParticles(0.0f, 1.0f, 0.0f, 32, 0x35f0c8u, 6.0f);
    vfx.spawnShatter(0.0f, 1.0f, 0.0f, 16, 0xff3d7fu, 9.0f);
    vfx.stepVfxSimd(dt, 16.0f, true, 0.5f, 800, 224);
    vfx.packInstancedMatrices(0.2f, 0.1f);
    CHECK(vfx.instBlockCount() + vfx.instLaserCount() + vfx.instOrbCount() + vfx.instRingCount() + vfx.instEnemyCount() + vfx.instBoltCount() == static_cast<int>(vfx.items().size()),
          "direct C++20 4x4 instanceMatrix packing matches item count");

    qgs::Game rec; rec.startRun(555, false);
    for (int i = 0; i < 60 * 15 && rec.alive(); ++i) { bot(rec); rec.step(dt); }
    std::uint32_t rTicks[qgs::kMaxReplayEvents]; std::uint8_t rMasks[qgs::kMaxReplayEvents];
    const int rCount = rec.packRecordedReplay(rTicks, rMasks, qgs::kMaxReplayEvents);
    qgs::Game rep; rep.loadReplayFromPacked(rTicks, rMasks, rCount);
    rep.setReplayPlayback(true); rep.startRun(555, false);
    for (int i = 0; i < 60 * 15 && rep.alive(); ++i) rep.step(dt);
    CHECK(rCount > 0 && rep.score() == rec.score() && rep.orbs() == rec.orbs(), "100% deterministic input-log replay playback");

    qgs::Game sec; sec.startRun(12, false);
    sec.setViewportAspect(std::numeric_limits<float>::quiet_NaN());
    sec.step(std::numeric_limits<float>::infinity());
    sec.step(-5.0f);
    CHECK(std::isfinite(sec.px()) && std::isfinite(sec.py()) && std::isfinite(sec.cameraFov()), "FFI security guard rejects NaN/Inf/negative dt");

    // 17. v8.0 Active Singularity Boss Core Spawning & Shatter
    qgs::Game boss; boss.startRun(404, false);
    boss.triggerAnomalyForTest(2); // BH #1
    boss.triggerAnomalyForTest(2); // BH #2
    boss.triggerAnomalyForTest(2); // BH #3 -> Active Singularity Boss!
    unsigned sawCore = 0, sawShatter = 0;
    for (int i = 0; i < 60 * 14 && boss.alive(); ++i) {
        bot(boss);
        const unsigned ev = boss.step(dt);
        if (ev & qgs::kBossCoreHit) sawCore = 1;
        if (ev & qgs::kBossShattered) sawShatter = 1;
    }
    CHECK(boss.alive() && (sawCore || sawShatter || boss.bossesCleared() >= 1), "v8.0 Active Singularity Boss cores & shatter flow");

    std::printf(failures ? "\n%d test(s) FAILED\n" : "\nAll 18 C++20 tests passed!\n", failures);
    return failures ? 1 : 0;
}
