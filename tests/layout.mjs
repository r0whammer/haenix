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
const part = selector => loc("#composer " + selector);
const press = key => page.keyboard.press(key);
async function tabTo(target) {
  for (let i=0; i<60; i++) {
    if (await target.evaluate(el => el === el.getRootNode().activeElement)) return;
    await press("Tab");
  }
  throw new Error("Unreachable keyboard control");
}
async function fits() {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  for (const node of await part(".node").all()) {
    const box = await node.boundingBox();
    assert.ok(box && box.x >= 0 && box.x + box.width <= page.viewportSize().width);
  }
}
try {
  await page.goto(origin);
  await loc("#key:enabled").evaluate((el,key) => {el.value=key; el.form.requestSubmit()},key);
  await part(".mast").waitFor();
  await tabTo(part(".rename"));
  await press("Enter");
  await part("dialog input").waitFor();
  await press("Control+a");
  await page.keyboard.type("Media server");
  await press("Enter");
  await part(".rename").filter({hasText:"Media server"}).waitFor();
  for (const id of ["caddy","jellyfin"]) {
    await tabTo(part(".libraryItem[data-add=" + id + "]"));
    await press("Enter");
    await part("[data-node=" + id + "]").waitFor();
  }
  await part(".edgeLabel").waitFor();
  for (const width of [1280,950,720,580,390,360]) {
    await page.setViewportSize({width,height:800});
    for (const view of ["editor","map","assignments"]) {
      await part(".tabbar [data-view=" + view + "]").click();
      await fits();
    }
  }
  await tabTo(part("[data-act=review]"));
  await press("Enter");
  await part("#trust").waitFor();
  await fits();
  await tabTo(part("#trust"));
  await press("Space");
  assert.ok(await part("[data-act=save]").isEnabled());
  await tabTo(part("[data-act=save]"));
  await press("Escape");
  assert.equal(await part(".review").count(),0);
  console.log("Composition layout and keyboard checks passed.");
} finally { await browser.close(); }
