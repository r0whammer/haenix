// The native session owns the reviewed snapshot, operation and authorization.
;(() => {
  const panel = () => document.getElementById("compute");
  let current;
  function clear() {
    current?.abort();
    current = null;
    panel()?.replaceChildren();
  }
  window.addEventListener("haenix-disconnect", clear);
  window.addEventListener("pagehide", clear);

  function node(tag, text) {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  }

  window.haenixCompute = (machine, session) => {
    clear();
    const box = panel();
    if (!machine || !session || !box) return;
    const controller = new AbortController();
    current = controller;
    const { signal } = controller;
    const publish = (code, snapshot = "") => window.dispatchEvent(
      new CustomEvent("haenix-compute", { detail: { machine, code, snapshot } }));
    const title = node("h2", "Validate · " + machine);
    const notice = node("p", "Reading saved snapshot…");
    notice.setAttribute("role", "status");
    notice.tabIndex = -1;
    const body = document.createElement("div");
    const buttons = document.createElement("footer");
    box.replaceChildren(title, notice, body, buttons);
    let view;
    let generation = null;
    const recovery = node("p", "Recovery · No verified generation available.");
    window.addEventListener("haenix-observation", ({ detail }) => {
      if (detail.machine !== machine) return;
      generation = detail.generation;
      recovery.textContent = generation
        ? "Recovery · Observed running generation " + generation + " remains available. Building leaves it unchanged."
        : "Recovery · No verified generation available. Building leaves the running system unchanged.";
    }, { signal });
    function action(key, label, enabled = true) {
      const button = node("button", label);
      button.type = "button";
      button.disabled = !enabled;
      button.dataset.compute = key;
      button.addEventListener("click", () => send(key));
      buttons.append(button);
    }

    function display(v) {
      view = v;
      const messages = {
        ready: "Review the saved snapshot before starting a check.",
        queued: "Queued for evaluation. Continue or cancel.",
        building: "Evaluation passed. Continue to build or cancel.",
        cancelled: "Cancelled. No further commands will run.",
        evaluated: "Evaluation passed. No system was built.",
        failed: "Nix check failed.",
        timeout: "The command reached its time limit.",
        stale: "The saved inputs changed. Review the new snapshot.",
        denied: "Request denied. Refresh the operation.",
        unavailable: "Saved inputs or the Nix environment are unavailable.",
        built: "Build passed. No machine was activated.",
        disconnected: "Connection lost. Reconnect to check the operation before retrying.",
      };
      notice.dataset.code = v.code;
      notice.textContent = messages[v.code] || messages.unavailable;
      body.replaceChildren();
      buttons.replaceChildren();
      publish(v.code, v.snapshot);
      if (!v.snapshot) {
        if (v.code === "unavailable") {
          notice.textContent = "No saved snapshot is ready to validate.";
          body.append(node("p", "Review pending project files first. Validation needs a saved flake, lock file, generated module and local module with no pending regeneration."));
        }
        return action("status", v.code === "disconnected" ? "Reconnect" : "Refresh checks");
      }
      const pending = ["queued", "building"].includes(v.code);
      body.append(node("p", (v.trusted ? "Trusted Nix" : "Untrusted · checks disabled") +
        " · Offline · Locked inputs only · Saved files only"),
        node("code", "Snapshot " + v.snapshot));
      if (!v.trusted) body.append(node("p", "Only enable evaluation for trusted projects that are safe to copy to the Nix store. Reopen with --trust-evaluation to run checks."));
      else if (!v.build) body.append(node("p", "Building is unavailable for this target or session. Evaluation does not require a build."));
      if (v.action) body.append(node("p", "Operation #" + v.serial + " · " + v.action));
      for (const d of v.diagnostics) {
        body.append(node("p", (d.optionPath ? d.optionPath + " · " : "") + d.message + " " + d.action));
      }
      for (const d of v.definitions) {
        const details = document.createElement("details");
        details.append(node("summary", d.path + " · line " + d.line),
          node("code", 'time.timeZone = lib.mkDefault "' + d.zone + '";'));
        body.append(details);
      }
      if (v.diff) {
        body.append(node("h3", "Match the local default"),
          node("p", "Only the managed default and its ownership hash change. local.nix stays untouched. Validate again after saving."),
          node("pre", v.diff));
        action("accept", "Accept and save correction");
      } else if (v.definitions.length && v.writable) {
        action("propose", "Review managed correction");
      }
      if (v.code === "built") {
        body.append(node("code", "System fingerprint " + v.system),
          node("p", v.paths + " closure paths · " + (v.previous
            ? v.added + " added · " + v.removed + " removed since prior build"
            : "No previous build to compare.")),
          recovery);
        if (v.previous) body.append(node("code", "Prior build record " + v.previous));
      }
      if (pending) {
        action("advance", v.code === "queued" ? "Run evaluation" : "Run build");
        action("cancel", "Cancel");
      } else {
        const retry = ["cancelled", "failed", "timeout", "unavailable"].includes(v.code);
        action("evaluate", retry && v.action === "evaluate" ? "Retry evaluation" : "Evaluate", v.evaluate);
        action("build", retry && v.action === "build" ? "Retry build" : "Build", v.build);
      }
      action("status", "Refresh");
    }

    async function send(key) {
      const req = { machine, action: key };
      if (key !== "status") {
        req.snapshot = view.snapshot;
        req.serial = view.serial;
        if (key === "accept") req.approval = view.approval;
        if (key === "advance") req.phase = view.code;
      }
      buttons.replaceChildren();
      if (key === "advance") {
        notice.textContent = (view.code === "queued" ? "Evaluating" : "Building") +
          " · Operation #" + view.serial + " · Wait for this bounded command to finish.";
      } else notice.textContent = "Updating saved check…";
      if (key !== "status") publish("pending");
      try {
        const reply = await fetch("/api/compute", {
          method: "POST", mode: "same-origin", cache: "no-store", credentials: "omit", redirect: "error",
          headers: { Authorization: "Bearer " + session, "X-Haenix-Compute": JSON.stringify(req) },
          signal,
        });
        if (!reply.ok) throw new Error();
        const result = await reply.json();
        if (signal.aborted) return;
        if (result.code === "saved") {
          window.dispatchEvent(new CustomEvent("haenix-saved", { detail: { machine, digest: req.approval } }));
          if (!signal.aborted) return send("status");
          return;
        }
        if (result.snapshot && result.machine !== machine) throw new Error();
        display(result);
      } catch {
        if (signal.aborted) return;
        display({ code: "disconnected" });
      }
      if (key !== "status") notice.focus();
    }
    send("status");
  };
})();
