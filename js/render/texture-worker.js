self.onmessage = async () => {
  try {
    if (typeof OffscreenCanvas === "undefined") {
      self.postMessage({ ok: false });
      return;
    }
    const c = new OffscreenCanvas(512, 512);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#0b0818"; ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = "rgba(169, 139, 255, 0.24)"; ctx.lineWidth = 3;
    for (let i = 0; i <= 512; i += 128) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
    ctx.fillStyle = "rgba(53, 240, 200, 0.34)";
    ctx.fillRect(168, 0, 4, 512); ctx.fillRect(340, 0, 4, 512);
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    for (let y = 16; y < 512; y += 64) { ctx.fillRect(24, y, 92, 6); ctx.fillRect(396, y, 92, 6); }

    const r = new OffscreenCanvas(256, 256);
    const rctx = r.getContext("2d");
    rctx.fillStyle = "#363636"; rctx.fillRect(0, 0, 256, 256);
    rctx.fillStyle = "#181818";
    for (let i = 0; i < 40; i++) rctx.fillRect((i * 53) % 256, (i * 97) % 256, 48, 22);

    const h = new OffscreenCanvas(256, 256);
    const hctx = h.getContext("2d");
    hctx.fillStyle = "#1a0a18"; hctx.fillRect(0, 0, 256, 256);
    hctx.strokeStyle = "#ff3d7f"; hctx.lineWidth = 18;
    for (let i = -256; i < 512; i += 52) {
      hctx.beginPath(); hctx.moveTo(i, 0); hctx.lineTo(i + 256, 256); hctx.stroke();
    }
    hctx.strokeStyle = "#ffffff"; hctx.lineWidth = 6; hctx.strokeRect(8, 8, 240, 240);

    const [trackMap, trackRough, hazardMap] = await Promise.all([
      createImageBitmap(c), createImageBitmap(r), createImageBitmap(h),
    ]);
    self.postMessage({ ok: true, trackMap, trackRough, hazardMap }, [trackMap, trackRough, hazardMap]);
  } catch (_) {
    self.postMessage({ ok: false });
  }
};
