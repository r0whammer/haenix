// Node drives the loopback socket and real browser. The page gets no Node bindings.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const [, , tmp, executablePath, driver] = process.argv;
const origin = new URL(readFileSync(tmp + "/url", "utf8").trim()).origin;
assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const authorization = "Bearer " + readFileSync(tmp + "/session", "utf8");
const api = "/api/machines";
const headers = { origin, authorization };
const json = { "Content-Type": "application/json" };
for (const invalid of [
  { origin, ...json }, { authorization, ...json }, headers,
  { ...headers, ...json, origin: "null" },
  { ...headers, ...json, "X-Haenix-Review": "{}" },
]) {
  const denied = await fetch(origin + "/api/options", { method: "POST", headers: invalid, body: "{}" });
  assert.equal(denied.status, 403);
}
// The options body can cross several socket reads and include literal UTF-8.
const source = JSON.stringify("café ".repeat(6000));
const converted = await fetch(origin + "/api/options", {
  method: "POST", headers: { ...headers, ...json }, body: JSON.stringify({ action: "expression", source }),
});
assert.equal(converted.status, 200);
assert.ok((await converted.json()).value === source);
for (const name of ["compute", "switch", "recovery"]) {
  const field = { ["X-Haenix-" + name]: "{}" };
  for (const requestHeaders of [
    { origin, ...field },
    { authorization, ...field },
    { ...headers, "X-Haenix-Preview": "{}" },
    { ...headers, ...field, "X-Haenix-Review": "{}" },
  ]) {
    const response = await fetch(origin + "/api/" + name, { method: "POST", headers: requestHeaders });
    assert.equal(response.status, 403);
    assert.equal(await response.text(), "Forbidden");
  }
}
for (const [path, options] of [
  [api, { headers: { authorization } }],
  [api, { headers: { ...headers, origin: "null" } }],
  [api, { headers: { ...headers, origin: origin + ".invalid" } }],
  [api, { headers, body: "{}" }],
  [api + "?project=elsewhere", { headers }],
  ["/api/apply", { headers }],
  ["/api/plan", { headers: { origin } }],
  ["/api/preview", { headers: { ...headers, "X-Haenix-Preview": "machines" } }],
  ["/api/exec", { headers }],
  ["/flake.nix", { method: "GET", headers }],
  ["/machines/homelab/generated.nix", { method: "GET", headers }],
  ["/machines/homelab/local.nix", { method: "GET", headers }],
  ["/session", { method: "GET", headers }],
  [api, { method: "OPTIONS", headers }],
]) {
  const response = await fetch(origin + path, { method: "POST", ...options });
  assert.equal(response.status, 403);
  assert.equal(await response.text(), "Forbidden");
}
const answer = await fetch(origin + api, { method: "POST", headers });
// The saved Nix snapshot is available. This session grants no evaluation or switch.
for (const [name, request, expected] of [
  ["compute", { action: "status" }, "ready"],
  ["compute", { action: "evaluate" }, "denied"],
  ["switch", { action: "approve", digest: "0".repeat(64) }, "denied"],
  ["recovery", { action: "read", operation: "", generation: "", ticket: "" }, "empty"],
]) {
  const response = await fetch(origin + "/api/" + name, {
    method: "POST",
    headers: { ...headers, ["X-Haenix-" + name]: JSON.stringify({ machine: "homelab", ...request }) },
  });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.code, expected);
  if (expected === "ready") {
    assert.match(result.snapshot, /^[a-f0-9]{64}$/);
    assert.equal(result.trusted, false);
    assert.equal(result.evaluate, false);
    assert.equal(result.build, false);
  }
}
const denied = await fetch(origin + "/api/plan", { method: "POST", headers });
assert.equal((await denied.json()).code, "denied");
const preview = await fetch(origin + "/api/preview", { method: "POST", headers: {
  ...headers, "X-Haenix-Preview": JSON.stringify({ machine: "homelab", changes: [] }),
} });
assert.equal((await preview.json()).fields[0].path, "time.timeZone");
const edit = { machine: "homelab", changes: [{ path: "time.timeZone", value: "Europe/Berlin" }] };
const guided = await fetch(origin + "/api/preview", { method: "POST", headers: {
  ...headers, "X-Haenix-Preview": JSON.stringify(edit),
} });
const summary = await guided.json();
assert.equal(summary.settingsOnly, true);
assert.match(summary.diff, /Europe\/Berlin/);
assert.ok(!JSON.stringify(summary).includes("PRIVATE_PREVIEW_NOTE"));
assert.equal(answer.status, 200);
assert.equal(answer.headers.get("Cache-Control"), "no-store");
const snapshot = await answer.json();
assert.deepEqual(snapshot, {
  version: 1, project: "project", machines: ["homelab"], branch: "",
  details: [{ name: "homelab", system: "x86_64-linux", people: 0, services: "None",
    route: "", exposure: "", serviceId: "", generated: "machines/homelab/generated.nix",
    local: "machines/homelab/local.nix", managed: true }],
  changes: null, writable: false, trusted: false, admin: false,
  manualFlake: false, reason: "",
});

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
