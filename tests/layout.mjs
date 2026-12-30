// Playwright host interop for the bundled Blood/Wasm workspace.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const [, , driver, executablePath, tmp] = process.argv;
const { chromium } = await import(driver);
const log = readFileSync(tmp + "/server.log", "utf8");
const origin = log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
assert.ok(origin, "Layout server did not start");
const key = readFileSync(log.match(/Session file: (.*)/)[1], "utf8");
const browser = await chromium.launch({ executablePath });
const page = await browser.newPage();
page.setDefaultTimeout(15000);
const loc = selector => page.locator(selector);
const button = name => page.getByRole("button", { name, exact: true });
const press = key => page.keyboard.press(key);
const ax = await page.context().newCDPSession(page);

async function checkAnnouncement(message) {
  const { nodes } = await ax.send("Accessibility.getFullAXTree");
  const parents = new Map(nodes.map(node => [node.nodeId, node]));
  for (const node of nodes) {
    if (node.ignored || node.role.value !== "StaticText" || !message.test(node.name?.value ?? "")) continue;
    for (let p = parents.get(node.parentId); p; p = parents.get(p.parentId)) {
      if (p.ignored || p.role.value !== "status") continue;
      if (p.properties.some(prop => prop.name === "live" && prop.value.value === "polite")) return;
    }
  }
  assert.fail("Expected a polite status update for " + message);
}

async function focused(target) {
  return target.evaluateAll(nodes => nodes.includes(document.activeElement));
}

async function tabTo(target) {
  await target.waitFor();
  for (let i = 0; i < 100; i++) {
    if (await focused(target)) {
      assert.ok(await target.evaluate(el => {
        const style = getComputedStyle(el);
        const box = el.getBoundingClientRect();
        return el.matches(":focus-visible") && style.outlineStyle !== "none" &&
          parseFloat(style.outlineWidth) >= 2 && box.left >= 0 && box.right <= innerWidth &&
          box.bottom > 0 && box.top < innerHeight;
      }), "Missing visible keyboard focus on " + target);
      return;
    }
    await press("Tab");
  }
  assert.fail("Keyboard cannot reach " + target);
}

async function activate(target) {
  await tabTo(target);
  await press("Enter");
}

async function matrix(stage) {
  for (const colorScheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme });
    for (const width of [320, 390, 680, 681, 900, 960, 1000, 1040, 1041, 1099, 1100, 1120, 1121, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      const errors = await page.evaluate(() => {
        const errors = [];
        const visible = selector => [...document.querySelectorAll(selector)].filter(el => el.getClientRects().length);
        if (document.documentElement.scrollWidth > innerWidth) errors.push("document overflow");
        for (const el of visible("[aria-labelledby], [aria-describedby], label[for]")) {
          for (const attr of ["aria-labelledby", "aria-describedby", "for"]) {
            const ids = el.getAttribute(attr);
            if (!ids) continue;
            for (const id of ids.trim().split(/\s+/)) {
              if (document.querySelectorAll("#" + CSS.escape(id)).length !== 1)
                errors.push("missing or ambiguous " + attr + " target " + id);
            }
          }
        }
        for (const title of visible("#name")) {
          const box = title.getBoundingClientRect();
          const hero = title.closest(".hero").getBoundingClientRect();
          if (box.left < hero.left || box.right > hero.right || title.scrollWidth > title.clientWidth + 1)
            errors.push("machine heading overflow");
        }
        for (const el of visible("button, input, select, summary, pre, [role=tab]")) {
          const box = el.getBoundingClientRect();
          if (box.left < 0 || box.right > innerWidth ||
              (el.scrollWidth > el.clientWidth + 1 && !el.matches("input, select") &&
               !["auto", "scroll"].includes(getComputedStyle(el).overflowX)))
            errors.push(el.id || el.className || el.tagName);
        }
        const nodes = visible(".nodes button");
        for (const node of nodes) {
          const subtitle = node.querySelector("small");
          const title = document.createRange();
          title.selectNodeContents(node.querySelector("span"));
          title.setEndBefore(subtitle);
          if (!subtitle.textContent || subtitle.getBoundingClientRect().top < title.getBoundingClientRect().bottom)
            errors.push("route labels overlap");
          if (innerWidth >= 900 && node.offsetTop !== nodes[0].offsetTop) errors.push("route row");
          if (innerWidth <= 390 && node.offsetLeft !== nodes[0].offsetLeft) errors.push("route column");
        }
        if (visible(".rail").length) {
          const expanded = innerWidth > 1120 && !visible("#inspector").length;
          if (!!visible("#home span").length !== expanded) errors.push("rail collapse");
        }
        return errors;
      });
      assert.deepEqual(errors, [], stage + " " + colorScheme + " " + width + ": " + errors.join(", "));
      if ([320, 390, 1280, 1920].includes(width)) {
        const { nodes } = await ax.send("Accessibility.getFullAXTree");
        for (const node of nodes) {
          if (!node.ignored && ["button", "textbox", "combobox", "checkbox", "tab"].includes(node.role.value))
            assert.ok(node.name?.value.trim(), stage + " unnamed " + node.role.value);
        }
      }
    }
  }
  console.log(stage + " passed");
}

async function connect(token) {
  await tabTo(loc("#key:enabled"));
  // Avoid putting the ephemeral key in Playwright keyboard diagnostics.
  await loc("#key").evaluate((field, value) => { field.value = value; }, token);
  await press("Enter");
}

try {
  console.log("Chromium " + browser.version());
  await page.goto(origin);
  await connect("0".repeat(64));
  await loc("#status[role=status]").filter({ hasText: /Key rejected/ }).waitFor();
  await checkAnnouncement(/Key rejected/);
  await matrix("denied");
  let resume;
  const gate = new Promise(resolve => { resume = resolve; });
  await page.route("**/api/machines", async route => {
    await gate;
    await route.continue();
  }, { times: 1 });
  await connect(key);
  await loc("#status[role=status]").filter({ hasText: /Reading project/ }).waitFor();
  await checkAnnouncement(/Reading project/);
  assert.ok(await loc("#auth button").isDisabled());
  // Release the request before the app's ten second network timeout.
  assert.ok(await loc("#status").isVisible());
  resume();
  await button("New project").waitFor();
  await activate(loc("#setup-cancel"));
  assert.ok(await focused(loc("#start-setup")));
  assert.ok(await loc("#machines").isDisabled() && await loc("#toggle").isDisabled());
  await matrix("empty");
  await page.setViewportSize({ width: 390, height: 800 });
  await page.emulateMedia({ forcedColors: "active" });
  assert.ok(await page.evaluate(() => matchMedia("(forced-colors: active)").matches));
  await activate(loc("#start-setup"));
  await activate(button("New project"));
  await tabTo(loc("#setup-machine"));
  await press("Tab");
  assert.ok(!await focused(loc("#setup-machine")));
  await press("Shift+Tab");
  assert.ok(await focused(loc("#setup-machine")), "reverse navigation must return to the machine field");
  await page.emulateMedia({ forcedColors: "none" });
  await page.keyboard.type("Bad name");
  await activate(button("Choose services"));
  assert.ok(await focused(loc("#setup-machine:invalid")));
  await matrix("invalid machine");
  await press("Control+a");
  const machine = "edge-" + "a".repeat(58);
  await page.keyboard.type(machine);
  await activate(button("Choose services"));
  await tabTo(loc("#setup-service"));
  await press("Home");
  await press("ArrowDown");
  await press("ArrowDown");
  assert.equal(await loc("#setup-service").inputValue(), "https-local");
  await activate(button("Review files"));
  await button("Save project").waitFor();
  assert.ok(await button("Save project").isDisabled());
  await matrix("guide review");
  await tabTo(loc("#setup-trust"));
  await press("Space");
  await activate(button("Save project"));
  await page.getByRole("heading", { name: machine, exact: true }).waitFor();
  assert.equal(await loc(".nodes button:visible").count(), 3);
  assert.ok(await loc("#home[aria-current=page]").isVisible());
  await matrix("hub");
  await tabTo(loc("#theme"));
  const paper = () => loc("#overview").evaluate(el => getComputedStyle(el).backgroundColor);
  const systemDark = await paper();
  await press("Home");
  await press("ArrowDown");
  assert.equal(await loc("#theme").inputValue(), "light");
  const light = await paper();
  assert.notEqual(light, systemDark);
  await page.emulateMedia({ colorScheme: "light" });
  await press("End");
  assert.equal(await paper(), systemDark);
  await press("Home");
  assert.equal(await paper(), light);
  await ax.send("Emulation.setPageScaleFactor", { pageScaleFactor: 2 });
  await page.waitForFunction(() => visualViewport.scale === 2);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await ax.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1 });
  await page.setViewportSize({ width: 390, height: 800 });
  await activate(loc("#toggle"));
  assert.ok(await focused(loc("#inspector")));
  assert.equal(await loc("#toggle").getAttribute("aria-expanded"), "true");
  await matrix("inspector");
  await page.setViewportSize({ width: 390, height: 800 });
  await press("Tab");
  assert.ok(await focused(loc("#close")));
  await press("Escape");
  assert.ok(await focused(loc("#toggle")));
  assert.equal(await loc("#toggle").getAttribute("aria-expanded"), "false");
  await activate(loc("#config [data-edit=system]"));
  const zone = loc("#editor .edit-row").filter({ hasText: "time.timeZone" }).locator("select");
  await tabTo(zone);
  await press("e");
  assert.notEqual(await zone.inputValue(), "UTC");
  await activate(button("Review changes"));
  await page.getByText("Review ready. No files written.").waitFor();
  await activate(button("Review files"));
  await button("Accept and save").waitFor();
  await activate(loc("#edit-review summary").first());
  await loc("#edit-review pre").first().waitFor();
  await matrix("file review");
  await page.setViewportSize({ width: 390, height: 800 });
  await tabTo(button("Accept and save"));
  await activate(button("Cancel review"));
  assert.ok(await focused(button("Review files")));
  await page.route("**/api/review", route => route.fulfill({ json: { code: "stale" } }), { times: 1 });
  await activate(button("Review files"));
  await loc("#editor [role=status]").filter({ hasText: /Snapshot changed/ }).waitFor();
  await checkAnnouncement(/Snapshot changed/);
  assert.ok(await zone.isDisabled());
  await matrix("stale draft");
  await activate(loc("#home"));
  await loc("#progress[role=status]:not(:empty)").waitFor();
  await page.getByText(/snapshot may be stale/i).waitFor();
  if (await loc("#deployment-links").count()) {
    await page.setViewportSize({ width: 390, height: 800 });
    async function openPanel(id) {
      await activate(loc("#deployment"));
      assert.ok(await focused(loc("#deployment-links")));
      assert.equal(await loc(".rail [aria-current=page]").getAttribute("id"), "deployment");
      await activate(loc("#deployment-links [aria-controls=" + id + "]"));
      assert.ok(await focused(loc("#" + id)));
    }
    await openPanel("compute");
    await loc("#compute [data-compute=status]").waitFor();
    assert.ok(await loc("[data-compute=evaluate]").isDisabled());
    await page.route("**/api/compute", route => route.fulfill({ json: {
      machine, code: "failed", snapshot: "a".repeat(64), action: "evaluate", serial: 1,
      diagnostics: [{ optionPath: "time.timeZone", message: "Invalid zone.", action: "Review the setting." }],
      definitions: [], trusted: false, evaluate: false, build: false
    }}), { times: 1 });
    await activate(loc("[data-compute=status]"));
    await loc("#compute [role=status][data-code=failed]").filter({ hasText: /Nix check failed/ }).waitFor();
    await checkAnnouncement(/Nix check failed/);
    await openPanel("switch-panel");
    await loc("#switch-panel [role=status]").filter({ hasText: /Switch unavailable/ }).waitFor();
    await tabTo(button("Refresh review"));
    await openPanel("recovery-panel");
    await loc("#recovery-panel [role=status]").filter({ hasText: /No generation history/ }).waitFor();
    await tabTo(button("Refresh recovery"));
    await matrix("failed validation, denied switch and empty recovery");
    assert.ok(await loc("#home").evaluate(el => el.getBoundingClientRect().top >= 0));
    await press("Escape");
    assert.ok(await focused(loc("#deployment-links [aria-controls=recovery-panel]")));
    await press("Escape");
    assert.ok(await focused(loc("#deployment")));
    await activate(loc("#home"));
    assert.equal(await loc(".rail [aria-current=page]").getAttribute("id"), "home");
  } else console.log("Deployment navigation absent in this bundle");
  await page.context().setOffline(true);
  await activate(loc("#refresh"));
  await loc("#status[role=status]").filter({ hasText: /Offline/ }).waitFor();
  await checkAnnouncement(/Offline/);
  assert.ok(await focused(loc("#key")));
  await matrix("offline");
} finally {
  await browser.close();
}
