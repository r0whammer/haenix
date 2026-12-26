// Browser and process interop. Blood tests exercise the view and label policy.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, readFileSync, statSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";

const [, , driver, executablePath, tmp] = process.argv;
const { chromium } = await import(driver);
const browser = await chromium.launch({ executablePath });
let previous;
try {
  for (let attempt = 0; attempt < 2; attempt++) {
    const child = spawn("bash", [tmp + "/bundle/run", tmp + "/Café"]);
    const stopped = once(child, "exit");
    let log = "";
    for (const stream of [child.stdout, child.stderr]) stream.on("data", chunk => log += chunk);
    let origin, path;
    try {
      for (let i = 0; i < 100 && !origin; i++) {
        await delay(50);
        origin = log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
      }
      assert.ok(origin, "Server did not start");
      path = log.match(/Session file: (.*)/)?.[1];
      assert.equal(statSync(path).mode & 0o777, 0o600);
      const key = readFileSync(path, "utf8");
      assert.ok(/^[0-9a-f]{64}$/.test(key) && !log.includes(key));
      const page = await browser.newPage({ viewport: { width: attempt ? 360 : 1200, height: 800 } });
      page.setDefaultTimeout(6000);
      const requests = [];
      page.on("request", req => requests.push(req.url()));
      await page.goto(origin);
      const field = page.getByLabel("Session key");
      async function connect(token) {
        await page.locator("#key:enabled").waitFor();
        // Keep credentials out of Playwright's action logs on failure.
        await field.evaluate((input, value) => { input.value = value; }, token);
        await field.press("Enter");
      }
      await connect(previous ?? "0".repeat(64));
      await page.getByText(/Key rejected/).waitFor();
      await connect(key);
      await page.getByRole("heading", { name: "edge-7" }).waitFor();
      await page.getByText("Café", { exact: true }).waitFor();
      await page.getByRole("combobox").selectOption("edge-8");
      assert.ok((await field.inputValue()).length === 0, "Session input was not cleared");
      for (let n = 0; n < 3; n++) {
        await page.getByRole("button", { name: /Refresh/ }).click();
        await page.getByText("Snapshot refreshed.").waitFor();
      }
      await page.getByRole("heading", { name: "edge-8" }).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.ok(requests.every(url => url.startsWith(origin) && !url.includes(key)));
      await page.getByRole("button", { name: "Disconnect" }).click();
      assert.equal(await page.locator("#name").textContent(), "");
      assert.ok(await field.evaluate(el => el === document.activeElement));
      await page.close();
      previous = key;
    } finally {
      child.kill();
      await stopped;
    }
    assert.ok(!existsSync(path));
    await assert.rejects(fetch(origin));
  }
  console.log("Haenix browser checks passed.");
} finally {
  await browser.close();
}
