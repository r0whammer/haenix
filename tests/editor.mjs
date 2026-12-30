// Isolated browser boundary. Control transport timing to exercise stale replies.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const [, , driver, executablePath, wasm] = process.argv;
const { chromium } = await import(driver);
const browser = await chromium.launch({ executablePath });
try {
  const page = await browser.newPage({ viewport: { width: 360, height: 740 } });
  page.setDefaultTimeout(5000);
  await page.setContent('<section id="editor" hidden></section><button id="disconnect">Disconnect</button>');
  for (const path of ["web/app.css", "web/editor.css"]) await page.addStyleTag({ path });
  await page.evaluate(async bytes => {
    window.hub = (await WebAssembly.instantiate(new Uint8Array(bytes))).instance.exports;
    const meta = { defaultValue: null, effective: null, source: null };
    window.snapshot = {
      fields: [
        { ...meta, path: "users.alice.programs.git", label: "Git for Alice",
          choices: ["false", "true"], saved: "true", source: "programs.git.enable = true;" },
        { ...meta, path: "services.media.exposure", label: "Exposure",
          choices: ["local", "lan"], saved: "local", source: "Saved local policy" },
        { ...meta, path: "time.timeZone", label: "Time zone", choices: [],
          saved: "UTC", defaultValue: "UTC", effective: "America/New_York", source: "<b>override</b>" },
      ], diagnostics: [], digest: null, diff: ""
    };
    window.calls = [];
    window.drafts = [];
    addEventListener("haenix-draft", event => drafts.push(event.detail));
    window.editorRequest = (machine, changes, signal) =>
      Object.keys(changes).length ? new Promise(resolve => calls.push({ machine, changes, signal, resolve })) : snapshot;
    window.openPanel = (machine, section) =>
      dispatchEvent(new CustomEvent("haenix-edit", { detail: { machine, section } }));
  }, [...readFileSync(wasm)]);
  await page.addScriptTag({ path: "web/editor.js" });
  await page.evaluate(() => openPanel("homelab", "homes"));
  const focused = locator => locator.evaluate(element => document.activeElement === element);
  const git = page.getByRole("checkbox");
  const exposure = page.getByRole("combobox");
  const network = page.locator(".edit-row").filter({ has: exposure }).locator("pre");
  const review = page.getByRole("button", { name: "Review changes" });
  assert.ok(await focused(git));
  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  const toggle = page.getByRole("button", { name: "View Nix" }).first();
  assert.ok(await focused(toggle));
  await page.keyboard.press("Enter");
  assert.ok(await focused(page.locator("pre").first()));
  await page.keyboard.press("Escape");
  assert.ok(await focused(toggle));
  await page.keyboard.press("Tab");
  assert.ok(await focused(exposure));
  await page.keyboard.press("ArrowDown");
  assert.equal(await exposure.inputValue(), "lan");
  await page.getByText(/Effective · America\/New_York/).waitFor();
  await page.getByRole("button", { name: "View Nix" }).last().click();
  await page.getByText("<b>override</b>").waitFor();
  await page.keyboard.press("Escape");
  await review.press("Enter");
  assert.deepEqual(await page.evaluate(() => calls[0].changes),
    { "users.alice.programs.git": "false", "services.media.exposure": "lan" });
  await page.keyboard.press("Enter");
  assert.ok(await page.evaluate(() => calls[0].signal.aborted));
  assert.ok(await focused(review));
  await review.press("Enter");
  await page.evaluate(() => calls[0].resolve({ ...snapshot, diff: "obsolete", digest: "old" }));
  assert.equal(await page.getByText("obsolete").count(), 0);
  await page.evaluate(() => calls[1].resolve({ ...snapshot, diagnostics: ["Nix evaluation failed"] }));
  await page.getByText("Nix evaluation failed").waitFor();
  assert.match(await network.textContent(), /Exposure unknown/);
  assert.ok(await focused(review));
  assert.equal(await page.getByText("Source diff").count(), 0);
  await review.press("Enter");
  await page.evaluate(() => calls[2].resolve({ ...snapshot, digest: "a".repeat(64), diff: "- true\n+ false",
    fields: snapshot.fields.map(f => f.path.endsWith(".exposure") ? { ...f, source: "Reviewed LAN policy" } : f) }));
  assert.equal(await network.textContent(), "Reviewed LAN policy");
  await page.getByText("Source diff").waitFor();
  assert.deepEqual(await page.evaluate(() => drafts.at(-1)), {
    machine: "homelab", count: 2, changes: await page.evaluate(() => calls[2].changes), digest: "a".repeat(64)
  });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.evaluate(() => { openPanel("other", "services"); openPanel("homelab", "homes"); });
  assert.equal(await git.isChecked(), false);
  assert.equal(await page.evaluate(() => drafts.at(-1).digest), "a".repeat(64));
  await git.press("Space");
  assert.equal(await page.evaluate(() => drafts.at(-1).digest), null);
  assert.equal(await page.getByText("Source diff").count(), 0);
  await page.getByRole("button", { name: "Discard draft" }).press("Enter");
  assert.equal(await exposure.inputValue(), "lan");
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Discard draft" }).press("Enter");
  assert.equal(await exposure.inputValue(), "local");
  assert.equal(await network.textContent(), "Saved local policy");
  assert.ok(await review.isDisabled());
  await git.press("Space");
  await review.press("Enter");
  await exposure.press("ArrowDown");
  assert.ok(await page.evaluate(() => calls[3].signal.aborted));
  await review.press("Enter");
  await page.evaluate(() => dispatchEvent(new Event("haenix-disconnect")));
  assert.ok(await page.evaluate(() => calls[4].signal.aborted));
  await page.evaluate(() => calls[4].resolve({ ...snapshot, diff: "obsolete", digest: "old" }));
  assert.equal(await page.locator("#editor").textContent(), "");
  await page.evaluate(() => {
    snapshot.fields.push(
      { path: "services.media.enable", label: "Enabled", choices: ["false", "true"], saved: "true" },
      { path: "services.media.route", label: "Route", kind: "text", saved: "old.example" });
    openPanel("new", "services");
  });
  const route = page.getByRole("textbox");
  await route.fill("new.example");
  assert.deepEqual(await page.evaluate(() => drafts.at(-1).changes), { "services.media.route": "new.example" });
  await page.getByLabel("Enabled").uncheck();
  assert.equal(await route.inputValue(), "old.example");
  assert.ok(await route.isDisabled());
  assert.deepEqual(await page.evaluate(() => drafts.at(-1).changes), { "services.media.enable": "false" });
  await review.click();
  await page.evaluate(() => dispatchEvent(new CustomEvent("haenix-invalidate", { detail: { machine: "new" } })));
  assert.ok(await page.evaluate(() => calls[5].signal.aborted));
  assert.ok(await review.isDisabled());
  assert.equal(await page.evaluate(() => drafts.at(-1).count), 1);
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Reload settings" }).click();
  assert.equal(await page.evaluate(() => drafts.at(-1).count), 0);
  await route.fill("saved.example");
  await review.click();
  await page.evaluate(() => calls[6].resolve({ ...snapshot, digest: "current", diff: "+ route" }));
  await page.getByText("Source diff").waitFor();
  await page.evaluate(() => {
    snapshot.fields.at(-1).saved = "saved.example";
    dispatchEvent(new CustomEvent("haenix-saved", { detail: { machine: "new", digest: "current" } }));
  });
  assert.equal(await route.inputValue(), "saved.example");
  assert.equal(await page.evaluate(() => drafts.at(-1).count), 0);
  await page.evaluate(() => {
    snapshot.inspector = {};
    snapshot.fields[2].choices = ["UTC", "Europe/Paris"];
    window.systemInspector = () => (data, pending) => {
      window.inspected = { digest: data?.digest, pending, loading: data === null };
    };
    openPanel("system", "system");
  });
  await page.getByLabel("Time zone").selectOption("Europe/Paris");
  assert.ok(await page.evaluate(() => inspected.loading));
  await page.evaluate(() => calls[7].resolve({ ...snapshot, digest: "live" }));
  assert.equal(await page.evaluate(() => inspected.digest), "live");
  assert.equal(await page.evaluate(() => drafts.at(-1).digest), null);
  assert.ok(await page.evaluate(() => !dispatchEvent(new Event("beforeunload", { cancelable: true }))));
  assert.ok(await page.evaluate(() => !document.getElementById("disconnect")
    .dispatchEvent(new MouseEvent("click", { cancelable: true }))));
  await page.evaluate(() => dispatchEvent(new CustomEvent("haenix-select", { detail: { machine: "new" } })));
  assert.equal(await page.evaluate(() => drafts.at(-1).count), 0);
  await page.evaluate(() => openPanel("system", "system"));
  assert.equal(await page.evaluate(() => drafts.at(-1).count), 1);
  page.once("dialog", dialog => dialog.accept());
  await page.getByRole("button", { name: "Discard draft" }).click();
  assert.equal(await page.evaluate(() => inspected.pending), false);
  console.log("Editor browser checks passed.");
} finally {
  await browser.close();
}
