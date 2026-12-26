// Browser and process interop. Blood tests exercise the view and label policy.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { copyFileSync, existsSync, readFileSync, statSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";

const [, , driver, executablePath, tmp] = process.argv;
const { chromium } = await import(driver);
const browser = await chromium.launch({ executablePath });
let previous;
try {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt === 2) copyFileSync("tests/fixtures/v2/haenix.json", tmp + "/Café/haenix.json");
    const child = spawn("bash", [tmp + "/bundle/run", tmp + "/Café", "0", "--allow-plan"]);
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
      const page = await browser.newPage({ viewport: { width: [1200, 360, 960][attempt], height: 800 } });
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
      const response = page.waitForResponse(res => res.url() === origin + "api/machines");
      await connect(key);
      const payload = await (await response).text();
      assert.ok(!/credentialRef|alice-login|storage|programs|approval|timeZone/.test(payload));
      await page.locator("#workspace").waitFor();
      assert.equal(await page.locator("#branch").textContent(), "hub-test");
      assert.equal(await page.locator("#system").textContent(), "NixOS · x86_64-linux");
      await page.evaluate(() => {
        window.addEventListener("haenix-edit", event => window.selectionEvent = event.detail);
        window.addEventListener("haenix-disconnect", () => window.disconnected = true);
      });
      await page.locator("#toggle").press("Enter");
      await page.locator("#inspector").waitFor();
      await page.keyboard.press("Escape");
      assert.ok(await page.locator("#toggle").evaluate(el => el === document.activeElement));
      await page.locator("#action").press("Enter");
      await page.locator("#review").waitFor();
      assert.equal(await page.locator("#changes li").count(), attempt === 2 ? 4 : 6);
      await page.locator("#refresh").click();
      await page.getByText("Snapshot refreshed.").waitFor();
      assert.ok(await page.locator("#review").isVisible());
      await page.keyboard.press("Escape");
      if (attempt === 2) {
        await page.getByText("media.example.test").waitFor();
        for (const colorScheme of ["dark", "light"]) {
          await page.emulateMedia({ colorScheme });
          assert.ok(await page.locator(".nodes button").evaluateAll(nodes =>
            nodes.length === 3 && nodes.every(node => node.clientWidth >= node.scrollWidth &&
              node.offsetTop === nodes[0].offsetTop)));
        }
        for (const [selector, section] of [["#domain", "caddy"], [".nodes button:last-child", "jellyfin"],
          [".rail [data-edit=people]", "people"], ["#config [data-edit=system]", "system"],
          ["#config [data-edit=services]", "services"]]) {
          await page.locator(selector).click();
          assert.deepEqual(await page.evaluate(() => window.selectionEvent), { machine: "homelab", section });
          if (section === "people") {
            await page.locator("#editor input[type=checkbox]").last().check();
            await page.getByRole("button", { name: "Review changes", exact: true }).click();
            await page.getByText("Review ready. No files written.").waitFor();
            assert.match(await page.locator("#editor").innerText(), /programs.git.enable = true/);
            await page.getByRole("button", { name: "Discard draft" }).click();
          }
          await page.locator("#home").press("Enter");
        }
      } else {
        await page.getByText(/No services selected/).waitFor();
        await page.getByRole("heading", { name: "edge-7" }).waitFor();
        await page.getByText("Café", { exact: true }).waitFor();
        await page.getByRole("combobox").selectOption("edge-8");
      }
      assert.ok((await field.inputValue()).length === 0, "Session input was not cleared");
      for (let n = 0; n < 3; n++) {
        await page.getByRole("button", { name: /Refresh/ }).click();
        await page.getByText("Snapshot refreshed.").waitFor();
      }
      await page.getByRole("heading", { name: attempt === 2 ? "homelab" : "edge-8" }).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.ok(requests.every(url => url.startsWith(origin) && !url.includes(key)));
      if (attempt === 0) {
        // A names-only server still permits selection without inferring a plan.
        await page.route("**/api/machines", async route => {
          const { version, project, machines } = JSON.parse(payload);
          await route.fulfill({ json: { version, project, machines } });
        });
        await page.locator("#refresh").click();
        await page.getByText("Pending changes unavailable").waitFor();
        assert.ok(await page.locator("#action").isDisabled());
        assert.equal(await page.locator("#machines").inputValue(), "edge-8");
      }
      await page.getByRole("button", { name: "Disconnect" }).click();
      assert.ok(await page.evaluate(() => window.disconnected));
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
