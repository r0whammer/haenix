// Exercise delivery on loopback, then exercise the same Blood screens in offline Chromium.
import { createHash, createHmac } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { get } from "node:https";
import { get as download } from "node:http";
import { deliveryPeers, shareApk } from "../../scripts/android-delivery.mjs";

// Generate a temporary test identity entirely in memory. No production keys or devices.
function updateHost(out, bytes) {
  const pem = execFileSync("openssl", ["req","-x509","-newkey","ec","-pkeyopt","ec_paramgen_curve:prime256v1",
    "-nodes","-keyout","-","-out","-","-subj","/CN=localhost","-addext","subjectAltName=IP:127.0.0.1","-days","1"],
    {stdio:["pipe","pipe","ignore"]});
  const pfx = execFileSync("openssl", ["pkcs12","-export","-passout","pass:"], {input:pem});
  const ca = execFileSync("openssl", ["x509"], {input:pem});
  const proof = value => createHash("sha512").update(value).digest("hex");
  const registry = out + "/builds";
  const previous = proof("old test package"), current = proof(bytes);
  const revoked = proof("revoked package");
  const key = value => createHash("sha256").update("haenix-browser-v1:" + value).digest();
  const browserKeys = [previous, current, revoked].map(value => [createHash("sha256").update(value).digest("hex"), key(value)]);
  const ticket = (port, value, skew = 0) => {
    const target = "http://127.0.0.1:" + port + "/download/" + (Date.now() + 1000*skew);
    return target + "/" + createHmac("sha256", key(value)).update(target).digest("hex") + "/Haenix.apk";
  };
  writeFileSync(registry, [previous,current].map(value => createHash("sha256").update(value).digest("hex")).join("\n"));
  const request = (port, base, onHeaders, localAddress) => new Promise((resolve, reject) => {
    get({hostname:"127.0.0.1", port, path:"/update", ca, agent:false, localAddress, headers:{"X-Haenix-Base":base}}, res => {
      if (onHeaders) {
        res.pause();
        onHeaders().then(() => res.resume(), reject);
      }
      const chunks = [];
      res.on("data", chunk => chunks.push(chunk));
      res.on("end", () => resolve({status:res.statusCode, bytes:Buffer.concat(chunks)}));
      res.on("error", reject);
    }).on("error", reject);
  });
  const reports = [];
  return {tls:{pfx, passphrase:"", port:0, registry, report:message => reports.push(message), browserKeys, browserPort:0},
    previous, current, revoked, request, reports, ticket};
}

function fromDevice(url, localAddress) {
  return new Promise((resolve, reject) => {
    download(url, {localAddress, agent:false}, res => {
      res.resume();
      res.on("end", () => resolve(res.statusCode));
      res.on("error", reject);
    }).on("error", reject);
  });
}

async function delivery(browser, out) {
  // Stand in for a signed APK with a binary of comparable size. No signing key in CI.
  const bytes = readFileSync(out + "/mobile/editor.wasm");
  const apk = out + "/test.apk";
  const options = {address:"127.0.0.1", prefix:32, revision:"0123456789-local", apk,
    digest:createHash("sha256").update(bytes).digest("hex")};
  writeFileSync(apk, bytes);
  const host = updateHost(out, bytes);
  const phone = "127.0.0.2", neighbor = "127.0.0.3";
  const {url, downloadUrl, stop, updatePort, browserPort} = await shareApk({...options, deviceAddress:phone, tls:host.tls});
  const page = await browser.newPage({viewport:{width:360,height:740}, isMobile:true, hasTouch:true});
  const seen = {};
  try {
    // Use a synthetic subnet so this check never binds a real network adapter.
    const lan = {address:"192.168.40.120", prefix:24};
    const peers = deliveryPeers(lan);
    const withVpn = deliveryPeers({...lan, deviceAddress:"192.168.50.7"});
    const addresses = ["192.168.40.1", "192.168.40.71", "192.168.40.254", "192.168.50.7", "192.168.50.8"];
    seen.lan = [peers, withVpn].flatMap(group => addresses.map(ip => group.check(ip)));
    const subnet = deliveryPeers({...lan, vpnSubnet:"192.168.50.0/24"});
    seen.subnet = [...addresses, "192.168.50.1", "192.168.50.254", "192.168.49.255", "192.168.51.0"]
      .map(ip => subnet.check(ip));
    const invalidRanges = ["203.0.113.0/24", "0.0.0.0/0", "10.0.0.0/7", "172.16.0.0/11", "192.168.0.0/15",
      "192.168.50.4/24", "192.168.50.0/024", "192.168.50.0/33", "192.168.50.0/24/1", "192.168.50.0",
      "::1/128", "127.0.0.0/24"];
    seen.invalidSubnets = invalidRanges.map(vpnSubnet => {
      try { deliveryPeers({...lan, vpnSubnet}); return false; }
      catch (error) { return error.message.startsWith("Expected a private IPv4 network"); }
    });
    seen.conflict = false;
    try { deliveryPeers({...lan, deviceAddress:"192.168.50.7", vpnSubnet:"192.168.50.0/24"}); }
    catch (error) { seen.conflict = error.message.startsWith("Choose either"); }
    // Exercise actual HTTP and pinned HTTPS from two VPN peers and a neighbor.
    const vpn = await shareApk({...options, vpnSubnet:"127.0.0.4/30", tls:{...host.tls, report:undefined}});
    try {
      seen.vpn = [];
      for (const ip of ["127.0.0.5", "127.0.0.6", "127.0.0.8"]) {
        seen.vpn.push([await fromDevice(vpn.downloadUrl, ip),
          (await host.request(vpn.updatePort, host.current, null, ip)).status,
          await fromDevice(host.ticket(vpn.browserPort, host.current), ip)]);
      }
      seen.vpnDenied = [await fromDevice(vpn.url + "/unknown", "127.0.0.5"),
        (await host.request(vpn.updatePort, host.revoked, null, "127.0.0.6")).status,
        await fromDevice(host.ticket(vpn.browserPort, host.revoked), "127.0.0.5")];
    } finally { vpn.stop(); }
    seen.device = [await fromDevice(downloadUrl, neighbor)];
    const routed = await shareApk({...options, deviceAddress:phone, tls:{...host.tls, report:undefined}});
    try {
      for (const device of [phone, neighbor]) {
        seen.device.push(await fromDevice(routed.downloadUrl, device),
          (await host.request(routed.updatePort, host.current, null, device)).status,
          await fromDevice(host.ticket(routed.browserPort, host.current), device));
      }
      const revoked = await host.request(routed.updatePort, host.revoked, null, neighbor);
      seen.device.push(await fromDevice(routed.url + "/unknown", phone),
        (await host.request(routed.updatePort, options.digest, null, phone)).status,
        await fromDevice(host.ticket(routed.browserPort, "unknown"), phone), revoked.status, revoked.bytes.length);
    } finally { routed.stop(); }
    seen.invalid = 0;
    for (const deviceAddress of ["0.0.0.0", "203.0.113.5", "192.168.0.0/16", "::1"]) {
      try { (await shareApk({...options, address:"192.168.1.3", deviceAddress})).stop(); }
      catch (error) { if (error.message === "Expected one private device IPv4 address.") seen.invalid++; }
    }
    writeFileSync(apk, "other checkout");
    seen.current = (await host.request(updatePort, host.current)).status;
    seen.checksum = (await host.request(updatePort, options.digest)).status;
    seen.unknown = (await host.request(updatePort, createHash("sha512").update("unknown").digest("hex"))).status;
    const fallback = host.ticket(browserPort, host.previous);
    const file = await page.request.get(fallback, {maxRedirects:0});
    seen.fallback = file.status();
    seen.fallbackName = file.headers()["content-disposition"];
    writeFileSync(out + "/fallback.apk", await file.body());
    const upToDate = await page.request.get(host.ticket(browserPort, host.current));
    seen.already = (await upToDate.text()).includes("Haenix is up to date");
    seen.denied = [];
    for (const link of [host.ticket(browserPort, host.previous, -125), host.ticket(browserPort, host.previous, 65),
      host.ticket(browserPort, "bad"), host.ticket(browserPort, host.revoked), fallback + "?extra"]) {
      seen.denied.push((await page.request.get(link)).status());
    }
    seen.denied.push((await page.request.post(fallback)).status());
    // Another listener on the browser port must not disable native updates.
    const busy = await shareApk({...options, apk:out + "/mobile/editor.wasm", tls:{...host.tls, browserPort}});
    try { seen.nativeOnly = !busy.browserPort && (await host.request(busy.updatePort, host.current)).status === 204; }
    finally { busy.stop(); }
    // Publish a new build on the same port while the previous client is still reading.
    const newer = await host.request(updatePort, host.previous, async () => {
      const next = readFileSync(apk);
      const registry = host.tls.registry;
      const proof = createHash("sha512").update(next).digest("hex");
      writeFileSync(registry, readFileSync(registry, "ascii") + "\n" + createHash("sha256").update(proof).digest("hex"));
      const replacement = await shareApk({...options, digest:createHash("sha256").update(next).digest("hex"),
        tls:{...host.tls, port:updatePort, browserPort}});
      try {
        seen.handoff = (await host.request(replacement.updatePort, proof)).status;
        const outside = await host.request(replacement.updatePort, host.previous, null, phone);
        seen.outside = [outside.status, outside.bytes.length];
        seen.denied.push((await page.request.get(fallback)).status());
        const fresh = await page.request.get(host.ticket(replacement.browserPort, host.previous));
        seen.replacedLink = (await fresh.body()).equals(next);
      }
      finally { replacement.stop(); }
    }, phone);
    writeFileSync(out + "/updated.apk", newer.bytes);
    seen.update = newer.status;
    seen.reports = host.reports.sort();
    const response = await page.goto(url);
    seen.page = response.status();
    seen.slash = (await page.request.get(url + "/")).status();
    seen.overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    const link = page.getByRole("link", {name:/Download APK/});
    const pending = page.waitForEvent("download");
    await link.tap();
    const download = await pending;
    seen.name = download.suggestedFilename();
    await download.saveAs(out + "/download.apk");
    seen.direct = download.url() === downloadUrl;
    const head = await page.request.head(downloadUrl);
    seen.mime = head.headers()["content-type"];
    seen.disposition = head.headers()["content-disposition"];
    seen.missing = (await page.request.get(new URL("/", url).href)).status();
    seen.other = (await page.request.get(url + "/development.p12")).status();
    seen.write = (await page.request.post(download.url())).status();
  } finally {
    stop();
    await page.close();
  }
  seen.replaced = false;
  try { (await shareApk(options)).stop(); } catch { seen.replaced = true; }
  writeFileSync(out + "/delivery.json", JSON.stringify(seen));
}

const [, , out, driver, executablePath] = process.argv;
const { chromium } = await import(driver);
const browser = await chromium.launch({executablePath});
// Test-only widget adapter. Android packages the ARM64 library and SDK
// widgets. Chromium can replay these same events without a phone or NDK.
const observations = [];
try {
  await delivery(browser, out);
  const files = ["editor.wasm", "packages.bin", "options.bin"].map(
    file => readFileSync(out + "/mobile/" + file).toString("base64"));
  for (const width of [360, 1024, 1280]) {
    const page = await browser.newPage({viewport:{width,height:800}, hasTouch:true, offline:true});
    let unexpected = 0;
    page.on("request", () => unexpected++);
    await page.setContent("<main></main>");
    await page.evaluate(async files => {
      const [code, pkgs, defs] = files.map(file => Uint8Array.from(atob(file), c => c.charCodeAt(0)));
      const {exports:wasm} = await WebAssembly.instantiate(await WebAssembly.compile(code));
      wasm.__wasm_call_ctors?.();
      function allocate(bytes) {
        const ptr = wasm.blood_alloc(bytes.length || 1, 16) >>> 0;
        if (!ptr) throw new Error("Allocation failed");
        new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes);
        return [ptr, bytes.length];
      }
      const packages = allocate(pkgs), options = allocate(defs);
      const capacity = 16777216, buffer = wasm.blood_alloc(capacity, 16) >>> 0;
      window.saved = "";
      window.fields = {};
      window.send = (event = "", values = [], source = null) => {
        const request = source !== null ? "import" : event && JSON.stringify({event, values});
        const inputs = [source ?? saved, window.frame?.state ?? "", request]
          .map(text => allocate(new TextEncoder().encode(text)));
        const length = wasm.editor(...inputs.flat(), ...packages, ...options, buffer, capacity);
        for (const [ptr, size] of inputs) wasm.blood_free(ptr, size || 1);
        if (!length) throw new Error("No mobile reply");
        const result = JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(
          new Uint8Array(wasm.memory.buffer, buffer, length)));
        if (result.error) { window.problem = result.error; return; }
        window.problem = "";
        window.frame = result;
        if (result.write) window.saved = result.write;
        const main = document.querySelector("main");
        main.replaceChildren();
        // The phone drawer and tablet sidebar both submit these Blood controls.
        const sidebar = [...result.machines, ...result.configs];
        for (const row of [...result.nav, ...result.tabs, ...result.tools, ...sidebar, ...result.scopes, ...result.cards, ...result.rows]) {
          if (!row.event) continue;
          const button = document.createElement("button");
          button.textContent = row.kind === "add" ? "Add " + row.title : row.title;
          button.onclick = () => send(row.event, row.inputs.map(input => ({
            key:input.key, value:fields[input.key] ?? input.value
          })));
          main.append(button);
        }
      };
      window.reopen = bytes => { window.saved = bytes; window.frame = null; send(); };
      send();
    }, files);
    const tap = async (name, fields = {}) => {
      await page.evaluate(values => window.fields = values, fields);
      await page.getByRole("button", {name, exact:true}).first().tap({timeout:3500});
      const problem = await page.evaluate(() => window.problem);
      if (problem) throw new Error(name + " " + problem);
    };
    const seen = {width, before:await page.evaluate(() => saved)};
    await tap("Rename Untitled configuration", {value:"Mobile"});
    await tap("Editor");
    seen.navigation = await page.evaluate(() =>
      frame.nav.map(tab => tab.title).join(",") === "Editor,Map,Assignments" &&
      frame.tabs.find(tab => tab.selected)?.title === "Compose" && frame.cards.length === 7);
    await tap("Add machine", {value:"atlas"});
    await tap("Add machine", {value:"orion"});
    await tap("atlas");
    seen.sidebar = await page.evaluate(() => frame.machines[0].selected && frame.configs[0].note === "2" &&
      frame.scopes[1].selected && frame.assignment === "Editing atlas only" && !saved);
    seen.sharedPages = [];
    for (const tab of ["Home profiles", "Assign", "View Nix"]) {
      await tap(tab);
      seen.sharedPages.push(await page.evaluate(() => frame.scopes.length ? "" : frame.assignment));
      await tap("Compose");
      seen.sidebar &&= await page.evaluate(() => frame.machines[0].selected && frame.scopes[1].selected);
    }
    await tap("Assign");
    await tap("Unassign");
    await tap("Compose");
    seen.afterUnassign = await page.evaluate(() => frame.scopes[0].selected ? frame.assignment : "");
    await tap("Undo");
    await tap("atlas");
    await tap("Configuration · all machines");
    await tap("Home profiles");
    await tap("New profile", {name:"Tools",git:"On"});
    await tap("Packages");
    await tap("Editing · system", {value:"profile:Tools"});
    seen.sharedPages.push(await page.evaluate(() => frame.scopes.length ? "" : frame.assignment));
    await tap("Undo");
    await tap("Undo");
    await tap("Undo");
    seen.sidebar &&= await page.evaluate(() => !frame.machines.length && frame.configs[0].note === "0");
    await tap("Search by task or name", {value:"media"});
    seen.filter = await page.evaluate(() => frame.refresh && frame.cards.map(card => card.title).join(",") ===
      "Jellyfin,Find package,Find setting,Find service");
    await tap("Search by task or name", {value:""});
    await tap("Add Essentials");
    await tap("Shared · 1");
    seen.scope = await page.evaluate(() => frame.nodes[0].selected &&
      frame.rows.some(row => row.kind === "scope" && row.selected && row.title === "Shared · 1"));
    await tap("Only here");
    await tap("Map");
    seen.map = await page.evaluate(() => frame.page === "Map" && frame.rows.some(row => row.title === "Mobile"));
    await tap("Assignments");
    seen.assignments = await page.evaluate(() => frame.page === "Machines" &&
      frame.rows.some(row => row.title === "Register machine"));
    await tap("Editor");
    await tap("Time zone", {value:"Europe/Berlin"});
    await tap("Undo");
    await tap("Redo");
    await tap("Users");
    await tap("Add user", {name:"alice",full:"Alice Mobile"});
    seen.account = await page.evaluate(() => frame.rows.find(r => r.title === "Edit alice").inputs.find(i => i.key === "full").value);
    await tap("Packages");
    await tap("Search Packages", {value:"ripgrep"});
    await tap("Add ripgrep");
    seen.package = await page.evaluate(() => frame.rows.some(r => r.title === "Remove ripgrep"));
    await tap("All settings");
    await tap("Search Settings", {value:"services.printing.enable"});
    await tap("services.printing.enable", {value:"true"});
    await tap("Marketplace");
    seen.market = await page.evaluate(() => frame.rows.some(r => r.title === "Share a setup"));
    await page.evaluate(() => send(frame.back));
    seen.back = await page.evaluate(() => frame.page === "Editor");
    await tap("Preview");
    seen.preview = await page.evaluate(() => frame.rows[0].title);
    await tap("View Nix");
    seen.proposed = await page.evaluate(() => frame.rows.find(r => r.kind === "code").title);
    await page.evaluate(() => send(frame.back));
    await tap("Review");
    seen.confirm = await page.evaluate(() => !!frame.rows.find(r => r.title === "Save library").confirm && !saved);
    await tap("Save library");
    seen.saved = await page.evaluate(() => saved);
    const zone = () => page.evaluate(() => frame.rows.find(r => r.title === "Time zone").inputs[0].value);
    await page.evaluate(() => reopen(saved));
    seen.reopened = await zone();
    await tap("Time zone", {value:"Asia/Tokyo"});
    await tap("Review");
    await page.evaluate(() => send(frame.back));
    seen.cancelled = await page.evaluate(() => saved);
    await tap("Review");
    await tap("Save library");
    await page.evaluate(() => reopen(saved));
    seen.updated = await zone();
    await page.evaluate(bytes => { window.saved = ""; window.frame = null; send("", [], bytes); }, seen.saved);
    await tap("Cancel import");
    seen.importCancelled = await page.evaluate(() => frame.canImport && !saved);
    await page.evaluate(bytes => { window.frame = null; send("", [], bytes); }, seen.saved);
    await tap("Save library");
    seen.imported = await page.evaluate(() => saved);
    await tap("All settings");
    await tap("Search Settings", {value:"networking.firewall.allowedTCPPorts"});
    await tap("networking.firewall.allowedTCPPorts", {value:"22 443"});
    await tap("Network");
    seen.firewall = await page.evaluate(() => frame.rows.map(row => [row.title, row.note]));
    seen.unrecognized = await page.evaluate(() => { reopen("# user module"); return problem && saved; });
    observations.push({...seen, unexpected});
    await page.close();
  }
  writeFileSync(out+"/mobile.nix", observations[0].saved);
  writeFileSync(out+"/mobile.json", JSON.stringify(observations));
} finally { await browser.close(); }
