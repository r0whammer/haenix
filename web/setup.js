// DOM binding for the native setup endpoint. Keep the draft in form controls
// only for the lifetime of this connection. All dynamic content uses text nodes.
;(() => {
  const panel = byId("setup"), start = byId("start-setup"), workspace = byId("workspace");
  let controller, paused = false, connected = false;

  function clear() {
    controller?.abort();
    panel.replaceChildren();
    panel.hidden = true;
    paused = false;
    start.textContent = "Project setup";
  }
  window.addEventListener("haenix-disconnect", () => {
    clear();
    connected = false;
    start.hidden = true;
  });

  window.setupConnected = data => {
    start.hidden = false;
    if (!connected && !data.machines.length) openGuide();
    connected = true;
  };
  start.onclick = openGuide;

  async function send(payload, signal) {
    const response = await fetch("/api/setup", {
      method: "POST", mode: "same-origin", redirect: "error", credentials: "omit", cache: "no-store",
      headers: { Authorization: "Bearer " + session, "X-Haenix-Setup": JSON.stringify(payload) },
      signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    });
    if (!response.ok) throw new Error();
    return response.json();
  }

  async function openGuide() {
    workspace.hidden = true;
    panel.hidden = false;
    if (paused) {
      panel.querySelector("article:not([hidden]) h1").focus();
      return;
    }
    controller = new AbortController();
    const { signal } = controller;
    panel.innerHTML = `
      <form autocomplete="off" method="post">
        <small></small>
        <article>
          <h1 tabindex="-1">Project</h1>
          <p>Only the folder selected in the terminal is available. Restart with another folder to change projects.</p>
          <h2>Read-only preview</h2>
          <p id="setup-info">Reading metadata…</p>
          <p id="setup-reason"></p>
          <p>No Nix code runs here. Flake outputs, custom inputs and hardware imports cannot be inferred.</p>
          <label hidden>Existing machine<select id="setup-existing"></select></label>
        </article>
        <article hidden>
          <h1 tabindex="-1">Machine</h1>
          <label>Machine name<input id="setup-machine" maxlength="63" placeholder="atlas"
            pattern="[a-z]([a-z0-9\\-]*[a-z0-9])?" required></label>
          <p>Start with a lowercase letter. Use lowercase letters, digits and internal hyphens.</p>
          <label>Architecture<select id="setup-system"><option>x86_64-linux</option></select></label>
          <label>Hardware<select id="setup-hardware"><option>evaluation-tmpfs</option></select></label>
          <p>Synthetic root filesystem for evaluation only. Never install or activate this configuration.</p>
          <label>State version<select id="setup-version">
            <option>26.05</option><option>25.11</option><option>25.05</option><option>24.11</option><option>24.05</option>
          </select></label>
          <p>26.05 sets compatibility defaults for new machines. Keep an existing machine’s original version.
            Stop if it is missing from the list. The time zone defaults to UTC and can be overridden locally.</p>
        </article>
        <article hidden>
          <h1 tabindex="-1">Choose services</h1>
          <label>Media server<select id="setup-service">
            <option value="none">No services</option>
            <option value="http-local">Jellyfin · Local HTTP</option>
            <option value="https-local">Jellyfin + Caddy · Local HTTPS</option>
            <option value="http-lan">Jellyfin · LAN HTTP · Open TCP 8096</option>
            <option value="https-lan">Jellyfin + Caddy · LAN HTTPS · Open TCP 443</option>
          </select></label>
          <h2>Access and dependencies</h2>
          <p>Local adds no firewall rules and relies on your existing firewall. LAN opens the selected port on all interfaces.</p>
          <p>Jellyfin uses /var/lib/jellyfin and HTTP port 8096. Set up accounts separately.
            HTTPS adds Caddy in front of Jellyfin and requires DNS for media.home.arpa and trust in Caddy’s internal CA.</p>
        </article>
        <article hidden>
          <h1 tabindex="-1">Review files</h1>
          <p id="setup-summary"></p>
          <ul></ul>
          <p>Haenix manages generated.nix and records ownership. You own the flake, lock, input and local overrides.</p>
          <p id="setup-import"></p>
          <details><summary>Plan digest</summary><code></code></details>
          <label><input type="checkbox" id="setup-trust"> I trust this directory and approve creating the listed files.</label>
        </article>
        <p role="alert"></p>
        <footer>
          <button type="button" id="setup-cancel">Cancel</button>
          <button type="button" id="setup-pause" hidden>Pause</button>
          <button type="button" id="setup-back" hidden>Back</button>
          <button type="submit" class="primary" hidden></button>
        </footer>
      </form>`;
    const form = panel.querySelector("form"), pages = [...form.querySelectorAll("article")];
    const next = form.querySelector(".primary"), alert = form.querySelector("[role=alert]");
    const back = byId("setup-back"), pause = byId("setup-pause"), cancel = byId("setup-cancel");
    const trust = byId("setup-trust"), machine = byId("setup-machine"), service = byId("setup-service");
    const existing = byId("setup-existing"), version = byId("setup-version");
    let view, proposal, step = 0;
    form.querySelector("small").textContent = snapshot.project + "  /  Project → Machine → Services → Review";
    function leave(keep) {
      if (keep) {
        trust.checked = false;
        if (step === 3) next.disabled = true;
        paused = panel.hidden = true;
        start.textContent = "Resume setup";
      } else clear();
      workspace.hidden = false;
      start.focus();
    }
    cancel.onclick = () => leave(false);
    pause.onclick = () => leave(true);
    back.onclick = () => show(step - 1);
    trust.onchange = () => { next.disabled = !trust.checked; };

    function show(index) {
      step = index;
      pages.forEach((page, i) => { page.hidden = i !== index; });
      machine.disabled = index !== 1;
      trust.checked = false;
      alert.textContent = "";
      back.hidden = pause.hidden = index === 0;
      next.hidden = index === 0 ? !view?.action : index === 3 && !view.writable;
      next.disabled = index === 3;
      next.textContent = [view?.action, "Choose services", "Review files", "Save project"][index];
      pages[index].querySelector("h1").focus();
    }

    form.noValidate = true;
    form.onsubmit = async event => {
      event.preventDefault();
      if (next.hidden || next.disabled) return;
      if (step === 0 && existing.length) {
        const index = snapshot.machines.indexOf(existing.value);
        if (index < 0) {
          alert.textContent = "Machine missing from this snapshot. Restart Haenix.";
          return;
        }
        leave(false);
        select(index);
        showOverview();
        overview.focus();
        return;
      }
      if (step === 1 && !machine.reportValidity()) return;
      if (step < 2) return show(step + 1);
      const saving = step === 3;
      if (!saving) proposal = {
        kind: view.kind, machine: machine.value, system: byId("setup-system").value,
        hardware: byId("setup-hardware").value, stateVersion: version.value,
        service: service.value, trusted: false, approval: "",
      };
      const fields = form.querySelectorAll("button, #setup-service, #setup-trust");
      fields.forEach(control => { control.disabled = true; });
      alert.textContent = "";
      try {
        const result = await send({ ...proposal, trusted: trust.checked }, signal);
        if (signal.aborted) return;
        if (result.error) { alert.textContent = result.error; return; }
        if (saving) {
          if (!result.saved) throw new Error();
          const instructions = byId("setup-import").textContent;
          const receipt = document.createElement("details");
          const title = document.createElement("summary");
          title.textContent = "Review saved files";
          receipt.append(title, byId("setup-summary").textContent, form.querySelector("ul"), form.querySelector("details"));
          leave(false);
          await read();
          if (!snapshot) return;
          const index = snapshot.machines.indexOf(result.machine);
          if (index < 0) { status.textContent = "Saved. Restart Haenix to reopen the machine."; return; }
          select(index);
          showOverview();
          overview.focus();
          status.textContent = "Saved " + result.machine + ". " + instructions;
          status.append(receipt);
          return;
        }
        proposal.approval = result.approval;
        form.querySelector("ul").replaceChildren(...result.files.map(path => {
          const item = document.createElement("li");
          item.textContent = path;
          return item;
        }));
        form.querySelector("code").textContent = result.approval;
        byId("setup-summary").textContent = [result.machine, proposal.system, proposal.hardware, version.value,
          service.selectedOptions[0].textContent].join(" · ");
        byId("setup-import").textContent = result.manual ?
          "Keep your flake, lock and hardware imports. Review pins and conflicts, then manually add ./machines/" +
          result.machine + "/generated.nix and ./machines/" + result.machine + "/local.nix to the intended nixosSystem modules." : "";
        trust.parentElement.hidden = !result.writable;
        show(3);
        if (!result.writable) alert.textContent = "Preview only. Restart with --allow-plan --allow-write to save.";
      } catch {
        if (!signal.aborted) alert.textContent = saving ? "Save outcome unknown. Reopen before retrying." : "Review failed. Check the session.";
      } finally {
        fields.forEach(control => { control.disabled = false; });
        if (step === 3) next.disabled = !trust.checked;
      }
    };
    show(0);
    try {
      view = await send({ inspect: true }, signal);
      if (signal.aborted) return;
      if (view.error) { alert.textContent = view.error; return; }
      const descriptions = {
        empty: "Empty folder. Create a pinned Nixpkgs flake and one evaluation machine.",
        standalone: "Existing flake without Haenix ownership. Adoption adds metadata and a machine. Existing files stay yours.",
        haenix: "Haenix ownership found. Open an existing managed machine without changing its settings.",
        input: "Input only. Machine modules are proposals without recorded ownership.",
        unsupported: "Conflicting or unsupported directory. Setup cannot write here.",
      };
      byId("setup-info").textContent = descriptions[view.kind];
      byId("setup-reason").textContent = view.reason;
      for (const name of view.machines) existing.add(new Option(name, name));
      existing.parentElement.hidden = !existing.length;
      if (existing.length) existing.value = machines.value;
      view.action = existing.length ? "Open machine" : { empty: "New project", standalone: "Adopt existing flake" }[view.kind];
      show(0);
    } catch {
      if (!signal.aborted) alert.textContent = "Unable to inspect this project. Check the session and folder.";
    }
  }
})();
