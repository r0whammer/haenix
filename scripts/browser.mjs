// One isolated browser context per native server. Never print driver errors
// here, as they can contain form inputs.
import { readFileSync } from "node:fs";
import { once } from "node:events";

const [, , driver, executablePath, url] = process.argv;
const { chromium } = await import(driver);
let browser;
try {
  browser = await chromium.launch({
    executablePath, headless: false, chromiumSandbox: true,
    handleSIGINT: true, handleSIGTERM: true,
  });
  const page = await browser.newPage({ viewport: null });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.locator("#key:enabled").waitFor();
  if (page.url() !== url) throw new Error();
  await page.evaluate(({ url, key }) => {
    if (location.href !== url || !/^[0-9a-f]{64}$/.test(key)) throw new Error();
    const field = document.getElementById("key");
    field.value = key;
    field.form.requestSubmit();
  }, { url, key: readFileSync(0, "utf8") });
  await page.locator("#workspace:visible, #setup:visible").waitFor();
  console.log("Haenix connected. Close the workspace tab to stop the server.");
  if (process.env.HAENIX_BROWSER_SMOKE === "parity") {
    if (!await page.evaluate(readFileSync("tests/gui.js", "utf8"))) throw new Error();
  } else if (process.env.HAENIX_BROWSER_SMOKE !== "1") await once(page, "close");
} catch {
  console.error("Could not open the private workspace. Check your graphical session or use scripts/web.sh.");
  process.exitCode = 1;
} finally {
  await browser?.close();
}
