// Windows HTTP adapter for the explicit -Deliver action. No directory serving.
import { createHash, randomBytes } from "node:crypto";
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

// The app knows one PC and pins its TLS certificate. Only clients with a
// copy of a previously delivered build can request a replacement.
async function publishUpdate({tls, address, peers, bytes, digest, expires}) {
  // Fixed messages only. Never echo client data, URLs or APK proofs.
  const report = tls.report ?? (() => {});
  const builds = () => readFileSync(tls.registry, "ascii").trim().toLowerCase().split(/\r?\n/);
  const fingerprint = proof => createHash("sha256").update(proof).digest("hex");
  const current = fingerprint(createHash("sha512").update(bytes).digest("hex"));
  const known = new Set(builds());
  const server = createSecureServer({pfx:tls.pfx, passphrase:tls.passphrase, minVersion:"TLSv1.2",
    handshakeTimeout:8000, headersTimeout:8000, requestTimeout:12000}, (req, res) => {
    const proof = req.headers["x-haenix-base"];
    const base = /^[a-f0-9]{128}$/.test(proof) ? fingerprint(proof) : null;
    if (Date.now() >= expires || !peers.check(req.socket.remoteAddress) || req.method !== "GET" ||
        req.url !== "/update" || !known.has(base)) {
      report("Request refused. Check that this device has a Wi-Fi build from this PC.");
      res.writeHead(404).end();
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
  const release = (drain = false) => {
    clearInterval(watch);
    if (drain) report("A newer delivery took over Wi-Fi updates. This browser link still serves the original build.");
    server.close();
    if (!drain) server.closeAllConnections();
  };
  const watch = setInterval(() => {
    try { if (builds().at(-1) !== current) release(true); }
    catch { release(); }
  }, 1000).unref();
  return {release, port:server.address().port};
}

export async function shareApk({address, prefix, revision, apk, digest, tls}, lifetime = 2 * 60 * 60 * 1000) {
  // PowerShell selects a physical Private network. Never widen it to a wildcard.
  const local = [["10.", 8], ["172.", 12], ["192.168.", 16], ["127.0.0.1", 32]];
  const network = local.find(([start]) => address.startsWith(start));
  if (!isIPv4(address) || !network || prefix < network[1] || prefix > 32 ||
      (address.startsWith("172.") && !/^172\.(1[6-9]|2\d|3[01])\./.test(address))) {
    throw new Error("Expected a private IPv4 subnet.");
  }
  const peers = new BlockList();
  peers.addSubnet(address, prefix);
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
    const body = download ? bytes : page;
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
    res.setHeader("Content-Type", download ? "application/vnd.android.package-archive" : "text/html; charset=utf-8");
    res.setHeader("Content-Length", body.length);
    if (download) res.setHeader("Content-Disposition", 'attachment; filename="' + file + '"');
    res.end(req.method === "HEAD" ? undefined : body);
  });
  server.maxConnections = 16;
  server.listen(0, address);
  await once(server, "listening");
  let update;
  if (tls) {
    try { update = await publishUpdate({tls, address, peers, bytes, digest:digest.toLowerCase(), expires}); }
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
  return {url:origin + root, downloadUrl:origin + path, until, stop, updatePort:update?.port};
}

if (import.meta.main) {
  const [, , address, prefix, revision, apk, digest, store] = process.argv;
  const tls = {port:43871, registry:store + ".builds", pfx:readFileSync(store + ".p12"),
    passphrase:readFileSync(0, "utf8").trim(), report:message => console.log("Wi-Fi update: " + message)};
  const {url, downloadUrl, until, stop, updatePort} = await shareApk({address, prefix:Number(prefix), revision, apk, digest, tls});
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  if (updatePort) console.log("\nReady. Open Haenix on the same Wi-Fi and tap Wi-Fi update.");
  console.log("\nFirst install or missing the update button? Open this link in Chrome:");
  console.log(downloadUrl);
  console.log("\nInstallation instructions: " + url);
  console.log("\nKeep this terminal open. Press Ctrl+C to stop. Link expires at " + until + ".");
}
