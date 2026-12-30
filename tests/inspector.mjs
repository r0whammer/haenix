// Browser-only checks against the native renderer and trusted Nix projection.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const [, , driver, executablePath, snapshots] = process.argv;
const [saved, draft] = readFileSync(snapshots, "utf8").trim().split("\n").map(JSON.parse);
const { chromium } = await import(driver);
const browser = await chromium.launch({ executablePath });
try {
  for (const width of [1280, 360]) {
    const page = await browser.newPage({ viewport: { width, height: 740 } });
    page.setDefaultTimeout(5000);
    await page.setContent('<section id="editor"><div class="edit-row"></div></section>');
    for (const path of ["web/app.css", "web/editor.css", "web/inspector.css"]) await page.addStyleTag({ path });
    await page.addScriptTag({ path: "web/inspector.js" });
    await page.evaluate(data => {
      window.update = systemInspector(document.querySelector(".edit-row"), data.fields[0], data);
    }, saved);
    const press = key => page.keyboard.press(key);
    const focused = () => page.locator(":focus").textContent();
    const mark = () => page.locator("mark").textContent();
    await press("Tab");
    assert.equal(await focused(), "View Nix");
    await press("Enter");
    assert.match(await mark(), /lib.mkDefault "UTC"/);
    await page.evaluate(() => update(null, true));
    assert.match(await page.locator("[role=status]").textContent(), /pending/);
    await page.evaluate(data => update(data, true), draft);
    assert.match(await mark(), /lib.mkDefault "Europe\/Berlin"/);
    assert.match(await page.locator("[role=status]").textContent(), /stale/);
    await press("Tab");
    assert.equal(await focused(), "Follow definition");
    await press("Enter");
    assert.match(await mark(), /America\/New_York/);
    await press("Escape");
    assert.equal(await focused(), "View Nix");
    await press("Enter");
    assert.match(await mark(), /America\/New_York/);
    await press("Shift+Tab");
    assert.equal(await focused(), "flake.nix");
    await press("Enter");
    assert.match(await page.locator("pre").textContent(), /machines\/homelab\/local.nix/);
    await press("Shift+Tab");
    assert.equal(await focused(), "local.nix");
    await press("Enter");
    assert.match(await mark(), /America\/New_York/);
    await press("Shift+Tab");
    assert.equal(await focused(), "generated.nix");
    await press("Enter");
    assert.match(await mark(), /Europe\/Berlin/);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.close();
  }
  console.log("System inspector keyboard checks passed.");
} finally {
  await browser.close();
}
