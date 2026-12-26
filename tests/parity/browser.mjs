// Host interop only. Keep the session out of argv and the captured responses.
import { readFileSync, writeFileSync } from "node:fs";

const [, , out, executablePath, driver] = process.argv;
const { chromium } = await import(driver);
const browser = await chromium.launch({ executablePath });
try {
  const page = await browser.newPage();
  await page.goto(readFileSync(out + "/url", "utf8").trim());
  const result = await page.evaluate(async token => {
    const bare = await fetch("/api/plan", { method: "POST" });
    const plan = await fetch("/api/plan", {
      method: "POST", headers: { Authorization: "Bearer " + token },
    });
    return { bare: bare.status, status: plan.status, body: await plan.json() };
  }, readFileSync(out + "/session", "utf8"));
  writeFileSync(out + "/browser", JSON.stringify(result));
} finally {
  await browser.close();
}
