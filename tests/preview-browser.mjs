// Exercise the real loopback grants and Chromium controls in the isolated launcher.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { networkInterfaces } from "node:os";

export async function checkPreview(page, url, key) {
  assert.equal(process.env.HAENIX_TEST_PRIVATE, undefined);
  assert.equal(process.env.DISPLAY, undefined);
  assert.deepEqual(Object.keys(networkInterfaces()), ["lo"]);
  for (const path of ["/mnt/c", "/nix/var", "/etc/nixos", "/work/.git", "/run/WSL"]) {
    assert.ok(!existsSync(path));
  }
  assert.equal(await page.locator("#setup, #editor, [data-act=flake]").count(), 0);
  for (const route of ["setup", "review", "options", "compute", "switch", "recovery"]) {
    const headers = { Origin: new URL(url).origin, Authorization: "Bearer " + key };
    if (route === "options") headers["Content-Type"] = "application/json";
    else headers["X-Haenix-" + route] = '{"action":"read"}';
    const reply = await fetch(url + "api/" + route, {
      method: "POST", headers, redirect: "error", body: route === "options" ? "{}" : undefined,
    });
    assert.equal(reply.status, 403);
  }
  const source = () => readFileSync("/session/atlas/haenix.nix", "utf8");
  const original = source();
  await page.locator("[data-node=essentials]").click();
  await page.locator("[data-scope=shared]").click();
  const zone = page.locator("#opt-zone");
  assert.equal(await zone.inputValue(), "UTC");
  await zone.selectOption("Europe/Berlin");
  await page.locator(".draft").waitFor();
  await page.locator("[data-act=review]").click();
  await page.locator("#trust").waitFor();
  assert.ok(await page.locator("[data-act=save]").isDisabled());
  assert.equal(source(), original);
  await page.locator("[data-act=undo]").click();
  await page.locator(".draft").waitFor({state:"detached"});
  assert.equal(await zone.inputValue(), "UTC");
  await page.locator("[data-act=redo]").click();
  await page.locator(".draft").waitFor();
  await page.locator("[data-act=review]").click();
  await page.locator("#trust").check();
  await page.locator("[data-act=save]").click();
  await page.locator(".metaLine").filter({hasText:"Saved haenix.nix"}).waitFor();
  assert.equal(source(), original.replace('zone = "UTC"', 'zone = "Europe/Berlin"'));
}
