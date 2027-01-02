// Windows HTTP adapter for the explicit -Deliver action. No directory serving.
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { BlockList, isIPv4 } from "node:net";

export async function shareApk({address, prefix, revision, apk, digest}, lifetime = 2 * 60 * 60 * 1000) {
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
  const root = "/" + randomBytes(16).toString("base64url") + "/";
  const file = "Haenix-" + revision + ".apk";
  const expires = Date.now() + lifetime;
  const until = new Date(expires).toLocaleTimeString([], {hour:"numeric", minute:"2-digit", timeZoneName:"short"});
  const page = Buffer.from(readFileSync(new URL("./android-download.html", import.meta.url), "utf8")
    .replaceAll("@FILE@", file).replace("@SIZE@", (bytes.length / 1e6).toFixed(1)).replace("@TIME@", until));

  const server = createServer({headersTimeout:8000, requestTimeout:12000}, (req, res) => {
    const download = req.url === root + file;
    if (Date.now() >= expires || !peers.check(req.socket.remoteAddress) ||
        req.headers.host !== address + ":" + req.socket.localPort ||
        !["GET", "HEAD"].includes(req.method) || (!download && req.url !== root)) {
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
  function stop() {
    clearTimeout(timer);
    server.close();
    server.closeAllConnections();
  }
  const timer = setTimeout(stop, lifetime).unref();
  return {url:"http://" + address + ":" + server.address().port + root, until, stop};
}

if (import.meta.main) {
  const [, , address, prefix, revision, apk, digest] = process.argv;
  const {url, until, stop} = await shareApk({address, prefix:Number(prefix), revision, apk, digest});
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  console.log("\nOn the same trusted Wi-Fi, open this link in Chrome on your phone or tablet:");
  console.log(url);
  console.log("\nKeep this terminal open. Press Ctrl+C to stop. Link expires at " + until + ".");
}
