// Browser and process interop. Blood tests exercise the view and label policy.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, readFileSync, statSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { checkPeople } from "./web-people.mjs";
import { checkSetup, readProject } from "./native.mjs";
import { checkReview, saveReviewed } from "./review.mjs";

const [, , driver, executablePath, tmp] = process.argv;
const { chromium } = await import(driver);
const browser = await chromium.launch({ executablePath });
let previous;
try {
  for (let attempt = 0; attempt < 5; attempt++) {
    const root = tmp + ["/Café", "/Café", "/v2/Café", "/new", "/people"][attempt];
    const child = spawn("bash", [tmp + "/bundle/run", root, "0", "--allow-plan",
      ...(attempt === 3 ? ["--allow-write"] : attempt === 4 ? ["--allow-write", "--allow-admin"] : [])]);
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
      const page = await browser.newPage({ viewport: { width: [1200, 360, 960, 1200, 1200][attempt], height: 800 } });
      page.setDefaultTimeout(6000);
      const requests = [];
      page.on("request", req => requests.push(req.url()));
      await page.addInitScript(() => {
        window.selections = [];
        window.addEventListener("haenix-select", event => window.selections.push(event.detail.machine));
      });
      await page.goto(origin);
      const field = page.getByLabel("Access key");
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
      if (attempt === 4) {
        await checkPeople(page, root);
        await page.close();
        continue;
      }
      if (attempt === 3) {
        const click = name => page.getByRole("button", { name, exact: true }).click();
        await click("New workspace");
        await page.locator("#setup-machine").fill("atlas");
        await click("Choose services");
        await page.locator("#setup-service").selectOption("https-local");
        await click("Review files");
        await checkSetup(page, root, "atlas");
        await page.locator("#setup-trust").check();
        await click("Save workspace");
        await page.getByRole("heading", { name: "atlas", exact: true }).waitFor();
        const before = readProject(root, "atlas");
        assert.match(before.generated, /time\.timeZone = lib\.mkDefault "UTC";/);
        assert.equal(before.local, "{}\n");
        await page.locator("#config [data-edit=system]").click();
        const zone = page.locator("#editor .edit-row").filter({ hasText: "time.timeZone" }).locator("select");
        await zone.selectOption({ label: "Europe/Berlin" });
        await click("Review changes");
        await page.getByText("Review ready. No files written.").waitFor();
        await click("Review files");
        await checkReview(page, tmp + "/haenix", root, zone);
        assert.deepEqual(readProject(root, "atlas"), before);
        const published = page.waitForResponse(res => res.url() === origin + "api/machines");
        await saveReviewed(page, root);
        await published;
        assert.ok(!existsSync(root + "/.haenix/pending.json"));
        assert.deepEqual(readProject(root, "atlas"), {
          ...before, generated: before.generated.replace('mkDefault "UTC"', 'mkDefault "Europe/Berlin"'),
        });
        await page.close();
        continue;
      }
      assert.ok(!/credentialRef|alice-login|storage|programs|approval|timeZone/.test(payload));
      await page.locator("#workspace").waitFor();
      assert.equal(await page.locator("#branch").textContent(), "hub-test");
      assert.equal(await page.locator("#system").textContent(), "NixOS · x86_64-linux");
      await page.evaluate(() => {
        window.addEventListener("haenix-edit", event => window.selectionEvent = event.detail);
        window.addEventListener("haenix-disconnect", () => window.disconnected = true);
      });
      assert.match(await page.locator("#scope").textContent(), /Read only/);
      assert.equal(await page.locator("#generation").textContent(), "Unavailable");
      await page.locator("#toggle").press("Enter");
      await page.locator("#inspector").waitFor();
      await page.keyboard.press("Escape");
      assert.ok(await page.locator("#toggle").evaluate(el => el === document.activeElement));
      assert.deepEqual(JSON.parse(payload).changes, []);
      assert.equal(await page.locator("#pending").textContent(), "0 pending workspace files");
      assert.equal(await page.locator("#changes li").count(), 0);
      await page.locator('#action[aria-controls="compute"]').press("Enter");
      assert.ok(await page.locator("#compute").evaluate(el => el === document.activeElement));
      assert.ok(await page.locator("#compute [data-compute=evaluate]").isDisabled());
      await page.keyboard.press("Escape");
      assert.ok(await page.locator('#deployment-links [aria-controls="compute"]').evaluate(el => el === document.activeElement));
      await page.locator("#refresh").click();
      await page.getByText("Snapshot refreshed.").waitFor();
      assert.ok(await page.locator("#review").isHidden());
      const initial = attempt === 2 ? "homelab" : "edge-7";
      assert.deepEqual(await page.evaluate(() => window.selections), [initial, initial]);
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
            await page.getByRole("combobox", { name: "Account", exact: true }).selectOption("bob");
            await page.locator("#editor .edit-row").filter({ hasText: "users.bob.programs.git" }).locator("input").check();
            await page.getByRole("button", { name: "Review changes", exact: true }).click();
            await page.getByText("Review ready. No files written.").waitFor();
            assert.match(await page.locator("#editor").innerText(), /programs.git.enable = true/);
            page.once("dialog", dialog => dialog.accept());
            await page.getByRole("button", { name: "Discard draft" }).click();
          }
          await page.locator("#home").press("Enter");
        }
      } else {
        await page.getByText(/No services selected/).waitFor();
        if (attempt === 0) {
          // Exercise the integration events independently of a live target.
          await page.evaluate(() => {
            window.emitHubEvent = (name, detail) => window.dispatchEvent(new CustomEvent("haenix-" + name,
              { detail: { machine: "edge-7", ...detail } }));
            window.emitHubEvent("observation", { generation: 17, step: 3, status: "Awaiting approval" });
          });
          assert.equal(await page.locator("#generation").textContent(), "17");
          assert.equal(await page.locator("li[aria-current=step]").textContent(), "Switch");
          await page.locator("#action").press("Enter");
          assert.ok(await page.locator("#operations").evaluate(el => el === document.activeElement));
          await page.evaluate(() => window.emitHubEvent("draft", { count: 3, digest: null, changes: {
            "services.jellyfin.enable": "true", "services.jellyfin.exposure": "lan",
            "services.jellyfin.route": "draft.example.test"
          }}));
          assert.equal(await page.locator("#domain").textContent(), "draft.example.test");
          assert.equal(await page.locator("#exposure").textContent(), "Unknown");
          assert.equal(await page.locator("#upstream").textContent(), "Unknown");
          await page.evaluate(() => window.emitHubEvent("draft", { count: 3, digest: "1".repeat(64), changes: {
            "services.jellyfin.enable": "true", "services.jellyfin.exposure": "lan",
            "services.jellyfin.route": "draft.example.test"
          }}));
          assert.equal(await page.locator("#exposure").textContent(), "LAN");
          assert.equal(await page.locator("#draft").textContent(), "3 unsaved settings");
          assert.equal(await page.locator("li[aria-current=step]").textContent(), "Review");
          await page.locator("#action").press("Enter");
          assert.deepEqual(await page.evaluate(() => window.selectionEvent), { machine: initial, section: "services" });
          await page.locator("#home").press("Enter");
          await page.evaluate(() => window.emitHubEvent("draft", { count: 1, digest: null,
            changes: { "services.jellyfin.enable": "true" } }));
          assert.equal(await page.locator(".nodes button:visible").count(), 1);
          await page.evaluate(() => window.emitHubEvent("draft", { count: 1, digest: null,
            changes: { "services.jellyfin.enable": "false" } }));
          assert.ok(await page.locator("#route").isHidden());
        }
        await page.getByRole("heading", { name: "edge-7", exact: true }).waitFor();
        await page.getByText("Café", { exact: true }).waitFor();
        await page.locator("#machines").selectOption("edge-8");
        assert.ok(await page.locator("#draft").isHidden());
        assert.equal(await page.locator("#generation").textContent(), "Unavailable");
        if (attempt === 0) {
          await page.evaluate(() => window.emitHubEvent("observation", { generation: 18, step: 4, status: "Late" }));
          assert.equal(await page.locator("#generation").textContent(), "Unavailable");
        }
      }
      assert.ok((await field.inputValue()).length === 0, "Session input was not cleared");
      for (let n = 0; n < 3; n++) {
        await page.locator("#refresh").click();
        await page.getByText("Snapshot refreshed.").waitFor();
      }
      await page.getByRole("heading", { name: attempt === 2 ? "homelab" : "edge-8", exact: true }).waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.ok(requests.every(url => url.startsWith(origin) && !url.includes(key)));
      if (attempt === 0) {
        // A manual flake warning still opens file review, even with no writes planned.
        await page.route("**/api/machines", route => route.fulfill({ json: {
          ...JSON.parse(payload), manualFlake: true,
        }}), { times: 2 });
        await page.locator("#refresh").click();
        await page.locator('#action[aria-controls="review"]:enabled').press("Enter");
        await page.locator("#manual").waitFor();
        await page.locator("#refresh").click();
        await page.getByText("Snapshot refreshed.").waitFor();
        assert.ok(await page.locator("#review").isVisible());
        await page.keyboard.press("Escape");
        assert.ok(await page.locator("#review").isHidden());
        // A names-only server still permits selection without inferring a plan.
        await page.route("**/api/machines", async route => {
          const { version, project, machines } = JSON.parse(payload);
          await route.fulfill({ json: { version, project, machines } });
        });
        await page.locator("#refresh").click();
        await page.getByText("Pending changes unavailable").waitFor();
        assert.ok(await page.locator("#action").isDisabled());
        assert.equal(await page.locator("#machines").inputValue(), "edge-8");
        // A save re-reads both capabilities and inventory, including an empty snapshot.
        await page.route("**/api/machines", route => route.fulfill({ json: {
          ...JSON.parse(payload), machines: [], details: [], changes: null, manualFlake: false,
          writable: true, trusted: true, admin: false
        }}));
        await page.evaluate(() => window.emitHubEvent("saved", { machine: "edge-8", digest: "test" }));
        await page.getByRole("heading", { name: "No machines yet" }).waitFor();
        assert.match(await page.locator("#scope").textContent(), /Save enabled.*Trusted evaluation/);
        assert.ok(await page.locator("#machines").isDisabled());
        assert.ok(await page.locator("#toggle").isDisabled());
        assert.equal(await page.evaluate(() => window.selections.at(-1)), "");
      }
      await page.getByRole("button", { name: "Close workspace" }).click();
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
