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
const machines = byId("machines");
const refresh = byId("refresh");
const status = byId("status");
if (automatic) status.textContent = "Opening your local workspace…";
const encoder = new TextEncoder();
let hub, session, request, snapshot;
const drafts = new Map();
const settings = new Map();
let compute = 0;
let observed = 0, destination = 0;
const editor = byId("editor");
const overview = byId("overview");
const toggle = byId("toggle");
const review = byId("review");
const action = byId("action");
const editButtons = document.querySelectorAll("[data-edit]");
const panelButtons = document.querySelectorAll("#deployment-links button");
const projectFiles = byId("deployment-links").querySelector("[aria-controls=review]");
let reviewOpener;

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
  session = snapshot = null;
  drafts.clear();
  settings.clear();
  compute = observed = destination = 0;
  for (const id of ["compute", "switch-panel", "recovery-panel"]) byId(id).replaceChildren();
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
    "draft", "scope", "progress", "generation", "upstream", "domain", "services", "people", "generated", "local", "pending", "empty", "exposure", "ownership", "overrides", "override-detail"]) byId(field).textContent = "";
  byId("workspace").hidden = byId("disconnect").hidden = true;
  byId("login").hidden = !!automatic;
  status.textContent = message;
  if (nativeHost && message && !publishing) notifyDesktop("failed");
  if (!automatic) input.focus();
}

const errors = [
  "",
  "Key rejected or expired. Reopen the workspace.",
  "Unable to read the workspace. Reopen the folder and try again.",
  "Incompatible server. Restart Haenix from this checkout and reload the page.",
  "Unable to open this workspace. Check the folder and try again.",
];

function select(index) {
  machines.selectedIndex = hub.selection(index, machines.length);
  const detail = snapshot.details?.[machines.selectedIndex];
  byId("name").textContent = machines.value || "No machines yet";
  byId("system").textContent = detail ? "NixOS · " + detail.system : "Architecture unavailable";
  byId("generation").textContent = "Unavailable";
  byId("progress").textContent = "";
  observed = compute = 0;
  byId("people").textContent = detail?.people ?? "Unavailable";
  byId("ownership").textContent = !detail ? "Unavailable" : detail.managed ? "Managed module" : "Proposed module";
  byId("generated").textContent = detail?.generated ?? "Unavailable";
  byId("local").textContent = detail?.local ?? "Unavailable";
  for (const button of editButtons) button.disabled = !machines.value;
  byId("all-options").disabled = byId("browse-options").disabled = !machines.value;
  toggle.disabled = !machines.value;
  if (!machines.value) inspect(false);
  renderSelection();
  window.dispatchEvent(new CustomEvent("haenix-select", { detail: { machine: machines.value } }));
  window.haenixOperations?.(machines.value, session);
  window.haenixCompute?.(machines.value, session);
  window.haenixSwitch?.(machines.value, session);
  window.haenixRecovery?.(machines.value, session);
}

function renderOverrides() {
  const saved = settings.get(machines.value);
  byId("overrides").textContent = saved?.summary ?? "Overrides unknown";
  byId("override-detail").textContent = saved?.description ??
    (snapshot.trusted ? "Saved time zone unknown. Open System to check the saved settings."
      : "Saved overrides unknown. Trusted evaluation is disabled for this workspace.");
}

window.addEventListener("haenix-settings", ({ detail }) => {
  if (!snapshot?.machines.includes(detail.machine)) return;
  const zone = Array.isArray(detail.fields) && detail.fields.find(field => field?.path === "time.timeZone");
  const local = detail.inspector?.machine === detail.machine &&
    typeof detail.inspector.local === "string" && detail.inspector.local.length > 0;
  const comparison = !label(zone?.defaultValue) ? 0 : zone.defaultValue === zone.effective ? 1 : 2;
  const view = hub.override_view(snapshot.trusted === true, label(zone?.effective), local, comparison);
  const summary = ["", "Time zone overridden by local.nix", "Time zone matches default",
    "Time zone differs from default", "Time zone evaluated"][view];
  if (summary) settings.set(detail.machine, {
    summary, description: summary + ". Saved effective time zone · " + zone.effective +
      ". Draft and running values are unverified.",
  });
  else if (snapshot.trusted && detail.diagnostics?.length) settings.set(detail.machine, {
    summary: "Overrides unknown", description: "Saved time zone unavailable. See diagnostics in System.",
  });
  else settings.delete(detail.machine);
  if (detail.machine === machines.value) renderOverrides();
});

window.addEventListener("haenix-invalidate", ({ detail }) => {
  if (detail?.machine) settings.delete(detail.machine);
  else settings.clear();
  if (snapshot && (!detail?.machine || detail.machine === machines.value)) {
    compute = 0;
    renderSelection();
  }
});

function renderSelection() {
  renderOverrides();
  const detail = snapshot.details?.[machines.selectedIndex];
  const draft = drafts.get(machines.value);
  const prefix = "services." + (detail?.serviceId || "jellyfin") + ".";
  const value = field => draft?.changes[prefix + field];
  const domain = value("route") ?? detail?.route ?? "";
  const unverified = !draft?.digest && Object.keys(draft?.changes ?? {}).some(path => path.startsWith("services."));
  const exposure = unverified ? "Unknown" : ({ lan: "LAN", local: "Local" }[value("exposure")] || detail?.exposure || "Local");
  const enabled = value("enable") === "true" ? 1 : value("enable") === "false" ? 2 : 0;
  const route = hub.route_view(!!detail, !!detail?.exposure, !!domain, enabled);
  byId("services").textContent = ["Unavailable", "None", "Jellyfin", "Caddy, Jellyfin"][route];
  byId("domain").textContent = route === 3 ? domain : "";
  byId("exposure").textContent = exposure;
  byId("upstream").textContent = unverified ? "Unknown" : (route === 3 ? "Loopback" : exposure) + " \u00b7 8096";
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
  destination = hub.next_action(files?.length ?? -1, snapshot.manualFlake, !!count, observed,
    compute, !!window.haenixSwitch);
  action.disabled = !destination;
  byId("action-label").textContent = ["Review changes", "Review changes", "Review draft", "View operation",
    "View validation", "Review switch"][destination];
  action.setAttribute("aria-controls", ["review", "review", "editor", "operations", "compute", "switch-panel"][destination]);
  const panels = {
    review: files?.length || snapshot.manualFlake, compute: window.haenixCompute,
    "switch-panel": window.haenixSwitch, operations: window.haenixOperations, "recovery-panel": window.haenixRecovery,
  };
  byId("deployment").disabled = byId("deployment-links").hidden = !machines.value || !Object.values(panels).some(Boolean);
  for (const button of panelButtons) button.hidden = !panels[button.getAttribute("aria-controls")];
  if (!panels.review) showReview(false);
  else action.setAttribute("aria-expanded", String(destination === 1 && !review.hidden));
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
  settings.clear();
  compute = 0;
  if (drafts.get(detail.machine)?.digest === detail.digest) drafts.delete(detail.machine);
  renderSelection();
  showReview(false);
  read();
});
window.addEventListener("haenix-compute", ({ detail }) => {
  if (!snapshot || !machines.value || detail.machine !== machines.value) return;
  compute = !detail.snapshot ? 0 : detail.code === "built" ? 2 :
    ["ready", "queued", "building", "evaluated", "failed", "cancelled", "timeout"].includes(detail.code) ? 1 : 0;
  renderSelection();
});
window.addEventListener("haenix-recovery", ({ detail }) => {
  if (snapshot && machines.value && detail.machine === machines.value && window.haenixRecovery)
    byId("recovery-panel").focus();
});
window.addEventListener("haenix-observation", ({ detail }) => {
  if (!snapshot || !machines.value || detail.machine !== machines.value) return;
  byId("generation").textContent = Number.isSafeInteger(detail.generation) && detail.generation > 0
    ? detail.generation : "Unavailable";
  observed = Number.isInteger(detail.step) && detail.step >= 1 && detail.step <= 4 ? detail.step : 0;
  byId("progress").textContent = label(detail.status) ? detail.status : "";
  renderSelection();
});

function showReview(open, opener = action) {
  review.hidden = !open;
  projectFiles.setAttribute("aria-expanded", String(open));
  action.setAttribute("aria-expanded", String(destination === 1 && open));
  if (open) {
    reviewOpener = opener;
    review.focus();
  }
}

function inspect(open) {
  byId("inspector").hidden = !open;
  toggle.setAttribute("aria-expanded", String(open));
  if (open) byId("inspector").focus();
}

function markNavigation(button) {
  document.querySelector(".rail [aria-current]")?.removeAttribute("aria-current");
  button.setAttribute("aria-current", "page");
}

function showOverview() {
  byId("options").hidden = true;
  editor.hidden = true;
  overview.hidden = false;
  markNavigation(byId("home"));
}

function focusOverview() {
  const heading = byId("name");
  heading.focus({ preventScroll: true });
  heading.scrollIntoView({ block: "nearest" });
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
  byId("pending").textContent = files ? files.length + " pending workspace file" + (files.length === 1 ? "" : "s")
    : "Pending changes unavailable";
  byId("changes").replaceChildren(...(files ?? []).map(path => {
    const item = document.createElement("li");
    item.textContent = path;
    return item;
  }));
  byId("manual").hidden = !data.manualFlake;
}

async function read() {
  const opening = !snapshot;
  refresh.disabled = form.querySelector("button").disabled = true;
  status.textContent = "Reading workspace…";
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
    if (!data.trusted) settings.clear();
    snapshot = data;
    machines.replaceChildren(...names.map(name => new Option(name, name)));
    select(names.indexOf(previous));
    machines.disabled = panel === 5;
    if (previous !== machines.value) showOverview();
    renderProject(data);
    byId("time").textContent = new Date().toLocaleTimeString();
    byId("login").hidden = true;
    byId("workspace").hidden = byId("disconnect").hidden = false;
    if (nativeHost) {
      byId("disconnect").textContent = "Folders";
      byId("disconnect").title = "Close this folder and show recent folders";
    }
    status.textContent = opening ? "" : "Snapshot refreshed.";
    if (opening) {
      byId("name").focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    byId("composer").hidden = !data.library;
    if (data.library) {
      byId("workspace").hidden = true;
      await connectComposer(data);
      if (controller.signal.aborted) return;
    } else window.setupConnected?.(data);
    if (opening && nativeHost) notifyDesktop("opened");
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
byId("home").onclick = () => { showOverview(); focusOverview(); };
for (const button of editButtons) button.onclick = () => openEditor(button.dataset.edit);
function openEditor(section) {
  byId("options").hidden = true;
  const detail = { machine: machines.value, section };
  // The editor focuses its destination synchronously. Remove the old page
  // from layout first so the browser sees the final position of that field.
  overview.hidden = true;
  window.dispatchEvent(new CustomEvent("haenix-edit", { detail }));
  // The optional editor owns its contents and unhides itself when ready.
  if (editor.hidden) {
    overview.hidden = false;
    status.textContent = "Editor unavailable for this workspace.";
    return;
  }
  const current = ["jellyfin", "caddy"].includes(section) ? "services" : section;
  const active = [...document.querySelectorAll(".rail [data-edit]")].find(button => button.dataset.edit === current);
  if (active) markNavigation(active);
}
function navigate(open) {
  if (destination === 2) {
    const [path] = Object.keys(drafts.get(machines.value).changes);
    openEditor(path?.startsWith("users.") ? "people" : path?.startsWith("services.") ? "services" : "system");
  } else if (destination >= 3) {
    byId(action.getAttribute("aria-controls")).focus();
  } else if (destination === 1) {
    showOverview();
    showReview(open);
  }
}
action.onclick = () => navigate(review.hidden);
byId("deployment").onclick = () => {
  showOverview();
  const links = byId("deployment-links");
  links.focus({ preventScroll: true });
  links.scrollIntoView({ block: "nearest" });
};
const deploymentPanels = "#deployment-links, #compute, #switch-panel, #operations, #recovery-panel";
byId("workspace").addEventListener("focusin", event => {
  if (overview.hidden) return;
  if (event.target.closest(deploymentPanels)) markNavigation(byId("deployment"));
  else if (overview.contains(event.target)) markNavigation(byId("home"));
});
for (const button of panelButtons) {
  button.onclick = () => {
    const id = button.getAttribute("aria-controls");
    if (id === "review") showReview(true, button);
    else byId(id).focus();
  };
}
toggle.onclick = () => inspect(byId("inspector").hidden);
byId("close").onclick = () => { inspect(false); toggle.focus(); };
window.addEventListener("keydown", event => {
  if (event.key !== "Escape" || event.defaultPrevented || !session) return;
  if (!byId("inspector").hidden) return byId("close").click();
  if (overview.hidden || event.target.matches?.("input, select, textarea")) return;
  const panel = event.target.closest?.(deploymentPanels);
  if (panel === byId("deployment-links")) byId("deployment").focus();
  else if (panel) byId("deployment-links").querySelector('[aria-controls="' + panel.id + '"]').focus();
  else if (!review.hidden) { showReview(false); reviewOpener.focus(); }
});
refresh.onclick = read;
byId("disconnect").onclick = () => {
  if (nativeHost) {
    disconnect("");
    notifyDesktop("close");
  } else disconnect(automatic
    ? "Workspace closed. You can close this window."
    : "Workspace closed. Stop Haenix in the terminal to expire the key.");
};
window.addEventListener("pagehide", () => disconnect(""));

try {
  const wasm = await WebAssembly.instantiateStreaming(fetch("/app.wasm", { mode: "same-origin" }));
  hub = wasm.instance.exports;
  if (!hub.view || !hub.label_byte || !hub.selection || !hub.route_view || !hub.next_action || !hub.workflow_step || !hub.override_view) throw new Error();
  byId("fallback").hidden = true;
  input.disabled = form.querySelector("button").disabled = false;
  if (browserHost) connectBrowser();
  if (nativeHost) {
    // The window close button uses the same draft confirmations as the header.
    window.haenixRequestClose = () => {
      byId("disconnect").click();
      if (session) notifyDesktop("stay");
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
