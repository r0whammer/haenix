const byId = id => document.getElementById(id);
const form = byId("auth");
const input = byId("key");
const machines = byId("machines");
const refresh = byId("refresh");
const status = byId("status");
const encoder = new TextEncoder();
let hub, session, request, snapshot;
const drafts = new Map();
let observed = 0, destination = 0;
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
  drafts.clear();
  byId("setup").hidden = byId("start-setup").hidden = true;
  byId("operations").replaceChildren();
  byId("edit-review").replaceChildren();
  window.dispatchEvent(new CustomEvent("haenix-disconnect"));
  editor.replaceChildren();
  showOverview();
  inspect(false);
  showReview(false);
  input.value = "";
  machines.replaceChildren();
  for (const field of ["project", "name", "time", "branch", "system", "reason", "changes",
    "draft", "scope", "progress", "generation", "upstream", "domain", "services", "people", "generated", "local", "pending", "empty", "exposure", "ownership"]) byId(field).textContent = "";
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
  byId("generation").textContent = "Unavailable";
  byId("progress").textContent = "";
  observed = 0;
  byId("people").textContent = detail?.people ?? "Unavailable";
  byId("ownership").textContent = !detail ? "Unavailable" : detail.managed ? "Managed module" : "Proposed module";
  byId("generated").textContent = detail?.generated ?? "Unavailable";
  byId("local").textContent = detail?.local ?? "Unavailable";
  for (const button of editButtons) button.disabled = !machines.value;
  toggle.disabled = !machines.value;
  if (!machines.value) inspect(false);
  renderSelection();
  window.dispatchEvent(new CustomEvent("haenix-select", { detail: { machine: machines.value } }));
  window.haenixOperations?.(machines.value, session);
}

function renderSelection() {
  const detail = snapshot.details?.[machines.selectedIndex];
  const draft = drafts.get(machines.value);
  const prefix = "services." + (detail?.serviceId || "jellyfin") + ".";
  const value = field => draft?.changes[prefix + field];
  const domain = value("route") ?? detail?.route ?? "";
  const exposure = { lan: "LAN", local: "Local" }[value("exposure")] || detail?.exposure || "Local";
  const enabled = value("enable") === "true" ? 1 : value("enable") === "false" ? 2 : 0;
  const route = hub.route_view(!!detail, !!detail?.exposure, !!domain, enabled);
  byId("services").textContent = ["Unavailable", "None", "Jellyfin", "Caddy, Jellyfin"][route];
  byId("domain").textContent = route === 3 ? domain : "";
  byId("exposure").textContent = exposure;
  byId("upstream").textContent = (route === 3 ? "Loopback" : exposure) + " \u00b7 8096";
  byId("route").hidden = route < 2;
  byId("route").classList.toggle("direct", route === 2);
  for (const node of document.querySelectorAll(".nodes [data-edit=caddy]")) node.hidden = route !== 3;
  byId("empty").textContent = route === 0 ? "Route information unavailable." :
    "No services selected. Open Services to explore routes.";
  byId("empty").hidden = route >= 2;

  const count = draft?.count ?? 0;
  byId("draft").hidden = !count;
  byId("draft").textContent = count ? count + " unsaved setting" + (count === 1 ? "" : "s") : "";
  const files = snapshot.details ? snapshot.changes : null;
  destination = hub.next_action(files?.length ?? -1, snapshot.manualFlake, !!count, observed);
  byId("deployment").disabled = action.disabled = !destination;
  byId("action-label").textContent = ["Review changes", "Review changes", "Review draft", "View operation"][destination];
  action.setAttribute("aria-controls", ["review", "review", "editor", "operations"][destination]);
  if (destination !== 1) showReview(false);
  const step = hub.workflow_step(destination, observed);
  document.querySelectorAll("#feature ol li").forEach((item, index) => {
    if (index + 1 === step) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
  });
}

window.addEventListener("haenix-draft", ({ detail }) => {
  if (!snapshot?.machines.includes(detail.machine)) return;
  if (detail.count) drafts.set(detail.machine, detail);
  else drafts.delete(detail.machine);
  if (detail.machine === machines.value) renderSelection();
});
window.addEventListener("haenix-saved", ({ detail }) => {
  if (!snapshot?.machines.includes(detail.machine)) return;
  if (drafts.get(detail.machine)?.digest === detail.digest) drafts.delete(detail.machine);
  showReview(false);
  read();
});
window.addEventListener("haenix-observation", ({ detail }) => {
  if (!snapshot || !machines.value || detail.machine !== machines.value) return;
  byId("generation").textContent = Number.isSafeInteger(detail.generation) && detail.generation > 0
    ? detail.generation : "Unavailable";
  observed = Number.isInteger(detail.step) && detail.step >= 1 && detail.step <= 4 ? detail.step : 0;
  byId("progress").textContent = label(detail.status) ? detail.status : "";
  renderSelection();
});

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
  document.querySelector(".rail [data-edit][aria-current]")?.removeAttribute("aria-current");
  overview.hidden = false;
  byId("home").setAttribute("aria-current", "page");
}

function validSummary(data) {
  if ([data.writable, data.trusted, data.admin].some(flag => flag !== undefined && typeof flag !== "boolean")) return false;
  if (data.details === undefined) return true; // Original names-only v1 snapshot.
  return Array.isArray(data.details) && data.details.length === data.machines.length &&
    data.details.every((item, i) => item?.name === data.machines[i] &&
      [item.system, item.services, item.generated, item.local].every(label) &&
      [item.route, item.exposure, item.serviceId ?? ""].every(value => value === "" || label(value)) &&
      Number.isSafeInteger(item.people) && item.people >= 0 && typeof item.managed === "boolean") &&
    (data.changes === null || (Array.isArray(data.changes) && data.changes.length <= 514 && data.changes.every(label))) &&
    typeof data.manualFlake === "boolean" && typeof data.reason === "string" &&
    (data.reason === "" || label(data.reason)) && typeof data.branch === "string";
}

function renderProject(data) {
  byId("project").textContent = data.project;
  byId("scope").textContent = [data.writable === true ? "Save enabled" : "Read only",
    data.trusted === true && "Trusted evaluation", data.admin === true && "Admin"].filter(Boolean).join(" \u00b7 ");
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
}

async function read() {
  const opening = !byId("login").hidden;
  refresh.disabled = form.querySelector("button").disabled = true;
  status.textContent = "Reading project…";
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
    window.setupConnected?.(data);
  } catch {
    if (!controller.signal.aborted) disconnect(errors[hub.view(0, 0, 0)]);
  } finally {
    if (controller === request) refresh.disabled = form.querySelector("button").disabled = false;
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
for (const button of editButtons) button.onclick = () => openEditor(button.dataset.edit);
function openEditor(section) {
  const detail = { machine: machines.value, section };
  window.dispatchEvent(new CustomEvent("haenix-edit", { detail }));
  // The optional editor owns its contents and unhides itself when ready.
  if (editor.hidden) {
    status.textContent = "Editor unavailable in this session.";
    return;
  }
  overview.hidden = true;
  byId("home").removeAttribute("aria-current");
  const current = ["jellyfin", "caddy"].includes(section) ? "services" : section;
  for (const button of document.querySelectorAll(".rail [data-edit]")) {
    if (button.dataset.edit === current) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
}
function navigate(open) {
  if (destination === 2) {
    const [path] = Object.keys(drafts.get(machines.value).changes);
    openEditor(path?.startsWith("users.") ? "people" : path?.startsWith("services.") ? "services" : "system");
  } else if (destination === 3) {
    byId("operations").tabIndex = -1;
    byId("operations").focus();
  } else if (destination === 1) {
    showOverview();
    showReview(open);
  }
}
action.onclick = () => navigate(review.hidden);
byId("deployment").onclick = () => navigate(true);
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
  if (!hub.view || !hub.label_byte || !hub.selection || !hub.route_view || !hub.next_action || !hub.workflow_step) throw new Error();
  byId("fallback").hidden = true;
  input.disabled = form.querySelector("button").disabled = false;
} catch {
  byId("fallback").textContent = "WebAssembly unavailable. Restart Haenix to rebuild the assets and use a current browser.";
}
