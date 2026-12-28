// Windows and browser interop. The browser receives only the temporary file path.
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { closeSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";

function windows(command, input = "") {
  return execFileSync("powershell.exe", ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command",
    "$ErrorActionPreference='Stop'; [Console]::InputEncoding=[Console]::OutputEncoding=[Text.UTF8Encoding]::new(); " + command],
    { input, encoding: "utf8", timeout: 15000, stdio: ["pipe", "pipe", "ignore"] }).trim();
}

// Resolve the HTTP browser, since an editor may own the .html association.
// Never execute the command template or interpolate a file path into shell code.
function openWindows(file) {
  const path = execFileSync("wslpath", ["-w", file], { encoding: "utf8" }).trim();
  console.log("Opening your Windows browser. If it blocks the new tab, choose Open workspace.");
  windows(String.raw`
    $id = Get-ItemPropertyValue -LiteralPath 'HKCU:\Software\Microsoft\Windows\Shell\Associations\UrlAssociations\http\UserChoice' -Name ProgId
    $cmd = (Get-Item -LiteralPath "Registry::HKEY_CLASSES_ROOT\$id\shell\open\command").GetValue('')
    if ($cmd -notmatch '^"([^"]+\.exe)"\s') { throw 'Unknown browser' }
    $uri = [Uri]::new([Console]::In.ReadToEnd())
    Start-Process -FilePath $Matches[1] -ArgumentList $uri.AbsoluteUri
  `, path);
}

export async function launch(url, themeFile, key, events, dir, open) {
  if (!/^http:\/\/127\.0\.0\.1:\d+\/$/.test(url) || !/^[0-9a-f]{64}$/.test(key)) throw new Error();
  const template = readFileSync(new URL("./browser-launch.html", import.meta.url), "utf8");
  const file = join(dir, "haenix-" + randomUUID() + ".html");
  let pending = true;
  function remove() {
    if (pending) unlinkSync(file);
    pending = false;
  }
  const fd = openSync(file, "wx", 0o600);
  process.once("exit", remove);
  const lines = createInterface({ input: events });
  const messages = lines[Symbol.asyncIterator]();
  const timer = setTimeout(() => lines.close(), 90000);
  try {
    try { writeFileSync(fd, template.replace("@ORIGIN@", new URL(url).origin).replace("@KEY@", key)); }
    finally { closeSync(fd); }
    await open(file);
    for await (const event of messages) {
      if (event === "host:open") {
        remove();
        clearTimeout(timer);
        console.log("Connected locally. Close the tab or press Ctrl+C here to stop Haenix.");
      } else if (event === "host:close") return;
      else if (themeFile && /^host:(system|light|dark)$/.test(event)) {
        try {
          const tmp = themeFile + "." + process.pid;
          writeFileSync(tmp, event.slice(5), { flag: "wx", mode: 0o600 });
          renameSync(tmp, themeFile);
        } catch { console.error("Could not save the color theme."); }
      }
    }
    throw new Error();
  } finally {
    clearTimeout(timer);
    events.destroy();
    remove();
    process.off("exit", remove);
  }
}

if (import.meta.main) {
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.once(signal, () => process.exit(130));
  try {
    const base = windows("[Environment]::GetFolderPath('LocalApplicationData')");
    const dir = execFileSync("wslpath", ["-u", base], { encoding: "utf8" }).trim();
    await launch(process.argv[2], process.argv[3], readFileSync(process.argv[4], "utf8"),
      process.stdin, join(dir, "Temp"), openWindows);
  } catch {
    console.error("Windows browser connection failed or expired. Check WSL interop and localhost forwarding. Try HAENIX_BROWSER=isolated or the manual scripts/web.sh launcher.");
    process.exitCode = 1;
  }
}
