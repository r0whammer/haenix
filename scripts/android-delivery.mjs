// Windows HTTP adapter for the explicit -Deliver action. No directory serving.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createServer as createSecureServer } from "node:https";
import { BlockList, isIPv4 } from "node:net";
import { Readable, pipeline } from "node:stream";
import { setTimeout as delay } from "node:timers/promises";

// Complete each write separately so slow transfers reset the socket's idle timer.
function* chunks(bytes) {
  const size = 64 * 1024;
  for (let offset = 0; offset < bytes.length; offset += size) yield bytes.subarray(offset, offset + size);
}

function sendFile(req, res, body, file) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
  res.setHeader("Content-Type", file ? "application/vnd.android.package-archive" : "text/html; charset=utf-8");
  res.setHeader("Content-Length", body.length);
  if (file) res.setHeader("Content-Disposition", 'attachment; filename="' + file + '"');
  res.end(req.method === "HEAD" ? undefined : body);
}

// A user can explicitly open the existing browser download from Haenix.
// Authenticate the short-lived URL without exposing the native update proof
// or redirecting the browser to a longer-lived link.
function browserFallback({address, peers, expires, bytes, file, known, current, tls, report}) {
  const keys = tls.browserKeys.filter(([id]) => known.has(id));
  const started = Date.now();
  const server = createServer({headersTimeout:8000, requestTimeout:12000}, (req, res) => {
    const refuse = () => res.writeHead(404, {"Connection":"close", "Cache-Control":"no-store"})
      .end("Link unavailable. Check both clocks and tap Wi-Fi update again.");
    const host = address + ":" + req.socket.localPort;
    const path = /^\/download\/(\d{13})\/([a-f0-9]{64})\/Haenix\.apk$/.exec(req.url);
    const now = Date.now();
    if (!path || now >= expires || req.headers.host !== host ||
        !["GET", "HEAD"].includes(req.method)) return refuse();
    if (!peers.check(req.socket.remoteAddress)) {
      report("Browser request outside the delivery network.");
      res.writeHead(404, {"Connection":"close", "Cache-Control":"no-store"})
        .end("Your device is outside the delivery network. Join the PC's Wi-Fi or include your VPN address or subnet when starting delivery.");
      return;
    }
    const issued = Number(path[1]);
    if (issued < started || issued > now + 5000 || now - issued > 120000) return refuse();
    const data = "http://" + host + "/download/" + path[1];
    const ticket = Buffer.from(path[2], "hex");
    const match = keys.find(([, key]) => timingSafeEqual(createHmac("sha256", key).update(data).digest(), ticket));
    if (!match) return refuse();
    if (match[0] === current) {
      if (req.method === "GET") report("Browser confirmed this build is current.");
      sendFile(req, res, Buffer.from('<meta name="viewport" content="width=device-width"><h2>Haenix is up to date.</h2>You can close this tab.'));
      return;
    }
    if (req.method === "GET") report("Browser download requested from Haenix.");
    sendFile(req, res, bytes, file);
  });
  server.maxConnections = 8;
  server.setTimeout(15000);
  return server;
}

// The app knows one PC and pins its TLS certificate. Only clients with a
// copy of a previously delivered build can request a replacement.
async function publishUpdate({tls, address, peers, bytes, digest, expires, file}) {
  // Fixed messages only. Never echo client data, URLs or APK proofs.
  const report = tls.report ?? (() => {});
  const builds = () => readFileSync(tls.registry, "ascii").trim().toLowerCase().split(/\r?\n/);
  const fingerprint = proof => createHash("sha256").update(proof).digest("hex");
  const current = fingerprint(createHash("sha512").update(bytes).digest("hex"));
  const known = new Set(builds());
  const requested = new WeakSet();
  const server = createSecureServer({pfx:tls.pfx, passphrase:tls.passphrase, minVersion:"TLSv1.2",
    handshakeTimeout:8000, headersTimeout:8000, requestTimeout:12000}, (req, res) => {
    requested.add(req.socket);
    const proof = req.headers["x-haenix-base"];
    const base = /^[a-f0-9]{128}$/.test(proof) ? fingerprint(proof) : null;
    if (Date.now() >= expires || req.method !== "GET" || req.url !== "/update" || !known.has(base)) {
      if (!base) report("Secure request missing the installed APK proof.");
      else report("Request refused. Check that this device has a Wi-Fi build from this PC.");
      res.writeHead(404).end();
      return;
    }
    // Only tell a registered client why its current network was refused.
    if (!peers.check(req.socket.remoteAddress)) {
      report("Secure request outside the delivery network. Join the PC's Wi-Fi or rerun with -DeviceAddress or -VpnSubnet.");
      res.writeHead(403, {"Cache-Control":"no-store"}).end();
      return;
    }
    if (base === current) {
      report("Device already has this build.");
      res.writeHead(204).end();
      return;
    }
    res.writeHead(200, {"Content-Type":"application/vnd.android.package-archive", "Content-Length":bytes.length,
      "Cache-Control":"no-store", "Connection":"close", "X-Haenix-SHA256":digest});
    pipeline(Readable.from(chunks(bytes), {objectMode:false}), res,
      error => report(error ? "Download interrupted." : "APK sent. Check the device for confirmation."));
  });
  server.on("tlsClientError", () => report("Secure connection failed before the update request."));
  server.on("secureConnection", socket => socket.once("close", () => {
    if (!requested.has(socket)) report("Secure connection closed before the update request.");
  }));
  server.maxConnections = 8;
  server.setTimeout(15000);
  // Allow the preceding action to release the update port. Its one-time
  // browser link continues to serve the original snapshot until expiry.
  for (let attempt = 0; ; attempt++) {
    if (builds().at(-1) !== current) throw new Error("An updated build is already available.");
    try {
      server.listen(tls.port, address);
      await once(server, "listening");
      break;
    } catch (error) {
      if (error.code !== "EADDRINUSE" || attempt >= 10) throw error;
      await delay(250);
    }
  }
  let browser;
  if (tls.browserKeys?.length) {
    try {
      browser = browserFallback({address, peers, expires, bytes, file, known, current, tls, report});
      browser.listen(tls.browserPort, address);
      await once(browser, "listening");
    } catch {
      browser?.close();
      browser = undefined;
      report("Use browser is unavailable. The direct link and secure updates still work.");
    }
  }
  const release = (drain = false) => {
    clearInterval(watch);
    if (drain) report("A newer delivery took over Wi-Fi updates. This browser link still serves the original build.");
    server.close();
    browser?.close();
    if (!drain) {
      server.closeAllConnections();
      browser?.closeAllConnections();
    }
  };
  const watch = setInterval(() => {
    try { if (builds().at(-1) !== current) release(true); }
    catch { release(); }
  }, 1000).unref();
  return {release, port:server.address().port, browserPort:browser?.address().port};
}

// The entire range must stay within a single private IPv4 block. Only
// loopback tests may use loopback peers.
function privateRange(ip, prefix, loopback) {
  if (!isIPv4(ip) || !Number.isInteger(prefix) || prefix > 32) return false;
  if (loopback) return ip.startsWith("127.") && prefix >= 8;
  return (ip.startsWith("10.") && prefix >= 8) ||
    (ip.startsWith("192.168.") && prefix >= 16) ||
    (/^172\.(1[6-9]|2\d|3[01])\./.test(ip) && prefix >= 12);
}

export function deliveryPeers({address, prefix, deviceAddress, vpnSubnet}) {
  // PowerShell selects a physical Private network. Never widen it to a wildcard.
  const loopback = address === "127.0.0.1" && prefix === 32;
  if (!privateRange(address, prefix, loopback)) {
    throw new Error("Expected a private IPv4 subnet.");
  }
  const peers = new BlockList();
  peers.addSubnet(address, prefix);
  if (deviceAddress !== undefined && vpnSubnet !== undefined) {
    throw new Error("Choose either -DeviceAddress or -VpnSubnet.");
  }
  if (deviceAddress !== undefined) {
    if (!privateRange(deviceAddress, 32, loopback)) {
      throw new Error("Expected one private device IPv4 address.");
    }
    peers.addAddress(deviceAddress);
  }
  if (vpnSubnet !== undefined) {
    const [ip, size] = String(vpnSubnet).split("/");
    const bits = Number(size);
    // Reject host bits instead of silently rounding down to a larger range.
    if (vpnSubnet !== ip + "/" + bits || !privateRange(ip, bits, loopback) ||
        ip.split(".").reduce((n, octet) => n * 256 + Number(octet), 0) % 2 ** (32 - bits) !== 0) {
      throw new Error("Expected a private IPv4 network in CIDR notation, for example 192.168.50.0/24.");
    }
    peers.addSubnet(ip, bits);
  }
  return peers;
}

export async function shareApk(options, lifetime = 2 * 60 * 60 * 1000) {
  const {address, revision, apk, digest, tls} = options;
  const peers = deliveryPeers(options);
  // Another checkout can replace the shared output after the build lock is released.
  const bytes = readFileSync(apk);
  if (!/^[a-f0-9]{10,64}(-local)?$/.test(revision) ||
      createHash("sha256").update(bytes).digest("hex") !== digest.toLowerCase()) {
    throw new Error("The build changed before delivery. Run the action again.");
  }
  const root = "/" + randomBytes(16).toString("base64url");
  const file = "Haenix-" + revision + ".apk";
  const path = root + "/" + file;
  const expires = Date.now() + lifetime;
  const until = new Date(expires).toLocaleTimeString([], {hour:"numeric", minute:"2-digit", timeZoneName:"short"});
  const page = Buffer.from(readFileSync(new URL("./android-download.html", import.meta.url), "utf8")
    .replace("@PATH@", path).replaceAll("@FILE@", file)
    .replace("@SIZE@", (bytes.length / 1e6).toFixed(1)).replace("@TIME@", until));

  const server = createServer({headersTimeout:8000, requestTimeout:12000}, (req, res) => {
    const download = req.url === path;
    const landing = req.url === root || req.url === root + "/";
    if (Date.now() >= expires || !peers.check(req.socket.remoteAddress) ||
        req.headers.host !== address + ":" + req.socket.localPort ||
        !["GET", "HEAD"].includes(req.method) || (!download && !landing)) {
      res.writeHead(404, {"Connection":"close"}).end();
      return;
    }
    sendFile(req, res, download ? bytes : page, download ? file : null);
  });
  server.maxConnections = 16;
  server.listen(0, address);
  await once(server, "listening");
  let update;
  if (tls) {
    try { update = await publishUpdate({tls, address, peers, bytes, digest:digest.toLowerCase(), expires, file}); }
    catch (error) {
      console.error("In-app update unavailable. Use the browser link.", error.code || error.message);
    }
  }
  function stop() {
    update?.release();
    clearTimeout(timer);
    server.close();
    server.closeAllConnections();
  }
  const timer = setTimeout(stop, lifetime).unref();
  const origin = "http://" + address + ":" + server.address().port;
  return {url:origin + root, downloadUrl:origin + path, until, stop, updatePort:update?.port, browserPort:update?.browserPort};
}

function networkOptions(address, prefix, extra) {
  const vpn = "--vpn-subnet=";
  const peer = extra?.startsWith(vpn) ? {vpnSubnet:extra.slice(vpn.length)} : {deviceAddress:extra};
  return {address, prefix:Number(prefix), ...peer};
}

if (import.meta.main && process.argv[2] === "--check-network") {
  // Fail before building or superseding a working delivery.
  try { deliveryPeers(networkOptions(...process.argv.slice(3))); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
} else if (import.meta.main) {
  const [, , address, prefix, revision, apk, digest, store, extra] = process.argv;
  const network = networkOptions(address, prefix, extra);
  const [passphrase, ...registrations] = readFileSync(0, "utf8").trim().split(/\r?\n/);
  const browserKeys = registrations.filter(line => /^[a-f0-9]{64} [A-Za-z0-9+/]{43}=$/.test(line))
    .map(line => [line.slice(0, 64), Buffer.from(line.slice(65), "base64")]);
  const tls = {port:43871, registry:store + ".builds", pfx:readFileSync(store + ".p12"),
    passphrase, browserPort:43872, browserKeys, report:message => console.log("Wi-Fi update: " + message)};
  const {url, downloadUrl, until, stop, updatePort} = await shareApk({...network, revision, apk, digest, tls});
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  if (updatePort) console.log("\nReady. Open Haenix and tap Wi-Fi update.");
  if (network.deviceAddress) console.log("This delivery also allows one configured private device address.");
  if (network.vpnSubnet) console.log("This delivery also allows the configured private VPN subnet.");
  console.log("\nFirst install or missing the update button? Open this link in Chrome:");
  console.log(downloadUrl);
  console.log("\nInstallation instructions: " + url);
  console.log("\nKeep this terminal open. Press Ctrl+C to stop. Link expires at " + until + ".");
}
