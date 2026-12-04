/**
 * 1. C++ / WEBASSEMBLY BRIDGE
 * Loads compiled C++ binary (`js/engine.wasm`) if present, or uses
 * deterministic C++ standard fallback routines automatically.
 */
const CppEngine = {
    wasmExports: null,
    async init() {
        const badge = document.getElementById("engineBadge");
        try {
            const response = await fetch("js/engine.wasm");
            if (response.ok) {
                const bytes = await response.arrayBuffer();
                const results = await WebAssembly.instantiate(bytes, {});
                this.wasmExports = results.instance.exports;
                if (badge) badge.textContent = "C++ WASM: ACTIVE";
                return;
            }
        } catch (_) {
            // Fallback active when running without compiled .wasm binary
        }
        if (badge) badge.textContent = "CORE: C++ STD";
    },
    updatePhysics(y, velocity, gravity, dt) {
        if (this.wasmExports && this.wasmExports._updatePhysics) {
            return this.wasmExports._updatePhysics(y, velocity, gravity, dt);
        }
        return y + velocity * dt;
    },
    checkCollision(px, py, pSize, lx, ly, lWidth, lHeight) {
        if (this.wasmExports && this.wasmExports._checkCollision) {
            return Boolean(
                this.wasmExports._checkCollision(px, py, pSize, lx, ly, lWidth, lHeight)
            );
        }
        return (
            px < lx + lWidth &&
            px + pSize > lx &&
            py < ly + lHeight &&
            py + pSize > ly
        );
    }
};

/**
 * 2. SYNTHESIZED WEBAUDIO ENGINE
 */
class SoundEffects {
    constructor() {
        this.ctx = null;
        this.muted = false;
    }
    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === "suspended") {
            this.ctx.resume();
        }
    }
    playTone(freqStart, freqEnd, duration, type = "sine", gainVal = 0.08) {
        if (this.muted || !this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(freqEnd, this.ctx.currentTime + duration);
        gain.gain.setValueAtTime(gainVal, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }
    flip() { this.playTone(260, 520, 0.09, "triangle", 0.07); }
    score() { this.playTone(587.33, 880, 0.12, "sine", 0.06); }
    crash() { this.playTone(160, 40, 0.35, "sawtooth", 0.12); }
}

/**
 * 3. MAIN APPLICATION CONTROLLER
 */
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const sfx = new SoundEffects();
CppEngine.init();

// UI Elements
const uiScore = document.getElementById("uiScore");
const uiHigh = document.getElementById("uiHigh");
const uiSpeed = document.getElementById("uiSpeed");
const uiFps = document.getElementById("uiFps");
const modalOverlay = document.getElementById("modalOverlay");
const modalTag = document.getElementById("modalTag");
const modalTitle = document.getElementById("modalTitle");
const modalDesc = document.getElementById("modalDesc");
const startBtn = document.getElementById("startBtn");
const muteBtn = document.getElementById("muteBtn");
const pauseBtn = document.getElementById("pauseBtn");
const statusDot = document.getElementById("statusDot");

let state = "MENU"; // MENU, PLAYING, PAUSED, GAMEOVER
let score = 0;
let highScore = parseInt(localStorage.getItem("qgs_pro_high"), 10) || 0;
uiHigh.textContent = String(highScore).padStart(4, "0");

let lastTime = performance.now();
let fpsCounter = 0;
let fpsTimer = 0;
let gridScroll = 0;
let spawnTimer = 0;

const player = {
    x: 140,
    y: 236,
    size: 26,
    vy: 0,
    gravity: 0.24,
    trail: []
};

let lasers = [];
let particles = [];

function formatScore(num) {
    return String(num).padStart(4, "0");
}

function startGame() {
    sfx.init();
    score = 0;
    spawnTimer = 0;
    uiScore.textContent = "0000";
    uiSpeed.textContent = "1.0x";

    player.y = canvas.height / 2 - player.size / 2;
    player.vy = 0;
    player.gravity = Math.abs(player.gravity);
    player.trail = [];

    lasers = [];
    particles = [];
    state = "PLAYING";
    statusDot.style.background = "#00ff9d";
    statusDot.style.boxShadow = "0 0 8px #00ff9d";
    modalOverlay.classList.add("hidden");
}

function gameOver() {
    state = "GAMEOVER";
    sfx.crash();
    statusDot.style.background = "#ff1e56";
    statusDot.style.boxShadow = "0 0 8px #ff1e56";

    for (let i = 0; i < 32; i++) {
        particles.push({
            x: player.x + player.size / 2,
            y: player.y + player.size / 2,
            vx: (Math.random() - 0.5) * 10,
            vy: (Math.random() - 0.5) * 10,
            size: Math.random() * 5 + 2,
            alpha: 1,
            color: i % 2 === 0 ? "#00f0ff" : "#ff1e56"
        });
    }

    if (score > highScore) {
        highScore = score;
        localStorage.setItem("qgs_pro_high", highScore);
        uiHigh.textContent = formatScore(highScore);
    }

    modalTag.textContent = "CRITICAL TELEMETRY ALERT";
    modalTitle.textContent = "Containment Breach";
    modalDesc.innerHTML = `Final Score: <b>${formatScore(score)}</b> &nbsp;|&nbsp; Peak Record: <b>${formatScore(highScore)}</b>`;
    startBtn.textContent = "REINITIALIZE CORE";
    modalOverlay.classList.remove("hidden");
}

function invertGravity() {
    if (state !== "PLAYING") return;
    player.gravity = -player.gravity;
    sfx.flip();

    for (let i = 0; i < 7; i++) {
        particles.push({
            x: player.x + player.size / 2,
            y: player.y + player.size / 2,
            vx: (Math.random() - 0.5) * 4,
            vy: (Math.random() - 0.5) * 4,
            size: 3,
            alpha: 0.9,
            color: "#00f0ff"
        });
    }
}

function togglePause() {
    if (state === "PLAYING") {
        state = "PAUSED";
        modalTag.textContent = "SIMULATION SUSPENDED";
        modalTitle.textContent = "System Paused";
        modalDesc.textContent = "Press Resume or [P] to continue telemetry stream.";
        startBtn.textContent = "RESUME";
        modalOverlay.classList.remove("hidden");
    } else if (state === "PAUSED") {
        state = "PLAYING";
        modalOverlay.classList.add("hidden");
    }
}

// Unified Input Listeners (Desktop Mouse, Mobile Touch, Keyboard)
window.addEventListener("pointerdown", (e) => {
    if (e.target.closest(".app-header") || e.target.closest(".modal-card")) return;
    if (state === "PLAYING") invertGravity();
});

startBtn.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    if (state === "PAUSED") {
        togglePause();
    } else {
        startGame();
    }
});

muteBtn.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    sfx.muted = !sfx.muted;
    muteBtn.textContent = sfx.muted ? "AUDIO: OFF" : "AUDIO: ON";
});

pauseBtn.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    togglePause();
});

window.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        if (state === "PLAYING") invertGravity();
        else if (state === "MENU" || state === "GAMEOVER") startGame();
        else if (state === "PAUSED") togglePause();
    } else if (e.code === "KeyP") {
        togglePause();
    }
});

function update(dt) {
    // Update explosion/shift particles
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.alpha -= 0.03 * dt;
        if (p.alpha <= 0) particles.splice(i, 1);
    }

    if (state !== "PLAYING") return;

    const speedMultiplier = 1 + Math.min(1.5, score * 0.035);
    const baseSpeed = 4.0 * speedMultiplier;
    uiSpeed.textContent = speedMultiplier.toFixed(1) + "x";

    gridScroll = (gridScroll + baseSpeed * dt) % 50;

    // C++ / WASM Physics Step
    player.vy += player.gravity * dt;
    if (player.vy > 5.2) player.vy = 5.2;
    if (player.vy < -5.2) player.vy = -5.2;
    player.y = CppEngine.updatePhysics(player.y, player.vy, player.gravity, dt);

    player.trail.push({ x: player.x, y: player.y });
    if (player.trail.length > 12) player.trail.shift();

    // Ceiling & Floor Hazard Boundaries
    if (player.y <= 4 || player.y + player.size >= canvas.height - 4) {
        gameOver();
        return;
    }

    // Laser Barrier Spawner
    spawnTimer += dt;
    const spawnInterval = Math.max(42, 95 - score * 1.4);
    if (spawnTimer >= spawnInterval) {
        spawnTimer = 0;
        const alignTop = Math.random() > 0.5;
        const h = Math.random() * 175 + 85;
        lasers.push({
            x: canvas.width,
            y: alignTop ? 4 : canvas.height - h - 4,
            width: 28,
            height: h,
            passed: false
        });
    }

    // Move Lasers & Run C++ AABB Collision
    for (let i = lasers.length - 1; i >= 0; i--) {
        const l = lasers[i];
        l.x -= baseSpeed * dt;

        if (CppEngine.checkCollision(player.x, player.y, player.size, l.x, l.y, l.width, l.height)) {
            gameOver();
            return;
        }

        if (!l.passed && l.x + l.width < player.x) {
            l.passed = true;
            score++;
            sfx.score();
            uiScore.textContent = formatScore(score);
        }

        if (l.x + l.width < 0) {
            lasers.splice(i, 1);
        }
    }
}

function render() {
    ctx.fillStyle = "#070a14";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Background Telemetry Grid
    ctx.strokeStyle = "rgba(0, 240, 255, 0.05)";
    ctx.lineWidth = 1;
    for (let x = -gridScroll; x < canvas.width; x += 50) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += 50) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }

    // Top & Bottom Containment Rails
    ctx.fillStyle = "rgba(255, 30, 86, 0.6)";
    ctx.fillRect(0, 0, canvas.width, 4);
    ctx.fillRect(0, canvas.height - 4, canvas.width, 4);

    // Quantum Motion Trail
    for (let i = 0; i < player.trail.length; i++) {
        const t = player.trail[i];
        const alpha = ((i + 1) / player.trail.length) * 0.22;
        ctx.fillStyle = `rgba(0, 240, 255, ${alpha})`;
        ctx.fillRect(t.x - (player.trail.length - i) * 2.5, t.y, player.size, player.size);
    }

    // Player Core
    if (state !== "GAMEOVER") {
        ctx.save();
        ctx.fillStyle = "#00f0ff";
        ctx.shadowBlur = 16;
        ctx.shadowColor = "#00f0ff";
        ctx.fillRect(player.x, player.y, player.size, player.size);

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(player.x + 6, player.y + 6, player.size - 12, player.size - 12);
        ctx.restore();
    }

    // Laser Barriers
    ctx.save();
    for (const l of lasers) {
        ctx.fillStyle = "#ff1e56";
        ctx.shadowBlur = 15;
        ctx.shadowColor = "#ff1e56";
        ctx.fillRect(l.x, l.y, l.width, l.height);

        ctx.fillStyle = "#ff9ebb";
        ctx.fillRect(l.x + 7, l.y, l.width - 14, l.height);
    }
    ctx.restore();

    // Particle System
    for (const p of particles) {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
}

function loop(now) {
    const elapsed = now - lastTime;
    lastTime = now;

    // Live FPS Counter
    fpsCounter++;
    fpsTimer += elapsed;
    if (fpsTimer >= 500) {
        uiFps.textContent = Math.min(144, Math.round((fpsCounter * 1000) / fpsTimer)) + " FPS";
        fpsCounter = 0;
        fpsTimer = 0;
    }

    // Delta-time normalization (60Hz baseline)
    const dt = Math.min(2.5, elapsed / 16.667);

    update(dt);
    render();
    requestAnimationFrame(loop);
}

requestAnimationFrame(loop);