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
  const env = flags.includes("--allow-inspect") ? {PATH:out+"/inspection-bin",HOME:out} : process.env;
  const server = spawn(out + "/bundle/server", [out + "/" + name, out + "/bundle/assets", token, "0", ...flags], {cwd: out,env});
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
    // A response can reach page JavaScript before Playwright finishes reading
    // its body. Keep the tab alive until all confidentiality checks settle.
    const closeChecked = async () => {
      assert.ok(responses.length && (await Promise.all(responses)).every(Boolean), "Missing or unsafe API response");
      await page.close();
    };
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
      if (flags.includes("--composer")) {
        await page.locator("#key:enabled").evaluate((el, key) => el.value = key, read("key"));
        await page.locator("#key").press("Enter");
        await page.locator("#composer .mast").waitFor();
      }
      return page;
    };
    await connect();
    await work(page, click, connect, closeChecked);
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

// Exercise the authenticated service alongside the UI for cross-client checks.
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

async function managed(page, machine) {
  await page.locator("#key:enabled").fill(read("key"));
  await page.locator("#managed-open").click();
  const ready = page.locator('#operations[aria-busy="false"]');
  await ready.waitFor({timeout:15000});
  if (await page.locator("#op-machine").inputValue()!==machine) {
    await page.locator("#op-machine").selectOption(machine);
    await ready.waitFor({timeout:15000});
  }
  await page.locator("#op-history").waitFor({timeout:15000});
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

// Exercise the real composer twice against one private library. The Blood
// verifier checks these DOM observations alongside the evaluated exports.
async function compatibility() {
  const seen = {};
  const name = "assigned";
  const flags = ["--composer", "--allow-plan", "--allow-write", "--allow-inspect"];
  await session(name, flags, async page => {
    page.setDefaultTimeout(15000);
    const ui = page.locator("#composer #library:not([inert])");
    const at = selector => ui.locator(selector);
    const press = selector => at(selector).click();
    const add = id => press(".modules [data-add=" + id + "]");
    const choose = (field, value) => at("[data-field=" + field + "]").selectOption(value);
    async function create(action, value) {
      await press("[data-act=" + action + "]");
      await at("dialog input").fill(value);
      await press("dialog .primary");
      await at("dialog").waitFor({state:"detached"});
      await ui.waitFor();
    }
    await create("rename", "Main");
    await at(".find").fill("syncthing");
    seen.search = await at(".modules [data-add]").evaluateAll(items => items.map(b => b.dataset.add));
    await at(".find").fill("");
    await add("caddy");
    await at(".problem").waitFor();
    await press("[data-act=review]");
    await at(".review").waitFor();
    seen.blocked = await at(".review #trust").count() === 0;
    await press(".review [data-jump=caddy]");
    await choose("site", "tv.home.arpa");
    await add("jellyfin");
    await choose("dataDir", "/srv/jellyfin");
    await choose("firewall", "On");
    await add("essentials");
    await press("[data-scope=shared]");
    await choose("zone", "Europe/Berlin");
    await press("[data-scope=local]");
    await choose("zone", "Europe/London");
    await choose("git", "Off");
    await add("ssh");
    await choose("port", "2222");
    await add("containers");
    await choose("runtime", "Docker");
    await add("maintenance");
    await choose("optimise", "Off");
    await add("sync");
    await choose("syncPorts", "On");
    await press("[data-act=undo]");
    seen.undone = await at("[data-field=syncPorts]").inputValue();
    await press("[data-act=redo]");
    seen.redone = await at("[data-field=syncPorts]").inputValue();
    await press("[data-tab=users]");
    async function startAccount(login) {
      await press("[data-act=add-user]");
      await at("#account-name").fill(login);
    }
    async function submitAccount(confirm=false) {
      await press("#account-save");
      if (confirm) await press("#account-confirm");
      await at("#account-dialog").waitFor({state:"detached"});
      await ui.waitFor();
    }
    await startAccount("bob");
    seen.homeDefault = await at("#account-home").isChecked();
    await submitAccount();
    await startAccount("alice");
    await at("#account-full").fill("Alice Müller");
    await at("#account-remember").check();
    await at("#account-role").selectOption("admin");
    await at("#account-shell").selectOption("fish");
    await at("input[name=groups][value=audio]").check();
    await at("#account-home").check();
    await press("#account-configure");
    for (const program of ["git","neovim","direnv","bash","zsh"]) {
      await at("input[name=programs][value=" + program + "]").check();
    }
    await at("input[name=packages][value=htop]").check();
    await press("#account-add-variable");
    await at("select[name=key]").selectOption("EDITOR");
    await at("select[name=value]").selectOption("nvim");
    await at("#home-save-as").check();
    await at("#home-new-name").fill("Developer tools");
    await submitAccount();
    await create("new", "Backup");
    await press("[data-tab=users]");
    async function reuse(login, action) {
      await startAccount(login);
      await at("#account-home").check();
      await press("#account-configure");
      await at("#home-source").selectOption("saved:0");
      if (login === "dev") {
        await press("#account-save");
        await at("#account-dialog .error").filter({hasText:"Link profile"}).waitFor();
      }
      await press(action);
    }
    await reuse("dev", "#home-link");
    seen.linked = await at("input[name=programs][value=neovim]:checked:disabled").count() === 1;
    await submitAccount();
    await reuse("copy", "#home-copy");
    await at("select[name=value]").selectOption("vim");
    await submitAccount();
    await press("[data-profile='0']");
    seen.profileUsers = await at(".home-note").first().innerText();
    await at("input[name=packages][value=jq]").check();
    await submitAccount(true);
    await press("[data-home=dev]");
    await press("#home-detach");
    seen.independent = await at("input[name=packages][value=jq]").isEnabled() &&
      await at("input[name=packages][value=jq]").isChecked();
    await press("#account-cancel");
    await press("[data-act=new-profile]");
    await at("#home-new-name").fill("Temporary");
    await at("#home-source").selectOption("starter:1");
    await press("#home-copy");
    seen.starter = await at("input[name=programs][value=direnv]").isChecked();
    await at("#home-source").selectOption("user:0");
    await press("#home-copy");
    await press("#account-confirm");
    await at("#account-confirm").waitFor({state:"detached"});
    seen.userCopy = await at("select[name=value]").inputValue();
    await submitAccount();
    await press("[data-profile='1']");
    await press("#home-remove");
    await press("#account-confirm");
    await at("#account-dialog").waitFor({state:"detached"});
    await press("[data-act=add-user]");
    await at("#account-role").selectOption("admin");
    await at("input[name=groups][value=audio]").check();
    await press("[data-account-source=copy]");
    seen.resetRole = await at("#account-role").inputValue();
    seen.resetGroups = await at("input[name=groups]:checked").count();
    await at("#account-person").selectOption("1");
    seen.copiedLogin = await at("#account-name").inputValue();
    seen.copiedRole = await at("#account-role").inputValue();
    await press("#account-cancel");
    await press("[data-act=add-user]");
    await press("[data-account-source=saved]");
    await at("#account-person").selectOption("0");
    seen.savedLogin = await at("#account-name").inputValue();
    await submitAccount();
    await press("[data-tab=profiles]");
    await press("[data-act=new-profile]");
    await at("#home-new-name").fill("Console");
    await at("input[name=packages][value=htop]").check();
    await at("input[name=packages][value=ripgrep]").check();
    await press("#account-add-variable");
    await at("select[name=value]").selectOption("nano");
    await submitAccount();
    await press("[data-tab=users]");
    await press("[data-person=dev]");
    await press("[data-link='1']");
    await at(".people .conflict").waitFor();
    seen.connections = await at(".peopleLines path").count();
    await press("[data-act=review]");
    await at("[data-conflict=dev]").waitFor();
    seen.blockedHome = await at("#trust").count() === 0;
    await press("[data-conflict=dev]");
    await press("[data-resolve=EDITOR][data-value=nano]");
    await at(".people .conflict").waitFor({state:"detached"});
    await press("[data-people=list]");
    seen.linkList = await at(".personActive .profileChip").allTextContents();
    await press("[data-tab=packages]");
    await at("#package-search").fill("magit");
    await at("[data-package='emacsPackages.magit']").waitFor();
    await press("[data-package-layout=tiles]");
    await press("[data-package-filter=saved]");
    await press("#package-expand");
    await at("#package-results.tiles [data-package='emacsPackages.magit']").waitFor();
    seen.family = await at("#package-results article").first().getAttribute("data-package");
    await at("#package-search").fill("haskellPackages.");
    await press("#package-next");
    await at("#package-range").filter({hasText:"25–48"}).waitFor();
    seen.pageSize = await at("#package-results article").count();
    await at("#package-search").fill("pkgs.hello");
    await press("[data-package-star=hello]");
    await at("[data-package-star=hello][aria-pressed=true]").waitFor();
    await press("[data-package-filter=saved]");
    await press("[data-package-toggle=hello]");
    await at("[data-package-toggle=hello][aria-pressed=true]").waitFor();
    await press("[data-package-filter=frequent]");
    seen.frequent = await at("[data-package-toggle=hello]").getAttribute("aria-pressed");
    await at("#package-target").selectOption("profile:Developer tools");
    await press("[data-package-filter=all]");
    await at("#package-search").fill("tree");
    await press("[data-package-toggle=tree]");
    await at("[data-package-toggle=tree][aria-pressed=true]").waitFor();
    await at("#package-target").selectOption("user:dev");
    await press("[data-package-filter=selected]");
    seen.inheritedPackage = await at("[data-package-toggle=tree]").isDisabled();
    await at("#package-search").fill("ripgrep");
    seen.filteredPackage = await at("[data-package-toggle=ripgrep]").isDisabled();
    seen.stillSelected = await at("[data-package-filter=selected]").getAttribute("aria-pressed");
    await press("[data-package-filter=all]");
    await at("#package-search").fill("neovim");
    seen.programSource = await at("[data-package-toggle=neovim]").isDisabled();
    await at("#package-search").fill("python3Packages.pip");
    await press("[data-package-toggle='python3Packages.pip']");
    await at("[data-package-toggle='python3Packages.pip'][aria-pressed=true]").waitFor();
    await press("#package-close");
    await press("[data-tab=graph]");
    await add("essentials");
    await add("maintenance");
    await add("containers");
    await add("caddy");
    await choose("target", "Static page");
    await press(".tabbar [data-view=assignments]");
    await create("register", "atlas");
    await press("[data-act=register]");
    await at("dialog input").fill("server..home.arpa");
    await press("dialog .primary");
    seen.badAddress = await at("dialog .error:not(:empty)").textContent();
    await at("dialog input").fill("server.home.arpa");
    await at("dialog [name=assignment]").selectOption("Main");
    await at("dialog [name=access]").selectOption("ssh");
    await press("dialog .primary");
    await at("dialog").waitFor({state:"detached"});
    const panel = at("#machine-panel");
    const status = async state => {
      const badge = panel.locator(".machine-badge[data-state="+state+"]");
      await badge.waitFor();
      seen.checks.push(await badge.getAttribute("data-state"));
    };
    const tab = name => press("[data-machine-tab="+name+"]");
    const connect = async user => {
      await tab("ssh");
      await panel.locator("[name=user]").fill(user);
      await press("[data-inspect=connect]");
    };
    seen.checks = [];
    await status("missing");
    seen.methods = await panel.locator("[name=method] option").evaluateAll(items=>items.map(el=>el.value));
    seen.noPrompt = await panel.locator("[name=method] option:disabled").count();
    await tab("history");
    seen.historyDisabled = await panel.locator("[data-inspect=history]").isDisabled();
    await connect("rejected");
    await status("invalid");
    await connect("unknown");
    await status("blocked");
    await connect("slow");
    await status("pending");
    await status("slow");
    await tab("ssh");
    await press("[data-inspect=disconnect]");
    await status("disconnected");
    await connect("reader");
    await status("good");
    seen.pressure = await panel.locator(".machine-warning").first().getAttribute("aria-label");
    seen.metrics = await panel.locator("[data-metric]").allTextContents();
    await (await import("./observations.mjs")).observeMachines(panel, tab, seen);
    await tab("history");
    await press("[data-inspect=history]");
    await panel.locator("[data-generation='42']").waitFor();
    await panel.locator("#generation-compare").selectOption("40");
    seen.history = await panel.locator("#machine-history").innerText();
    seen.comparison = await panel.locator("#generation-diff").innerText();
    await tab("overview");
    seen.machineSummary = await at(".inv-summary").innerText();
    await press("[data-machine-open=overview]");
    seen.overview = await at("[data-inventory=overview]").innerText();
    await press("[data-act=setups]");
    seen.setupScope = await at("dialog").innerText();
    await press("dialog [value=cancel]");
    seen.sections = [];
    for (const section of ["storage","hardware","containers","security","desktop","system"]) {
      await press(".inv-tiles [data-tab="+section+"]");
      seen.sections.push(await at(".inventory .inv-heading h2").innerText());
      await press(".tabs [data-tab=overview]");
    }
    await press(".tabs [data-tab=services]");
    seen.desired = await at('[data-service="services.jellyfin"]').innerText();
    await press(".tabs [data-tab=network]");
    seen.routeMap = await at(".inv-network").innerText();
    await press(".inv-network [data-inspect-host]");
    await tab("overview");
    await press("[data-go=mosh]");
    const mosh = panel.locator("#machine-mosh");
    seen.moshLogin = await mosh.locator("[name=user]").inputValue();
    seen.moshLaunchers = await mosh.locator("[data-mosh=open]").count();
    await mosh.locator("[name=method]").selectOption("password");
    await mosh.locator("[name=port]").fill("2222");
    await mosh.locator("[name=udp]").fill("61000:60000");
    await press("[data-mosh=preview]");
    seen.moshError = await mosh.locator(".mosh-result").filter({hasText:"UDP port"}).textContent();
    await mosh.locator("[name=udp]").fill("60001:60005");
    await press("[data-mosh=preview]");
    await mosh.locator("textarea").waitFor();
    seen.moshCommand = await mosh.locator("textarea").inputValue();
    await tab("ssh");
    seen.sshPort = await panel.locator("[name=port]").inputValue();
    await tab("mosh");
    seen.moshPreserved = await mosh.locator("[name=port]").inputValue();
    await mosh.locator("[name=udp]").fill("");
    seen.commandHidden = await mosh.locator("textarea").isHidden();
    await tab("hardware");
    seen.hardware = await panel.innerText();
    await tab("processes");
    seen.task = await panel.locator("[data-pid='42']").first().innerText();
    await panel.locator("[name=filter]").fill("absent");
    seen.filtered = await panel.locator("[data-pid]").count();
    await press("[data-inspect=refresh]");
    await status("offline");
    seen.stale = await panel.locator(".machine-stale").isVisible() && await panel.locator("[data-pid='42']").first().isVisible();
    await (await import("./observations.mjs")).observeMachines(panel, tab, seen, "stale");
    await tab("ssh");
    await press("[data-inspect=forget]");
    await status("missing");
    await tab("overview");
    seen.offlineAssigned = await panel.locator("[name=config]").inputValue();
    await press("[data-machine-open=preview]");
    await at(".preview").waitFor();
    await press(".tabbar [data-view=assignments]");
    await press(".hostName[data-host='0']");
    await status("missing");
    await panel.locator("[name=config]").selectOption("Main");
    await panel.locator("[data-machine-open=map]").waitFor();
    await panel.locator("[name=config]").selectOption("");
    await panel.locator("[data-machine-open=map]").waitFor({state:"detached"});
    await press(".tabbar [data-view=assignments]");
    await create("register", "192.0.2.12");
    await create("register", "2001:db8::12");
    await press('[data-to="0"][data-assign="0"]');
    await press(".tabbar [data-view=map]");
    await press("[data-zoom=fleet]");
    await press("[data-machine='server.home.arpa']");
    await press(".mapBar [data-host]");
    await press("[data-machine-open=map]");
    await press(".connection [data-jump=jellyfin]");
    await choose("firewall","Off");
    await press("[data-inherit=firewall]");
    seen.resetFirewall = await at("[data-field=firewall]").inputValue();
    await choose("firewall","Off");
    await press("[data-zoom=composition]");
    await press(".tabbar [data-view=editor]");
    await press("[data-tab=packages]");
    await at("#package-target").selectOption("user:alice");
    await press("[data-package-toggle=fzf]");
    seen.overridePrompt = await at("dialog:has([data-confirm-link])").innerText();
    await press("dialog:has([data-confirm-link]) [value=cancel]");
    await at("[data-confirm-link]").waitFor({state:"detached"});
    await at("#package-target").selectOption("system");
    await press("[data-package-toggle=btop]");
    await at("[data-package-toggle=btop][aria-pressed=true]").waitFor();
    await press("#package-close");
    await press(".tabbar [data-view=map]");
    await press("[data-account=alice]");
    await at("#account-role").selectOption("member");
    await at("#account-shell").selectOption("zsh");
    await at("#account-home").uncheck();
    await submitAccount(true);
    await press("[data-account=alice]");
    await press("#account-inherit");
    await press("#account-confirm");
    await at("[data-home=alice]").waitFor();
    await press("[data-home=alice]");
    await press("#account-tab");
    await at("#account-role").selectOption("member");
    await at("#account-shell").selectOption("zsh");
    await at("#account-home").uncheck();
    await submitAccount(true);
    await startAccount("guest");
    await submitAccount();
    await press("[data-account=guest]");
    await press("#account-remove");
    await press("#account-confirm");
    await ui.locator("#account-dialog").waitFor({state:"detached"});
    await ui.waitFor();
    await press("[data-zoom=fleet]");
    seen.atlasPorts = await at("[data-machine=atlas] .exposure").textContent();
    seen.serverPorts = await at("[data-machine='server.home.arpa'] .exposure").textContent();
    await press("[data-act=review]");
    await at("#trust").waitFor();
    seen.overrideReview = await at(".review .summary .override").first().textContent();
    seen.beforeApproval = !existsSync(out + "/assigned/haenix.nix");
    seen.saveDisabled = await at("[data-act=save]").isDisabled();
    write("proposed.nix", await at(".review pre").textContent());
    await at("#trust").check();
    await press("[data-act=save]");
    await at(".metaLine").filter({hasText:"Saved haenix.nix"}).waitFor();
  });
  await session(name, ["--composer", "--allow-plan"], async page => {
    const at = selector => page.locator("#composer " + selector);
    seen.reopened = await at(".rename").textContent();
    seen.fields = [];
    for (const id of ["essentials", "jellyfin", "caddy", "ssh", "containers", "maintenance", "sync"]) {
      await at("[data-tab=settings]").click();
      await at(".rowLink[data-pick=" + id + "]").click();
      await at(".inspector select").first().waitFor();
      seen.fields.push(...await at(".inspector select").evaluateAll(items => items.map(b => b.dataset.field)));
    }
    await at("[data-act=preview]").click();
    seen.preview = await at(".preview b").allTextContents();
    await at(".tabbar [data-view=map]").click();
    seen.route = await at(".connection").first().textContent();
    await at(".topology .links path").first().waitFor({state:"attached"});
    seen.links = await at(".topology .links path").count();
    await at("[data-zoom=composition]").press("-");
    await at(".topology.fleet").waitFor();
    await at("[data-zoom=fleet]").press("=");
    await at(".topology.composition").waitFor();
    await at("#scope").selectOption("server.home.arpa");
    seen.detached = await at("[data-home=alice]").count()===0 && await at("[data-account=alice]").count()===1;
    await at("#scope").selectOption("atlas");
    await at("[data-home=alice]").click();
    seen.program = await at("input[name=programs][value=neovim]").isChecked();
    seen.profileLink = await at("#home-linked strong").textContent();
    await at("#account-cancel").click();
    await at(".tabbar [data-view=editor]").click();
    await at("[data-tab=packages]").click();
    await at("[data-package-filter=saved]").click();
    seen.savedStar = await at("[data-package-star=hello]").getAttribute("aria-pressed");
    await at("#package-close").click();
    await at(".tabbar [data-view=assignments]").click();
    seen.assignments = await at(".cell.assigned").evaluateAll(items => items.map(b => b.getAttribute("aria-label")));
    await at(".hostName[data-host='1']").click();
    await at("[data-machine-tab=ssh]").click();
    seen.noInspection = await at("[data-inspect=connect]").isDisabled();
    await at("[data-machine-tab=mosh]").click();
    seen.moshReopened = await at("#machine-mosh [name=user]").inputValue();
    const denied = await api(page,"mosh",{
      action:"open",id:5,host:"server.home.arpa",revision:0,udp:"",
      settings:{user:"reader",port:"22",method:"auto",key:"",certificate:"",jump:"",alive:"30",timeout:"10"}
    });
    seen.moshDenied = denied.error;
    write("observed.json", JSON.stringify(seen));
  });
}

async function layered() {
  const flags = ["--composer","--allow-plan","--allow-write","--allow-rehearsal"];
  const observed = {};
  await session("layers", flags, async page => {
    page.setDefaultTimeout(20000);
    const at = selector => page.locator("#composer " + selector);
    const press = selector => at(selector).click();
    async function create(action, name) {
      await press("[data-act="+action+"]");
      await at("dialog input").fill(name);
      if (action==="register") await at("dialog [name=assignment]").selectOption("Studio");
      await press("dialog .primary");
      await at("dialog").waitFor({state:"detached"});
    }
    await create("rename","Base Linux");
    await press(".modules [data-add=ssh]");
    await press("[data-act=preview]");
    async function trial(action, expected) {
      await press("[data-trial="+action+"]");
      await at("#deployment-preview[data-code="+expected+"]").waitFor({timeout:action==="boot"?1250000:180000});
    }
    await trial("evaluate","evaluated");
    observed.report=await at(".trialReport").innerText();
    if (process.env.HAENIX_CHECK_REHEARSAL==="1") {
      await trial("build","built");
      await trial("boot","passed");
    } else {
      await trial("build","running");
      await trial("cancel","cancelled");
    }
    observed.trial=await at("#deployment-preview").getAttribute("data-code");
    await press("[data-act=preview]");
    await press("[data-tab=users]");
    await press("[data-act=add-user]");
    await at("#account-name").fill("alice");
    await at("#account-shell").selectOption("fish");
    await at("#account-home").check();
    await press("#account-configure");
    await press("#account-add-variable");
    await at("select[name=value]").selectOption("nvim");
    await at("#home-save-as").check();
    await at("#home-new-name").fill("Development");
    await press("#account-save");
    await at("#account-dialog").waitFor({state:"detached"});
    await press("[data-tab=settings]");
    await press("[data-act=explore]");
    async function find(path) {
      await at("#explorer-search").fill(path);
      await press('[data-option="'+path+'"]');
    }
    async function enable(path) {
      await find(path);
      await at("#explorer-value").selectOption("true");
      await press("#explorer-apply");
      await at(".explorer-feedback").waitFor();
    }
    await find("boot.zfs.enabled");
    observed.readonly=await at(".explorer-readonly").textContent();
    await enable("services.printing.enable");
    await at("#explorer-scope").selectOption("home");
    await at("#explorer-user").selectOption("alice");
    await enable("programs.bat.enable");
    await press("#explorer-close");
    await create("new","Studio");
    await at("#layer-source").selectOption("Base Linux");
    await press("#include-layer");
    await at("[data-exclude-layer]").waitFor();
    await press("[data-tab=users]");
    await press("[data-act=add-user]");
    await at("#account-name").fill("bob");
    await at("#account-shell").selectOption("zsh");
    await press("#account-save");
    await at("#account-dialog").waitFor({state:"detached"});
    await press('[data-open="0"]');
    await at("#layer-source").selectOption("Studio");
    await press("#include-layer");
    observed.cycle=await at(".error").filter({hasText:"cycle"}).first().textContent();
    await press(".tabbar [data-view=assignments]");
    await create("register","studio");
    await press("[data-act=review]");
    await press('[data-impact-change][data-kind=option][data-source=Studio][data-key="services.printing.enable"]');
    await at('[data-impact-machine=studio][data-changed=true]').waitFor();
    await at("#trust").check();
    await press("[data-act=save]");
    await at(".metaLine").filter({hasText:"Saved haenix.nix"}).waitFor();
  });
  await session("layers",["--composer","--allow-plan"],async page=>{
    page.setDefaultTimeout(15000);
    const at = selector=>page.locator("#composer "+selector);
    const press = selector=>at(selector).click();
    await press('[data-open="1"]');
    await at('[data-exclude-layer="Base Linux"]').waitFor();
    await press("[data-tab=settings]");
    await press('[data-explore-key="services.printing.enable"]');
    observed.origin=await at(".explorer-origin").textContent();
    await press("#explorer-close");
    await press("[data-tab=profiles]");
    await press('[data-profile="0"]');
    await at("select[name=value]").selectOption("nano");
    await press("#account-save");
    await press("#account-confirm");
    await at("#account-dialog").waitFor({state:"detached"});
    await press("[data-impact-profile=Development]");
    await press('[data-impact-change][data-key=EDITOR][data-source=Development]');
    observed.impact=await at('[data-impact-machine=studio][data-login=alice]').getAttribute("data-changed");
    await press("[data-impact-view=machines]");
    observed.machine=await at(".impactByMachine [data-host=studio]").innerText();
    await press("[data-impact-view=diff]");
    observed.added=await at(".impactDiff .added").allTextContents();
    observed.removed=await at(".impactDiff .removed").allTextContents();
    await press("[data-impact-view=map]");
    await press("[data-impact-edit]");
    await at("#account-dialog").waitFor();
  });
  write("layers.json",JSON.stringify(observed));
}

async function project() {
  // Stall the launch in transit so the pagehide keepalive reaches Blood first.
  await session("new",["--composer","--allow-plan","--allow-rehearsal"],async page=>{
    page.setDefaultTimeout(15000);
    await page.locator("[data-act=preview]").click();
    await page.locator("[data-trial=evaluate]").waitFor();
    const action=req=>JSON.parse(req.headers()["x-haenix-rehearse"]||"{}").action;
    const held=Promise.withResolvers();
    await page.route("**/api/rehearse",async route=>{
      if (action(route.request())==="evaluate") await held.promise;
      await route.continue();
    });
    const launched=page.waitForRequest(req=>action(req)==="evaluate");
    await page.locator("[data-trial=evaluate]").click();
    await launched;
    const late=page.waitForResponse(res=>action(res.request())==="evaluate");
    try {
      const closing=page.waitForResponse(res=>action(res.request())==="dismiss");
      await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pagehide")));
      assert.equal((await (await closing).json()).code,"cancelled");
    } finally { held.resolve(); }
    assert.equal((await (await late).json()).code,"stale");
  });
  await session("new",["--composer","--allow-plan","--allow-rehearsal"],async page=>{
    page.setDefaultTimeout(15000);
    await page.locator("[data-act=preview]").click();
    await page.locator("[data-trial=evaluate]").click();
    await page.locator("[data-trial=cancel]").waitFor();
    await page.locator("[data-act=preview]").click();
    await page.locator("#disconnect").click();
    await page.locator("#composer").waitFor({state:"hidden"});
    const trial=await api(page,"rehearse",{action:"status",revision:0,config:0,machine:""});
    assert.equal(trial.code,"cancelled");
  });
  await layered();
  await (await import("./explorer.mjs")).explorer(session,write);
  await (await import("./setups.mjs")).setups(session,write);
  await compatibility();
  // Exercise the authenticated body path for a profile too large for a
  // component header. This isolated draft is never saved or evaluated.
  await session("new", ["--composer","--allow-plan"], async (page, click, connect, closeChecked) => {
    page.setDefaultTimeout(15000);
    const packages = Array.from({length:210}, (_,i)=>"syntheticTools.application"+i);
    await page.evaluate(async ({key,packages})=>{
      const response = await fetch("/api/compose",{
        method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
        body:JSON.stringify({action:"add-profile",profile:{name:"Large",programs:[],packages,variables:[]}})
      });
      if (!response.ok || (await response.json()).error) throw new Error("Large profile request failed");
      const tooMany = Array.from({length:800}, (_,i)=>"syntheticTools."+"a".repeat(72)+i);
      const rejected = await fetch("/api/compose",{
        method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},
        body:JSON.stringify({action:"add-profile",revision:1,profile:{name:"Over limit",programs:[],packages:tooMany,variables:[]}})
      });
      if ((await rejected.json()).error!=="tooLarge") throw new Error("Expected the library size limit");
    },{key:read("key"),packages});
    await closeChecked();
    const next = await connect();
    next.setDefaultTimeout(15000);
    await next.locator("[data-tab=profiles]").click();
    await next.locator("[data-profile='0']").click();
    await next.locator("input[name=programs][value=git]").check();
    await next.locator("#account-save").click();
    await next.locator("#account-dialog").waitFor({state:"detached"});
    const updated = await api(next,"compose",{action:"read"});
    assert.equal(updated.profiles.length, 1);
    assert.equal(updated.revision, 2);
    assert.deepEqual(updated.profiles[0].home.packages, packages);
    assert.deepEqual(updated.profiles[0].home.programs, ["git"]);
  });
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
    await managed(page,"atlas");
    await page.locator("#op-evaluate").click();
    await page.locator('#op-compute[data-code="queued"]').waitFor();
    await page.locator("#op-advance").click();
    await page.locator('#op-compute[data-code="evaluated"]').waitFor();
    assert.equal(await page.locator("#op-recovery-request,#op-switch-approve").count(),0);
    await page.locator("#disconnect").click();
    await page.locator("#operations").waitFor({state:"hidden"});
  });
}

try {
  if (mode === "vm") {
    const { guest } = await import("./guest.mjs");
    await guest(session, compute, out, api, managed);
  } else await project();
} finally {
  await browser.close();
}
