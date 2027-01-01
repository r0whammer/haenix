// The native machine API remains available independently of the graphical editor.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

const [, , driver, executablePath, tmp] = process.argv;
const root = tmp + "/atlas";
const { chromium } = await import(driver);
const browser = await chromium.launch({ executablePath });
const child = spawn("bash", [tmp + "/bundle/run", root, "0", "--allow-plan", "--allow-write", "--allow-options", "--trust-evaluation"]);
const stopped = once(child, "exit");
let log = "";
for (const stream of [child.stdout, child.stderr]) stream.on("data", chunk => log += chunk);
try {
  for (let i = 0; i < 100 && !log.includes("http://"); i++) await delay(50);
  const origin = log.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
  assert.ok(origin, "Atlas server did not start");
  const key = readFileSync(log.match(/Session file: (.*)/)[1], "utf8");
  const page = await browser.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(origin);
  const send = body => page.evaluate(async ({key, body}) => {
    const response = await fetch("/api/options", {method:"POST",
      headers:{Authorization:"Bearer " + key,"Content-Type":"application/json"},
      body:JSON.stringify(body),
    });
    return response.json();
  }, {key, body});
  const list = () => send({machine:"atlas", action:"list", revision:"", approval:"", options:[]});
  const initial = await list();
  assert.ok(initial.writable);
  const option = (path, value, user = "") => ({user, path, value});
  const options = [
    option("services.openssh.enable", "lib.mkDefault true"),
    option("networking.firewall.allowedTCPPorts", "[ 8080 ]"),
    option("environment.systemPackages", "[ pkgs.ripgrep ]"),
    option('services.nginx.virtualHosts."example.test".enableACME', "false"),
    option("programs.starship.enable", "true", "mira"),
    option("environment.variables.HAENIX_TEST", '"Café"'),
    option("", "{ lib, ... }: { services.cron.enable = true; }"),
  ];
  const draft = {action:"review", machine:"atlas", revision:initial.revision, options, approval:""};
  const review = await send(draft);
  assert.equal(review.code,"ok");
  assert.equal(review.changes.length,1);
  assert.deepEqual((await list()).view,initial.view);
  assert.equal((await send({...draft,action:"save",approval:review.approval})).code,"ok");
  assert.equal((await send(draft)).code,"stale");
  assert.deepEqual((await list()).view.options,options);
  assert.deepEqual(errors,[]);
  console.log("Machine options API checks passed.");
} finally {
  child.kill("SIGTERM");
  await stopped;
  await browser.close();
}
