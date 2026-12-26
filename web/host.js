const byId = id => document.getElementById(id);
const form = byId("auth");
const input = byId("key");
const machines = byId("machines");
const refresh = byId("refresh");
const status = byId("status");
const encoder = new TextEncoder();
let hub, session, request;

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
  session = null;
  input.value = "";
  machines.replaceChildren();
  for (const field of ["project", "name", "count", "time"]) byId(field).textContent = "";
  byId("workspace").hidden = byId("disconnect").hidden = true;
  byId("login").hidden = false;
  status.textContent = message;
  input.focus();
}

const errors = [
  "",
  "Key rejected or expired. Use the current session file or restart Haenix.",
  "Can’t read the project. Check the terminal and restart Haenix if the server stopped.",
  "Incompatible server. Restart Haenix from this checkout and reload the page.",
  "Invalid project response. Check the selected project and restart Haenix.",
];

function select(index) {
  machines.selectedIndex = hub.selection(index, machines.length);
  byId("name").textContent = machines.value;
}

async function read() {
  const opening = !byId("login").hidden;
  refresh.disabled = form.querySelector("button").disabled = true;
  status.textContent = "Reading project…";
  const controller = request = new AbortController();
  try {
    const response = await fetch("/api/machines", {
      method: "POST", mode: "same-origin", redirect: "error",
      credentials: "omit", cache: "no-store", headers: { Authorization: "Bearer " + session },
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
    });
    const data = response.ok ? await response.json() : null;
    if (controller.signal.aborted) return;
    const names = data?.machines;
    const valid = Array.isArray(names) && label(data.project) && names.every(label);
    const panel = hub.view(response.status, Number.isSafeInteger(data?.version) &&
      data.version >= 0 && data.version <= 0xffffffff ? data.version : 0, valid ? names.length : -1);
    if (errors[panel]) return disconnect(errors[panel]);

    const previous = machines.value;
    machines.replaceChildren(...names.map(name => new Option(name, name)));
    select(names.indexOf(previous));
    machines.disabled = panel === 5;
    if (machines.disabled) byId("name").textContent = "No machines yet";
    byId("project").textContent = data.project;
    byId("count").textContent = names.length;
    byId("time").textContent = new Date().toLocaleTimeString();
    byId("login").hidden = true;
    byId("workspace").hidden = byId("disconnect").hidden = false;
    status.textContent = opening ? "" : "Snapshot refreshed.";
    if (opening) byId("overview").focus();
  } catch {
    if (!controller.signal.aborted) disconnect(errors[hub.view(0, 0, 0)]);
  } finally {
    refresh.disabled = form.querySelector("button").disabled = false;
  }
}

form.onsubmit = event => {
  event.preventDefault();
  session = input.value;
  input.value = "";
  read();
};
machines.onchange = () => select(machines.selectedIndex);
refresh.onclick = read;
byId("disconnect").onclick = () => disconnect("Disconnected. Stop Haenix in the terminal to expire the key.");
window.addEventListener("pagehide", () => disconnect(""));

try {
  const wasm = await WebAssembly.instantiateStreaming(fetch("/app.wasm", { mode: "same-origin" }));
  hub = wasm.instance.exports;
  if (!hub.view || !hub.label_byte || !hub.selection) throw new Error();
  byId("fallback").hidden = true;
  input.disabled = form.querySelector("button").disabled = false;
} catch {
  byId("fallback").textContent = "WebAssembly unavailable. Restart Haenix to rebuild the assets and use a current browser.";
}
