// Exercise the browser handoff with the real loopback server and a disposable
// Chromium profile. Only the final Windows shell association is substituted.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cpSync, existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { PassThrough } from "node:stream";
import { pathToFileURL } from "node:url";
import { launch } from "../scripts/windows-browser.mjs";

const [, , driver, executablePath, tmp] = process.argv;
const { chromium } = await import(driver);
const browser = await chromium.launch({ executablePath });
const assets = tmp + "/hosted";
cpSync(tmp + "/bundle/assets", assets, { recursive: true });
const index = assets + "/index.html";
writeFileSync(index, readFileSync(index, "utf8")
  .replace("<body>", '<body data-launch="windows">')
  .replace('<section id="login"', '<section hidden id="login"'));
try {
  for (const mode of ["manual", "automatic", "blocked"]) {
    const session = tmp + "/" + mode;
    writeFileSync(session, "", { mode: 0o600 });
    const server = spawn(tmp + "/bundle/server", [process.cwd() + "/tests/fixtures/library", assets, session, "0", "--allow-plan", "--composer",
      ...(mode === "manual" ? [] : ["--browser-host"])]);
    const stopped = once(server, "exit");
    try {
      const url = (await once(server.stdout, "data", { signal: AbortSignal.timeout(10000) }))[0].toString().trim();
      const key = readFileSync(session, "utf8");
      const response = await fetch(url + "api/host", { method: "POST", headers: {
        Origin: new URL(url).origin, Authorization: "Bearer " + (mode === "manual" ? key : "invalid"),
        "X-Haenix-Host": "close",
      } });
      assert.equal(response.status, 403);
      if (mode === "manual") {
        let file;
        await assert.rejects(launch(url, "", key, new PassThrough(), tmp, path => {
          file = path;
          throw new Error("No opener");
        }), /No opener/);
        assert.ok(file && !existsSync(file));
        continue;
      }

      const helper = await browser.newPage();
      const context = helper.context();
      context.setDefaultTimeout(10000);
      const urls = [];
      context.on("request", request => urls.push(request.url()));
      if (mode === "blocked") await helper.addInitScript(() => {
        const open = window.open;
        window.open = () => { window.open = open; return null; };
      });
      const theme = session + ".theme";
      let file;
      const running = launch(url, theme, key, server.stdout, tmp, path => { file = path; });
      running.catch(() => {}); // A failed assertion also stops the server.
      assert.equal(statSync(file).mode & 0o777, 0o600);
      const popup = helper.waitForEvent("popup");
      await helper.goto(pathToFileURL(file).href);
      if (mode === "blocked") await helper.getByRole("button", { name: "Open workspace" }).click();
      const page = await popup;
      await page.locator("#composer .mast").waitFor();
      assert.ok(!existsSync(file));
      assert.ok(await page.evaluate(() => !window.opener && !document.querySelector("#key").value));
      assert.ok(page.url() === url && urls.every(address => !address.includes(key)));
      const saved = page.waitForResponse(response => response.url() === url + "api/host");
      await page.locator("#theme").selectOption("dark");
      assert.equal((await saved).status(), 200);
      await page.locator(".tabbar [data-view=map]").click();
      await page.locator(".connection [data-jump=jellyfin]").waitFor();
      assert.equal(readFileSync(theme, "utf8"), "dark");
      if (mode === "automatic") {
        await page.locator("#disconnect").click();
        await page.locator("#composer .mast").waitFor({ state: "hidden" });
      } else await page.close();
      const timeout = setTimeout(() => server.kill(), 10000);
      try { await running; } finally { clearTimeout(timeout); }
      await context.close();
    } finally {
      server.kill();
      await stopped;
    }
  }
} finally {
  await browser.close();
}
console.log("Browser handoff, permissions, theme and close passed.");
