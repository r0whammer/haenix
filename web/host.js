const byId = id => document.getElementById(id);
const automatic = document.body.dataset.launch;
const browserHost = automatic === "windows";
const nativeHost = automatic === "native";
function notifyDesktop(message) {
  if (window.chrome?.webview) window.chrome.webview.postMessage(message);
  else window.webkit.messageHandlers.haenix.postMessage(message);
}
// Closing a native window also stops its worker. Once a save is accepted,
// wait for the worker's reply even if navigation cancels the view request.
let publishing = 0;
async function desktopSave(send) {
  const close = byId("disconnect");
  publishing++;
  close.disabled = true;
  close.textContent = "Saving…";
  try { return await send(); }
  finally {
    if (--publishing === 0) {
      close.disabled = false;
      close.textContent = "Folders";
      if (!session) notifyDesktop("failed");
    }
  }
}
// CSS handles the live palette, including OS changes while System is selected.
byId("theme").addEventListener("change", ({ target }) => {
  if (nativeHost && session) notifyDesktop(target.value);
  else if (browserHost && session) signalHost(target.value);
  else if (window.haenixSetTheme) window.haenixSetTheme(target.value);
  else window.webkit?.messageHandlers?.haenixTheme?.postMessage(target.value);
});
const form = byId("auth");
const input = byId("key");
const managedOpen = byId("managed-open");
const status = byId("status");
const encoder = new TextEncoder();
let hub, session, request;
if (automatic) status.textContent = "Opening your local folder…";

// Only a system-browser launch has a lifecycle pipe to the owning terminal.
async function signalHost(event) {
  try {
    const response = await fetch("/api/host", {
      method: "POST", mode: "same-origin", redirect: "error", credentials: "omit",
      cache: "no-store", keepalive: true, signal: AbortSignal.timeout(10000),
      headers: { Authorization: "Bearer " + session, "X-Haenix-Host": event },
    });
    return response.ok;
  } catch { return false; }
}

function connectBrowser() {
  const launcher = window.opener;
  if (!launcher) {
    status.textContent = "Reopen the workspace from the Haenix launcher.";
    return;
  }
  async function receive(event) {
    if (event.source !== launcher || !["null", "file://"].includes(event.origin) ||
        typeof event.data?.haenixKey !== "string" || !/^[0-9a-f]{64}$/.test(event.data.haenixKey)) return;
    window.removeEventListener("message", receive);
    session = event.data.haenixKey;
    if (!await signalHost("open")) return disconnect("Could not connect. Restart Haenix.");
    launcher.postMessage("haenix-connected", "*");
    window.opener = null;
    read();
  }
  window.addEventListener("message", receive);
  // Only non-sensitive notifications go to the file's opaque origin.
  launcher.postMessage("haenix-ready", "*");
}

function label(text) {
  if (typeof text !== "string" || !text.isWellFormed()) return false;
  let state = 0;
  for (const byte of encoder.encode(text)) {
    state = hub.label_byte(state, byte);
    if (!state) return false;
  }
  return state > 0 && state <= 255;
}

function disconnect(message) {
  request?.abort();
  if (browserHost && session) signalHost("close");
  session = null;
  window.dispatchEvent(new CustomEvent("haenix-disconnect"));
  input.value = "";
  byId("disconnect").hidden = true;
  byId("login").hidden = !!automatic;
  status.textContent = message;
  if (nativeHost && message && !publishing) notifyDesktop("failed");
  if (!automatic) input.focus();
}

const errors = [
  "",
  "Access denied. Check the access key and try again.",
  "Could not connect. Restart Haenix and reopen this folder.",
  "Incompatible response. Rebuild the web assets and restart Haenix.",
  "Choose an empty folder or a folder with a saved Haenix configuration library.",
];

async function read(managed = false) {
  form.querySelector("button").disabled = managedOpen.disabled = true;
  status.textContent = managed ? "Connecting to machine service…" : "Opening folder…";
  request?.abort();
  const controller = request = new AbortController();
  try {
    const response = await fetch("/api/machines", {
      method: "POST", mode: "same-origin", redirect: "error",
      credentials: "omit", cache: "no-store", headers: { Authorization: "Bearer " + session },
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
    });
    const data = response.ok ? await response.json() : null;
    if (controller.signal.aborted) return;
    const valid = data?.library === true && label(data.project);
    const panel = hub.view(response.status, data?.version === 1 ? 1 : 0, Number(valid));
    // Only a manual login can choose the machine service. Keep the Wasm
    // library gate and both automatic launch paths unchanged.
    if (managed && !automatic && (panel === 0 || panel === 4)) {
      if (!managedProject(data)) return disconnect("A managed machine project is required. For a library, choose Open workspace.");
      byId("login").hidden = true;
      byId("disconnect").hidden = false;
      status.textContent = "";
      return connectOperations(data, controller.signal);
    }
    if (panel) return disconnect(errors[panel]);

    byId("login").hidden = true;
    byId("composer").hidden = false;
    await connectComposer(data);
    if (controller.signal.aborted) return;
    status.textContent = "";
    const close = byId("disconnect");
    close.hidden = false;
    if (nativeHost) {
      close.textContent = "Folders";
      close.title = "Close this folder and show recent folders";
      notifyDesktop("opened");
    }
  } catch {
    if (!controller.signal.aborted) disconnect(errors[2]);
  } finally {
    if (controller === request) {
      form.querySelector("button").disabled = false;
      managedOpen.disabled = !!automatic;
    }
  }
}

form.onsubmit = event => {
  event.preventDefault();
  if (form.querySelector("button").disabled) return;
  session = input.value;
  input.value = "";
  read(event.submitter === managedOpen);
};
let closing=false;
byId("disconnect").onclick = async () => {
  if (closing) return;
  if (runningRehearsal) {
    closing=true;
    byId("composer").inert=true;
    const stopped=await stopRehearsal();
    byId("composer").inert=false;
    closing=false;
    if (!stopped && !confirm("Haenix could not confirm preview cancellation. Close anyway?")) {
      if (nativeHost) notifyDesktop("stay");
      return;
    }
    runningRehearsal=null;
  }
  if (nativeHost) {
    disconnect("");
    notifyDesktop("close");
  } else disconnect(automatic
    ? "Workspace closed. You can close this window."
    : "Workspace closed. Stop Haenix in the terminal to expire the key.");
};
window.addEventListener("pagehide", () => {
  if (session && runningRehearsal) void stopRehearsal();
  disconnect("");
});

try {
  const wasm = await WebAssembly.instantiateStreaming(fetch("/app.wasm", { mode: "same-origin" }));
  hub = wasm.instance.exports;
  if (!hub.view || !hub.label_byte) throw new Error();
  byId("fallback").hidden = true;
  input.disabled = form.querySelector("button").disabled = false;
  if (!automatic) {
    byId("managed-login").hidden = false;
    managedOpen.disabled = false;
  }
  if (browserHost) connectBrowser();
  if (nativeHost) {
    // The window close button uses the same draft confirmations as the header.
    window.haenixRequestClose = () => {
      byId("disconnect").click();
      if (session && !closing) notifyDesktop("stay");
    };
    window.haenixOpen = (key, theme) => {
      delete window.haenixOpen;
      byId("theme").value = theme;
      session = key;
      read();
    };
    notifyDesktop("ready");
  }
} catch {
  if (nativeHost) notifyDesktop("failed");
  byId("fallback").textContent = "WebAssembly unavailable. Restart Haenix to rebuild the assets and use a current browser.";
  if (automatic) status.textContent = byId("fallback").textContent;
}
