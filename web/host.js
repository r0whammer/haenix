const byId = id => document.getElementById(id);
const form = byId("auth");
const input = byId("key");
const machines = byId("machines");
const refresh = byId("refresh");
const status = byId("status");
const encoder = new TextEncoder();
let hub, session, request, snapshot;
const editor = byId("editor");
const overview = byId("overview");
const toggle = byId("toggle");
const review = byId("review");
const action = byId("action");
const editButtons = document.querySelectorAll("[data-edit]");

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
  session = snapshot = null;
  window.dispatchEvent(new CustomEvent("haenix-disconnect"));
  editor.replaceChildren();
  showOverview();
  inspect(false);
  showReview(false);
  input.value = "";
  machines.replaceChildren();
  for (const field of ["project", "name", "time", "branch", "system", "reason", "changes",
    "domain", "services", "people", "generated", "local", "pending", "empty", "exposure", "ownership"]) byId(field).textContent = "";
  byId("workspace").hidden = byId("disconnect").hidden = true;
  byId("login").hidden = false;
  status.textContent = message;
  input.focus();
}

const errors = [
  "",
  "Key rejected or expired. Use the current session file or restart Haenix.",
  "Offline or unable to read the project. Check the terminal and restart Haenix if the server stopped.",
  "Incompatible server. Restart Haenix from this checkout and reload the page.",
  "Invalid project response. Check the selected project and restart Haenix.",
];

function select(index) {
  machines.selectedIndex = hub.selection(index, machines.length);
  const detail = snapshot.details?.[machines.selectedIndex];
  byId("name").textContent = machines.value || "No machines yet";
  byId("system").textContent = detail ? "NixOS · " + detail.system : "Architecture unavailable";
  byId("services").textContent = detail?.services ?? "Unavailable";
  byId("people").textContent = detail?.people ?? "Unavailable";
  byId("ownership").textContent = detail?.managed ? "Managed module" : "Proposed module";
  byId("generated").textContent = detail?.generated ?? "Unavailable";
  byId("local").textContent = detail?.local ?? "Unavailable";
  byId("domain").textContent = detail?.route ?? "";
  byId("exposure").textContent = detail?.exposure ?? "";
  const route = hub.route_view(!!detail, !!detail?.exposure, !!detail?.route);
  byId("route").hidden = route !== 3;
  byId("empty").textContent = ["Route information unavailable.", "No services selected. Open Services to explore routes.",
    "Jellyfin selected without a Caddy route.", ""][route];
  byId("empty").hidden = route === 3;
  for (const button of editButtons) button.disabled = !machines.value;
  toggle.disabled = !machines.value;
}

function showReview(open) {
  review.hidden = !open;
  action.setAttribute("aria-expanded", String(open));
  if (open) review.focus();
}

function inspect(open) {
  byId("inspector").hidden = !open;
  toggle.setAttribute("aria-expanded", String(open));
  if (open) byId("inspector").focus();
}

function showOverview() {
  editor.hidden = true;
  overview.hidden = false;
  byId("home").setAttribute("aria-current", "page");
}

function validSummary(data) {
  if (data.details === undefined) return true; // Original names-only v1 snapshot.
  return Array.isArray(data.details) && data.details.length === data.machines.length &&
    data.details.every((item, i) => item?.name === data.machines[i] &&
      [item.system, item.services, item.generated, item.local].every(label) &&
      [item.route, item.exposure].every(value => value === "" || label(value)) &&
      Number.isSafeInteger(item.people) && item.people >= 0 && typeof item.managed === "boolean") &&
    (data.changes === null || (Array.isArray(data.changes) && data.changes.length <= 514 && data.changes.every(label))) &&
    typeof data.manualFlake === "boolean" && typeof data.reason === "string" &&
    (data.reason === "" || label(data.reason)) && typeof data.branch === "string";
}

function renderProject(data) {
  byId("project").textContent = data.project;
  byId("branch").textContent = label(data.branch) ? data.branch : "Branch unavailable";
  byId("reason").textContent = data.reason ?? "";
  const files = data.details ? data.changes : undefined;
  byId("pending").textContent = files ? files.length + " pending project file" + (files.length === 1 ? "" : "s")
    : "Pending changes unavailable";
  byId("changes").replaceChildren(...(files ?? []).map(path => {
    const item = document.createElement("li");
    item.textContent = path;
    return item;
  }));
  byId("manual").hidden = !data.manualFlake;
  const eligible = hub.next_action(files?.length ?? -1, data.manualFlake);
  byId("deployment").disabled = action.disabled = !eligible;
  const first = byId("feature").querySelector("ol li");
  if (eligible) first.setAttribute("aria-current", "step");
  else first.removeAttribute("aria-current");
  if (!eligible) showReview(false);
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
    const valid = Array.isArray(names) && label(data.project) && names.every(label) && validSummary(data);
    const panel = hub.view(response.status, Number.isSafeInteger(data?.version) &&
      data.version >= 0 && data.version <= 0xffffffff ? data.version : 0, valid ? names.length : -1);
    if (errors[panel]) return disconnect(errors[panel]);

    const previous = machines.value;
    snapshot = data;
    machines.replaceChildren(...names.map(name => new Option(name, name)));
    select(names.indexOf(previous));
    machines.disabled = panel === 5;
    if (previous !== machines.value) showOverview();
    renderProject(data);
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
machines.onchange = () => {
  showOverview();
  select(machines.selectedIndex);
};
byId("home").onclick = () => { showOverview(); overview.focus(); };
for (const button of editButtons) button.onclick = () => {
  const detail = { machine: machines.value, section: button.dataset.edit };
  window.dispatchEvent(new CustomEvent("haenix-edit", { detail }));
  // The optional editor owns its contents and unhides itself when ready.
  if (editor.hidden) {
    status.textContent = "Editor unavailable in this session.";
    return;
  }
  overview.hidden = true;
  byId("home").removeAttribute("aria-current");
};
action.onclick = () => showReview(review.hidden);
byId("deployment").onclick = () => { showOverview(); showReview(true); };
toggle.onclick = () => inspect(byId("inspector").hidden);
byId("close").onclick = () => { inspect(false); toggle.focus(); };
window.addEventListener("keydown", event => {
  if (event.key !== "Escape" || !session) return;
  if (!byId("inspector").hidden) byId("close").click();
  else if (!review.hidden && !overview.hidden) { showReview(false); action.focus(); }
});
refresh.onclick = read;
byId("disconnect").onclick = () => disconnect("Disconnected. Stop Haenix in the terminal to expire the key.");
window.addEventListener("pagehide", () => disconnect(""));

try {
  const wasm = await WebAssembly.instantiateStreaming(fetch("/app.wasm", { mode: "same-origin" }));
  hub = wasm.instance.exports;
  if (!hub.view || !hub.label_byte || !hub.selection || !hub.route_view || !hub.next_action) throw new Error();
  byId("fallback").hidden = true;
  input.disabled = form.querySelector("button").disabled = false;
} catch {
  byId("fallback").textContent = "WebAssembly unavailable. Restart Haenix to rebuild the assets and use a current browser.";
}
