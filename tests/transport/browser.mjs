// Node drives the loopback socket and real browser. The page gets no Node bindings.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const [, , tmp, executablePath, driver] = process.argv;
const origin = new URL(readFileSync(tmp + "/url", "utf8").trim()).origin;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const authorization = "Bearer " + readFileSync(tmp + "/session", "utf8");
const api = "/api/machines";
const headers = { origin, authorization };
for (const [path, options] of [
  [api, { headers: { authorization } }],
  [api, { headers: { ...headers, origin: "null" } }],
  [api, { headers: { ...headers, origin: origin + ".invalid" } }],
  [api, { headers, body: "{}" }],
  [api + "?project=elsewhere", { headers }],
  ["/api/apply", { headers }],
  ["/api/exec", { headers }],
  ["/haenix.json", { method: "GET", headers }],
  ["/session", { method: "GET", headers }],
  [api, { method: "OPTIONS", headers }],
]) {
  const response = await fetch(origin + path, { method: "POST", ...options });
  assert.equal(response.status, 403);
  assert.equal(await response.text(), "Forbidden");
}
const answer = await fetch(origin + api, { method: "POST", headers });
assert.equal(answer.status, 200);
assert.equal(answer.headers.get("Cache-Control"), "no-store");
assert.deepEqual(await answer.json(), { version: 1, project: "project", machines: ["homelab"] });

const { chromium } = await import(driver);
const browser = await chromium.launch({ executablePath });
try {
  const page = await browser.newPage();
  await page.goto(origin);
  await page.getByText("Passed 1000 browser events").waitFor({ timeout: 10000 });
  console.log("Transport and browser checks passed.");
} finally {
  await browser.close();
}
