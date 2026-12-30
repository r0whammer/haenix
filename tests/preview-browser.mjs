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
  for (const button of ["#all-options", "#browse-options"]) {
    assert.ok(await page.locator(button).evaluate(el => el.hidden));
  }
  const admin = JSON.stringify({ machine: "atlas", changes: [{ path: "users.owen.role", value: "admin" }] });
  for (const [route, payload, expected] of [
    ["review", { action: "review", request: admin, approval: "" }, "invalid"],
    ["options", { action: "expression", source: "true" }, "denied"],
    ["compute", { machine: "atlas", action: "evaluate" }, "denied"],
    ["compute", { machine: "atlas", action: "build" }, "denied"],
    ["switch", { machine: "atlas", action: "approve", digest: "0".repeat(64) }, "denied"],
  ]) {
    const headers = { Origin: new URL(url).origin, Authorization: "Bearer " + key };
    const data = JSON.stringify(payload);
    if (route === "options") headers["Content-Type"] = "application/json";
    else headers["X-Haenix-" + route] = data;
    const reply = await fetch(url + "api/" + route, {
      method: "POST", headers, redirect: "error", body: route === "options" ? data : undefined,
    });
    assert.ok(reply.ok);
    assert.equal((await reply.json()).code, expected);
  }

  const source = () => readFileSync("/session/atlas/machines/atlas/generated.nix", "utf8");
  const original = source();
  const click = name => page.getByRole("button", { name, exact: true }).click();
  await page.locator("#config [data-edit=system]").click();
  const zone = page.locator("#editor .edit-row").filter({ hasText: "time.timeZone" }).locator("select");
  for (const save of [false, true]) {
    assert.equal(await zone.inputValue(), "UTC");
    await zone.selectOption({ label: "Europe/Berlin" });
    await click("Review changes");
    await click("Review files");
    await click("Diff · machines/atlas/generated.nix");
    assert.equal(await page.locator("#edit-review details").count(), 1);
    const diff = await page.locator("#edit-review details[open] pre").innerText();
    assert.match(diff, /^- .*mkDefault "UTC";/m);
    assert.match(diff, /^\+ .*mkDefault "Europe\/Berlin";/m);
    if (!save) {
      await click("Cancel review");
      page.once("dialog", dialog => dialog.accept());
      await click("Discard draft");
      assert.equal(source(), original);
    } else {
      const published = page.waitForResponse(res => res.url() === url + "api/machines");
      await click("Accept and save");
      await published;
      assert.equal(source(), original.replace('mkDefault "UTC"', 'mkDefault "Europe/Berlin"'));
    }
  }
}
