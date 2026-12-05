import { MODE_NAMES, SECTORS, pad } from "../core/constants.js";

const CHASSIS_NAMES = ["OCTA INTERCEPTOR", "DELTA VANGUARD", "VORTEX QUANTUM"];

export async function shareOrDownloadScoreCard({ score, best, orbs, sectorIdx, mode, chassisIdx, medalsCount, shareUrl }) {
  const c = document.createElement("canvas");
  c.width = 1200; c.height = 630;
  const ctx = c.getContext("2d");
  const sec = SECTORS[sectorIdx % SECTORS.length];

  // Deep space gradient backdrop
  const bg = ctx.createLinearGradient(0, 0, 1200, 630);
  bg.addColorStop(0, "#050714");
  bg.addColorStop(0.55, "#0d1028");
  bg.addColorStop(1, "#180926");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1200, 630);

  // Subtle sci-fi perspective grid lines
  ctx.strokeStyle = "rgba(56, 189, 248, 0.14)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    ctx.beginPath(); ctx.moveTo(600, 290); ctx.lineTo(i * 115 - 40, 630); ctx.stroke();
  }
  for (let y = 340; y < 630; y += 56) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1200, y); ctx.stroke();
  }

  // Outer glowing border frame
  ctx.strokeStyle = sec.accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, 1144, 574);

  // Header
  ctx.fillStyle = "#35f0c8";
  ctx.font = "700 22px monospace";
  ctx.fillText(`QUANTUM SHIFT v8.0 APEX  •  ${MODE_NAMES[mode] || "ENDLESS"} MODE`, 72, 92);

  // Big Score Readout
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 124px system-ui, sans-serif";
  ctx.fillText(pad(score), 68, 232);

  ctx.fillStyle = "#9e94be";
  ctx.font = "700 24px monospace";
  ctx.fillText(`PERSONAL BEST: ${pad(best)}`, 74, 282);

  // Right-side glowing orbital emblem
  ctx.save();
  ctx.translate(940, 250);
  ctx.strokeStyle = "#35f0c8"; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, 118, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = sec.accent; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, 0, 84, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = "#ffb938";
  ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Telemetry Cards Row
  const cards = [
    ["SECTOR REACHED", `SECTOR ${sectorIdx + 1} • ${sec.short}`, sec.accent],
    ["ORBS BANKED", `+${orbs}`, "#ffb938"],
    ["SHIP CHASSIS", CHASSIS_NAMES[chassisIdx % 3], "#35f0c8"],
    ["PILOT MEDALS", `${medalsCount} / 12`, "#c084fc"],
  ];
  cards.forEach(([lbl, val, col], idx) => {
    const x = 72 + idx * 270;
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    ctx.fillRect(x, 356, 250, 116);
    ctx.strokeStyle = "rgba(169, 139, 255, 0.32)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 356, 250, 116);
    ctx.fillStyle = "#9e94be";
    ctx.font = "700 16px monospace";
    ctx.fillText(lbl, x + 18, 392);
    ctx.fillStyle = col;
    ctx.font = "800 21px monospace";
    ctx.fillText(val, x + 18, 438);
  });

  // Footer CTA
  ctx.fillStyle = "#f5f2ff";
  ctx.font = "700 20px monospace";
  ctx.fillText("BEAT MY GHOST RUN  →  himanvic.github.io/Quantum-Gravity-Shift/", 72, 548);

  const blob = await new Promise((resolve) => c.toBlob(resolve, "image/jpeg", 0.86));
  if (!blob) return "failed";
  const file = new File([blob], "quantum-shift-score.jpg", { type: "image/jpeg" });

  // 1-Tap Native Mobile Share (WhatsApp / Discord / X)
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        title: `Quantum Shift — Score ${pad(score)}`,
        text: `I scored ${pad(score)} in Quantum Shift v8.0! Race my live ghost:`,
        url: shareUrl,
        files: [file],
      });
      return "shared";
    }
  } catch (err) {
    if (err && err.name === "AbortError") return "cancelled";
  }

  // Fallback: Instant JPG download
  const a = document.createElement("a");
  const objUrl = URL.createObjectURL(blob);
  a.href = objUrl;
  a.download = `quantum-shift-${pad(score)}.jpg`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
  return "downloaded";
}
