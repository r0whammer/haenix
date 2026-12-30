// Chromium and stdio interop on the same disposable project.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chmodSync, readFileSync, statSync, writeFileSync } from "node:fs";

export async function checkReview(page, binary, root, zone) {
  const review = page.locator("#edit-review");
  const click = name => review.getByRole("button", { name, exact: true }).click();
  await review.getByText(/Change the default time zone from UTC to Europe\/Berlin/).waitFor();
  await click("time.timeZone");
  assert.ok(await zone.evaluate(el => el === document.activeElement));
  await click("Diff · machines/atlas/generated.nix");
  const diff = await review.locator("details[open] pre").innerText();
  assert.match(diff, /^--- a\/machines\/atlas\/generated.nix/);
  assert.match(diff, /^- .*mkDefault "UTC";/m);
  assert.match(diff, /^\+ .*mkDefault "Europe\/Berlin";/m);
  assert.equal(await review.locator("details").count(), 1);
  const draft = { machine: "atlas", changes: [{ path: "time.timeZone", value: "Europe/Berlin" }] };
  const cli = JSON.parse(execFileSync(binary, ["plan", root, "--draft", JSON.stringify(draft)]));
  const input = [
    { id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {},
      clientInfo: { name: "review", version: "1" } } },
    { method: "notifications/initialized" },
    { id: 2, method: "tools/call", params: { name: "plan", arguments: draft } },
  ].map(message => JSON.stringify({ jsonrpc: "2.0", ...message }) + "\n").join("");
  const lines = execFileSync(binary, ["mcp", root], { input, encoding: "utf8" }).trim().split("\n");
  assert.deepEqual(JSON.parse(lines[1]).result.structuredContent, cli);
  assert.deepEqual(cli.paths, ["machines/atlas/generated.nix"]);
  assert.match(cli.digest, /^[a-f0-9]{64}$/);
  await review.getByText("Plan " + cli.digest, { exact: true }).waitFor();
  await click("Cancel review");
  assert.equal(await review.locator("details").count(), 0);
  await page.locator("#refresh").click();
  await page.locator("#status", { hasText: "Snapshot refreshed." }).waitFor();
  await click("Review files");
  await review.getByText("Plan " + cli.digest, { exact: true }).waitFor();
}

export async function saveReviewed(page, root, review = page.locator("#edit-review")) {
  const click = name => review.getByRole("button", { name, exact: true }).click();
  if (process.getuid() === 0) return click("Accept and save");
  // Allow the journal write but interrupt publication of the generated module.
  const directory = root + "/machines/atlas";
  const generated = directory + "/generated.nix";
  const local = directory + "/local.nix";
  const journal = root + "/.haenix/pending.json";
  const before = readFileSync(generated, "utf8");
  const original = readFileSync(local, "utf8");
  const plan = await review.getByText(/^Plan [a-f0-9]{64}$/).innerText();
  const mode = statSync(directory).mode & 0o777;
  chmodSync(directory, 0o555);
  try {
    await click("Accept and save");
    await review.getByText(/A (write|save) was interrupted/).waitFor();
  } finally {
    chmodSync(directory, mode);
  }
  const receipt = readFileSync(journal, "utf8");
  const journalMode = statSync(journal).mode & 0o777;
  chmodSync(journal, 0);
  try {
    await click("Resume accepted save");
    await review.getByText(/Could not verify the workspace|Unable to verify the operation/).waitFor();
    await review.getByText(plan, { exact: true }).waitFor();
    assert.equal(readFileSync(generated, "utf8"), before);
  } finally {
    chmodSync(journal, journalMode);
  }
  assert.equal(readFileSync(journal, "utf8"), receipt);
  const edited = "# hand edit\n" + original;
  writeFileSync(local, edited);
  try {
    await click("Resume accepted save");
    await review.getByText(/A guarded file changed/).waitFor();
    await review.getByText(plan, { exact: true }).waitFor();
    assert.equal(readFileSync(local, "utf8"), edited);
    assert.equal(readFileSync(generated, "utf8"), before);
    assert.equal(readFileSync(journal, "utf8"), receipt);
  } finally {
    writeFileSync(local, original);
  }
  // Reconciliation alone must not publish anything.
  assert.equal(readFileSync(generated, "utf8"), before);
  assert.equal(readFileSync(journal, "utf8"), receipt);
  await click("Resume accepted save");
}
