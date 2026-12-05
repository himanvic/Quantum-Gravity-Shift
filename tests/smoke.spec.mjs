import { chromium } from "playwright";

const URL = "http://127.0.0.1:8080/";
const viewports = [
  { name: "mobile-360", width: 360, height: 800, isMobile: true, hasTouch: true },
  { name: "desktop-1440", width: 1440, height: 900, isMobile: false, hasTouch: false },
];

const browser = await chromium.launch();
let failed = false;

for (const vp of viewports) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.isMobile, hasTouch: vp.hasTouch });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => { if (msg.type() === "error") errors.push(msg.text()); });

  await page.goto(URL, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => {
    const btn = document.getElementById("lobbyLaunchBtn");
    return btn && !btn.disabled && btn.textContent.trim().length > 0;
  }, { timeout: 6000 });

  if (errors.length > 0) {
    console.error(`FAIL [${vp.name}]: console/page errors:`, errors);
    failed = true;
  } else {
    console.log(`PASS [${vp.name}]: Launch Bay unlocked cleanly with 0 console errors`);
  }
  await ctx.close();
}

await browser.close();
process.exit(failed ? 1 : 0);
