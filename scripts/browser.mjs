// One isolated browser context per native server. Never print driver errors
// here, as they can contain form inputs.
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { once } from "node:events";

const [, , driver, executablePath, url, themeFile] = process.argv;
const { chromium } = await import(driver);
let browser;
try {
  const preview = process.env.HAENIX_BROWSER_SMOKE === "preview";
  browser = await chromium.launch({
    executablePath, headless: false, chromiumSandbox: true,
    args: process.env.HAENIX_DISPOSABLE_PREVIEW === "1" ? ["--ozone-platform=wayland"] : [],
    handleSIGINT: true, handleSIGTERM: true,
  });
  const page = await browser.newPage({ viewport: null });
  if (themeFile) await page.exposeBinding("haenixSetTheme", ({ frame }, value) => {
    if (frame !== page.mainFrame() || frame.url() !== url || !["system", "light", "dark"].includes(value)) return;
    try {
      const tmp = themeFile + "." + process.pid;
      writeFileSync(tmp, value, { flag: "wx", mode: 0o600 });
      renameSync(tmp, themeFile);
    } catch { console.error("Could not save the color theme."); }
  });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.locator("#key:enabled").waitFor({ state: "attached" });
  if (page.url() !== url) throw new Error();
  const key = readFileSync(0, "utf8");
  await page.evaluate(({ url, key }) => {
    if (location.href !== url || !/^[0-9a-f]{64}$/.test(key)) throw new Error();
    const field = document.getElementById("key");
    field.value = key;
    field.form.requestSubmit();
  }, { url, key });
  await page.locator("#workspace:visible, #setup:visible").waitFor();
  console.log("Haenix connected. Close the workspace tab to stop the server.");
  if (preview) {
    await page.locator("#theme").selectOption("dark");
    await page.waitForFunction(() => document.querySelector("#theme").value === "dark");
    const { checkPreview } = await import("../tests/preview-browser.mjs");
    await checkPreview(page, url, key);
    if (readFileSync(themeFile, "utf8") !== "dark") throw new Error();
    console.log("Preview interaction passed.");
    // Keep both sessions open until the process harness verifies their state.
    for (let i = 0; i < 1200 && !existsSync("/signal/release"); i++) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    if (!existsSync("/signal/release")) throw new Error();
  } else if (process.env.HAENIX_BROWSER_SMOKE === "parity") {
    if (!await page.evaluate(readFileSync("tests/gui.js", "utf8"))) throw new Error();
  } else if (process.env.HAENIX_BROWSER_SMOKE !== "1") await once(page, "close");
} catch {
  console.error("Could not open the private workspace. Check your graphical session or use scripts/web.sh.");
  process.exitCode = 1;
} finally {
  await browser?.close();
}
