// Playwright and subprocess bindings. Blood checks the captured plans and files.
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { readFileSync, writeFileSync, existsSync, appendFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";
import { checkSetup, readProject } from "../native.mjs";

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
      await page.locator("#key:enabled").evaluate((el, key) => el.value = key, read("key"));
      await page.locator("#key").press("Enter");
      await page.locator(name === "new" ? "#setup" : "#workspace").waitFor();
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

async function edit(page, click) {
  await page.locator("#config [data-edit=system]").click();
  const field = path => page.locator("#editor .edit-row").filter({hasText:path}).locator("input, select").first();
  await field("time.timeZone").selectOption("Europe/Berlin");
  await field("services.media.route").fill("media.home.arpa");
  const account = page.locator('#editor select[aria-label="Account"]');
  if (await account.count()) await account.selectOption("owen");
  await field("users.owen.programs.htop").check();
  await click("Review changes");
  await page.getByText(/Review ready/).first().waitFor();
  const reviewed = page.waitForResponse(r => r.url().endsWith("/api/review"));
  await click("Review files");
  const response = await reviewed;
  const raw = await response.text();
  const header = await response.request().headerValue("x-haenix-review");
  await parity(page, true, JSON.parse(header).request);
  await page.locator("#edit-review summary").filter({ hasText: files[0] }).waitFor();
  assert.equal(await page.locator("#edit-review details").count(), 1);
  return raw;
}

async function compute(page, action, result) {
  const step = name => page.locator('#compute [data-compute="' + name + '"]').click();
  const wait = code => page.locator('#compute [data-code="' + code + '"]').waitFor({timeout:360000});
  await step(action);
  await wait("queued");
  await step("advance");
  if (action === "build") {
    await wait("building");
    await step("advance");
  }
  await wait(result);
}

async function project() {
  await session("new", ["--allow-plan","--allow-write"], async (page, click) => {
    await click("New workspace");
    await page.locator("#setup-machine").fill("studio");
    await click("Choose services");
    await page.locator("#setup-service").selectOption("https-local");
    await click("Review files");
    await checkSetup(page, out + "/new", "studio");
    await page.locator("#setup-trust").check();
    await click("Save workspace");
    await page.getByRole("heading", {name:"studio", exact:true}).waitFor();
    assert.match(readProject(out + "/new", "studio").generated, /networking\.hostName = "studio";/);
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
  await session("project", flags, async (page, click) => {
    await edit(page, click);
    unchanged(before);
    appendFileSync(out + "/project/" + files[0], "\n");
    const rejected = page.waitForResponse(r => r.url().endsWith("/api/review"));
    await click("Accept and save");
    assert.equal((await (await rejected).json()).code, "stale");
    await page.locator("#editor").getByText(/Snapshot changed/).waitFor();
    assert.equal(await page.getByRole("button", {name:"Resume accepted save"}).count(), 0);
    assert.ok(!existsSync(out + "/project/.haenix/pending.json"));
    unchanged([before[0] + "\n", ...before.slice(1)]);
  });
  write("project/" + files[0], before[0]);
  await session("project", flags, async (page, click) => {
    write("review", await edit(page, click));
    unchanged(before);
    const saved = page.waitForResponse(r => r.url().endsWith("/api/machines"));
    await click("Accept and save");
    await saved;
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
    await guest(session, compute, out);
  } else await project();
} finally {
  await browser.close();
}
