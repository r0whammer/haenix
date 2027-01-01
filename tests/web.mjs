// Browser and process interop. Blood tests exercise the view and label policy.
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, readFileSync, statSync, readdirSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";

const [, , driver, executablePath, tmp] = process.argv;
const { chromium } = await import(driver);
const browser = await chromium.launch({ executablePath });
let previous;
try {
  for (let attempt = 0; attempt < 3; attempt++) {
    const root = tmp + (attempt ? "/new" : "/Café");
    const child = spawn("bash", [tmp + "/bundle/run", root, "0", "--composer", "--allow-plan",
      ...(attempt === 1 ? ["--allow-write"] : [])]);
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
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.route("**/*", route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
      await page.goto(origin);
      const field = page.locator("#key:enabled");
      const part = selector => page.locator("#composer " + selector);
      const click = selector => part(selector).click();
      const enter = async data => {
        await field.evaluate((input, key) => {input.value = key; input.form.requestSubmit()}, data);
      };
      if (previous) {
        await enter(previous);
        await page.getByText(/Access denied/).waitFor();
        assert.ok(await page.locator("#composer").isHidden());
      }
      await enter(key);
      await part(".mast").waitFor();
      assert.equal(await field.inputValue(), "");
      assert.equal(await page.locator("#setup,#workspace,#editor,[data-act=flake]").count(), 0);
      for (const api of ["setup","review","compute","switch","recovery"]) {
        const response = await fetch(origin + "api/" + api, {method:"POST", headers:{
          Origin:new URL(origin).origin, Authorization:"Bearer " + key,
          ["X-Haenix-" + api]:'{"action":"review"}',
        }});
        assert.equal(response.status,403);
      }
      if (attempt === 0) {
        assert.equal(await part(".identity span").textContent(),"Café");
        await click(".tabbar [data-view=map]");
        await part(".connection [data-jump=jellyfin]").waitFor();
        await click(".tabbar [data-view=assignments]");
        assert.equal(await part(".cell.assigned").getAttribute("aria-label"),"Media server for atlas");
      } else if (attempt === 1) {
        assert.deepEqual(readdirSync(root), []);
        await click("[data-act=rename]");
        await part("dialog input").fill("Home");
        await click("dialog .primary");
        await part(".rename").filter({hasText:"Home"}).waitFor();
        await click("[data-add=caddy]");
        await part(".problem").waitFor();
        await click("[data-act=review]");
        await part(".review").waitFor();
        assert.equal(await part("#trust").count(),0);
        await click(".review [data-jump=caddy]");
        await click(".problem [data-add=jellyfin]");
        await part(".edgeLabel").waitFor();
        await click(".tabbar [data-view=assignments]");
        await click("[data-act=register]");
        await part("dialog input").fill("atlas");
        await click("dialog .primary");
        await click(".cell");
        await part(".cell.assigned").waitFor();
        await click("[data-act=review]");
        await part("#trust").waitFor();
        assert.ok(await part("[data-act=save]").isDisabled());
        assert.deepEqual(readdirSync(root), []);
        await part("#trust").check();
        await click("[data-act=save]");
        await part(".metaLine").filter({hasText:"Saved haenix.nix"}).waitFor();
        assert.deepEqual(readdirSync(root), ["haenix.nix"]);
      } else {
        await part(".edgeLabel").waitFor();
        assert.equal(await part(".rename").textContent(),"Home");
        assert.match(await part(".root .machines").textContent(),/atlas/);
        await click("[data-act=review]");
        await part(".review").waitFor();
        assert.equal(await part("[data-act=save]").count(),0);
      }
      await page.locator("#disconnect").click();
      assert.ok(await field.evaluate(el => el === document.activeElement));
      assert.equal(await part(".mast").count(),0);
      assert.deepEqual(errors,[]);
      await page.close();
      previous = key;
    } finally {
      child.kill();
      await stopped;
    }
    assert.ok(!existsSync(path));
    await assert.rejects(fetch(origin));
  }
  console.log("Configuration editor, reconnect and authorization checks passed.");
} finally {
  await browser.close();
}
