// Playwright and subprocess bindings. Blood checks the captured plans and files.
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { readFileSync, writeFileSync, existsSync, appendFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";

const [, , out, driver, executablePath, mode] = process.argv;
const { chromium } = await import(driver);
const browser = await chromium.launch({ executablePath });
const read = path => readFileSync(out + "/" + path, "utf8");
const write = (path, data) => writeFileSync(out + "/" + path, data);
const files = ["machines/atlas/generated.nix", "flake.lock", "flake.nix", "machines/atlas/local.nix"];
const snapshot = () => files.map(path => read("project/" + path));
const unchanged = before => assert.ok(snapshot().every((v, i) => v === before[i]), "Unexpected write");

async function session(name, flags, work) {
  const token = out + "/key";
  writeFileSync(token, "", {mode:0o600});
  const server = spawn(out + "/bundle/server", [out + "/" + name, out + "/bundle/assets", token, "0", ...flags], {cwd: out});
  const stopped = once(server, "exit");
  let origin = "";
  server.stdout.on("data", chunk => origin += chunk);
  server.stderr.pipe(process.stderr);
  let page;
  const responses = [];
  try {
    for (let i = 0; i < 200 && !origin; i++) await delay(50);
    origin = origin.trim();
    assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+\/$/);
    const click = name => page.getByRole("button", {name, exact: true}).click();
    const connect = async () => {
      page = await browser.newPage();
      page.setDefaultTimeout(180000);
      await page.route("**/*", route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
      page.on("response", r => {
        if (r.url().startsWith(origin + "api/")) {
          responses.push(r.text().then(s => !s.includes("HAENIX_TEST_MARKER") && !s.includes(read("key")))
            .catch(() => Boolean(r.request().failure())));
        }
      });
      await page.goto(origin);
      if (name === "new") {
        await page.locator("#key:enabled").evaluate((el, key) => el.value = key, read("key"));
        await page.locator("#key").press("Enter");
        await page.locator("#composer .mast").waitFor();
      }
      return page;
    };
    await connect();
    await work(page, click, connect);
    assert.ok(responses.length && (await Promise.all(responses)).every(Boolean), "Missing or unsafe API response");
  } finally {
    await page?.close();
    server.kill();
    await stopped;
  }
}

async function parity(page, allowed, draft) {
  const name = draft ? "draft" : allowed ? "allowed" : "denied";
  const root = out + "/project";
  const args = allowed ? [] : ["--read-only"];
  const run = (argv, input) => spawnSync(out + "/haenix", argv, {input, encoding: "utf8"});
  const cli = run(["plan", root, ...args, ...(draft ? ["--draft", draft] : [])]);
  assert.equal(cli.status, allowed ? 0 : 1);
  write(name + "-cli", cli.stdout);
  const messages = [
    {id:1, method:"initialize", params:{protocolVersion:"2025-06-18", capabilities:{}, clientInfo:{name:"workflow",version:"1"}}},
    {method:"notifications/initialized"},
    {id:2, method:"tools/call", params:{name:"plan",arguments:draft ? JSON.parse(draft) : {}}},
  ];
  const mcp = run(["mcp", root, ...args], messages.map(m => JSON.stringify({jsonrpc:"2.0",...m})).join("\n") + "\n");
  assert.equal(mcp.status, 0);
  write(name + "-mcp", mcp.stdout);
  if (draft) return;
  const ui = await page.evaluate(async key => (await fetch("/api/plan", {method:"POST",
    headers:{Authorization:"Bearer " + key}})).text(), read("key"));
  write(name + "-ui", ui);
}

// The machine workflow is an authenticated API exercise. Only libraries
// have a graphical editor. Keep the same clean-clone and cross-client checks.
async function api(page, route, payload) {
  return page.evaluate(async ({ key, route, payload }) => {
    const response = await fetch("/api/" + route, {
      method: "POST", credentials: "omit", redirect: "error",
      headers: { Authorization: "Bearer " + key, ["X-Haenix-" + route]: JSON.stringify(payload) },
    });
    if (!response.ok) throw new Error("Unexpected response from " + route);
    return response.json();
  }, { key:read("key"), route, payload });
}

async function edit(page) {
  const request = JSON.stringify({machine:"atlas", changes:[
    {path:"time.timeZone",value:"Europe/Berlin"},
    {path:"services.media.route",value:"media.home.arpa"},
    {path:"users.owen.programs.htop",value:"true"},
  ]});
  const review = await api(page, "review", {action:"review", request, approval:""});
  assert.equal(review.code, "ok");
  assert.deepEqual(review.changes.map(c => c.path), [files[0]]);
  await parity(page, true, request);
  write("review", JSON.stringify(review));
  return {action:"save", request, approval:review.approval};
}

async function compute(page, action, result, machine = "atlas") {
  let view = await api(page, "compute", {machine, action:"status"});
  async function step(action, expected) {
    const req = {machine, action, snapshot:view.snapshot, serial:view.serial};
    if (action === "advance") req.phase = view.code;
    view = await api(page, "compute", req);
    assert.equal(view.code, expected);
  }
  await step(action, "queued");
  if (action === "build") await step("advance", "building");
  await step("advance", result);
}

async function project() {
  await session("new", ["--composer","--allow-plan","--allow-write"], async (page, click) => {
    assert.equal(await page.locator("#setup, #workspace, #editor, [data-act=flake]").count(), 0);
    await page.locator("[data-act=rename]").click();
    await page.locator("dialog input").fill("Media server");
    await click("Rename");
    await page.locator(".rename").filter({hasText:"Media server"}).waitFor();
    await click("Add Caddy");
    await page.locator(".problem").waitFor();
    await page.locator(".problem [data-add=jellyfin]").click();
    await page.locator(".edgeLabel").waitFor();
    await page.locator("[data-act=review]").click();
    await page.locator("#trust").waitFor();
    assert.ok(!existsSync(out + "/new/haenix.nix"));
    await page.locator("#trust").check();
    await click("Accept and save");
    await page.locator(".metaLine").filter({hasText:"Saved haenix.nix"}).waitFor();
    assert.match(read("new/haenix.nix"), /"Media server" = /);
    assert.ok(!existsSync(out + "/new/flake.nix"));
  });
  const before = snapshot();
  write("module", before[0]);
  await session("project", [], page => parity(page, false));
  const flags = ["--allow-plan","--allow-write"];
  const evaluate = ["--allow-plan","--trust-evaluation"];
  await session("project", evaluate, async page => {
    await parity(page, true);
    await compute(page, "evaluate", "failed");
  });
  await session("project", flags, async page => {
    const save = await edit(page);
    unchanged(before);
    appendFileSync(out + "/project/" + files[0], "\n");
    assert.equal((await api(page, "review", save)).code, "stale");
    assert.ok(!existsSync(out + "/project/.haenix/pending.json"));
    unchanged([before[0] + "\n", ...before.slice(1)]);
  });
  write("project/" + files[0], before[0]);
  await session("project", flags, async page => {
    const save = await edit(page);
    unchanged(before);
    assert.equal((await api(page, "review", save)).code, "ok");
    assert.deepEqual(snapshot().slice(1), before.slice(1));
    assert.ok(!existsSync(out + "/project/.haenix/pending.json"));
  });
  await session("project", evaluate, async page => {
    await compute(page, "evaluate", "evaluated");
  });
}

try {
  if (mode === "vm") {
    const { guest } = await import("./guest.mjs");
    await guest(session, compute, out, api);
  } else await project();
} finally {
  await browser.close();
}
