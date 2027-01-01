// Only the machine service returns aligned, managed machine summaries.
// No assignment in a configuration library can supply a target here.
function managedProject(data) {
  return (data.library === undefined || data.library === false) && label(data.project) &&
    Array.isArray(data.machines) && data.machines.length > 0 && data.machines.length <= 256 &&
    Array.isArray(data.details) && data.details.length === data.machines.length &&
    data.machines.every((name, i) => label(name) && data.details[i]?.name === name &&
      data.details[i].managed === true);
}

// The worker owns all permissions, observations, deadlines and transitions.
// Keep each button bound to the response that was shown to the operator.
function connectOperations(project, signal) {
  const root = byId("operations");
  const select = byId("op-machine");
  const refresh = byId("op-refresh");
  const notice = byId("op-notice");
  const panels = byId("op-panels");
  const projectTitle = byId("op-project");
  let machine;

  function node(tag, text, className) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  function panel(name, title, code) {
    const box = node("article");
    box.id = "op-" + name;
    box.tabIndex = -1;
    box.setAttribute("aria-label", title);
    if (code) box.dataset.code = code;
    box.append(node("h2", title));
    return box;
  }

  function facts(...fields) {
    const list = node("dl");
    for (const [title, value, id] of fields) {
      const pair = node("div");
      const detail = node("dd", value);
      if (id) detail.id = "op-" + id;
      pair.append(node("dt", title), detail);
      list.append(pair);
    }
    return list;
  }

  function button(id, title, click) {
    const control = node("button", title);
    control.id = "op-" + id;
    control.type = "button";
    control.onclick = () => {
      if (!control.disabled && panels.contains(control)) click();
    };
    return control;
  }

  function decision(name, text, submit) {
    const group = node("div", null, "op-decision");
    const check = node("input");
    check.type = "checkbox";
    check.id = "op-" + name + "-accept";
    const label = node("label");
    label.append(check, text);
    submit.className = "primary";
    submit.disabled = true;
    check.onchange = () => { submit.disabled = !check.checked; };
    group.append(label, submit);
    return group;
  }

  const present = value => typeof value === "string" && value.length > 0;
  const fingerprint = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

  async function post(route, payload) {
    const headers = {Authorization: "Bearer " + session};
    if (route === "operations") headers["X-Haenix-Machine"] = machine;
    else headers["X-Haenix-" + route] = JSON.stringify({machine, ...payload});
    const response = await fetch("/api/" + route, {
      method: "POST", mode: "same-origin", credentials: "omit", redirect: "error",
      cache: "no-store", headers, signal: AbortSignal.any([signal,
        AbortSignal.timeout(payload?.action === "advance" ? 660000 : 30000)]),
    });
    if (!response.ok) throw new Error();
    const result = await response.json();
    signal.throwIfAborted();
    // Short errors carry only a code. Never render another target's review.
    if (result.machine !== machine &&
        !(Object.keys(result).length === 1 && ["denied", "invalid", "unavailable", "stale"].includes(result.code))) {
      throw new Error();
    }
    return result;
  }

  async function run(message, task, route) {
    if (signal.aborted || root.ariaBusy === "true") return;
    root.ariaBusy = "true";
    select.disabled = refresh.disabled = panels.inert = true;
    notice.textContent = message;
    notice.className = "";
    try {
      await task();
    } catch {
      if (signal.aborted) return;
      panels.replaceChildren();
      notice.className = "op-warning";
      notice.textContent = route
        ? "Outcome unknown. Do not repeat the request. Refresh and check with the operator before continuing."
        : "Could not read the machine service. Refresh or reopen the connection.";
    } finally {
      if (!signal.aborted) {
        select.disabled = refresh.disabled = panels.inert = false;
        root.ariaBusy = "false";
        const updated = route && byId("op-" + route);
        (updated || select).focus();
      }
    }
  }

  function send(route, request, render, message) {
    if (select.value !== machine) return;
    run(message, async () => {
      const result = await post(route, request);
      const box = render(result);
      byId("op-" + route).replaceWith(box);
      // An intervening action must never leave a confirmation preselected.
      for (const decision of panels.querySelectorAll(".op-decision")) {
        decision.querySelector("input").checked = false;
        decision.querySelector("button").disabled = true;
      }
      notice.textContent = box.querySelector("p").textContent;
    }, route);
  }

  function changes(delta) {
    return delta ? `${delta.sources} source paths · +${delta.added} / −${delta.removed} closure paths`
      : "Unknown · no fresh comparison";
  }

  function observation(feed, readAt) {
    const box = panel("feed", "Last observation");
    box.dataset.state = feed.state;
    const confirmed = feed.state === "confirmed";
    const state = confirmed ? "Confirmed" : feed.state === "unreachable" ? "Unreachable" : "Stale";
    const summary = facts(
      ["Target", state, "state"],
      ["Active generation", confirmed ? feed.active : "Unknown", "active"],
      ["Service health", confirmed ? feed.health : "Unknown", "health"],
      ["Latest operation", feed.status],
    );
    summary.className = "op-summary";
    box.append(summary);
    if (confirmed) box.append(node("p", "Available generations · " + feed.available.join(", ")));
    else box.append(node("p", "Active generation, health and available generations need a fresh, verified observation."));
    box.append(node("small", "Read at " + readAt + " · Evidence expires within five seconds of sampling. Refresh to check again."));
    return box;
  }

  function history(feed) {
    const box = panel("history", "Operation history");
    if (!feed.operations.length) box.append(node("p", "No operations recorded for this machine."));
    for (const row of feed.operations.slice().reverse()) {
      const item = node("details");
      const progress = row.outcome === "Working" ? " · " + row.percent + "%" : "";
      item.append(node("summary", `${row.previous} → ${row.proposed} · ${row.stage} · ${row.outcome}${progress}`),
        facts(["Operation", row.id], ["Recorded health", row.health], ["Reviewed changes", changes(row)],
          ["Operator actions", row.next.join(", ") || "None"]));
      box.append(item);
    }
    return box;
  }

  function computePanel(v) {
    const box = panel("compute", "Saved configuration", v.code);
    const messages = {
      ready: "Saved snapshot ready for review.",
      denied: "The service refused this check. Refresh to review available permissions.",
      unavailable: "Check the saved flake, lock, machine files and Nix availability.",
      stale: v.snapshot ? "The saved snapshot changed. Review the new fingerprint below."
        : "The snapshot or operation changed. Refresh before starting another check.",
      queued: v.action === "build" ? "Build queued. Evaluate this snapshot first." : "Evaluation queued.",
      building: "Evaluation passed. Ready to build the same snapshot.",
      cancelled: "Check cancelled.",
      failed: "Check failed. Review the diagnostics before retrying.",
      timeout: "The check timed out. Review the worker limits before retrying.",
      evaluated: "Evaluation passed. No system was built.",
      built: "Build complete. Activation needs a separate worker review.",
    };
    box.append(node("p", messages[v.code] || "Unknown check status. Refresh the service."));
    if (!v.snapshot) return box;
    box.append(facts(["Machine", v.machine], ["Snapshot", v.snapshot],
      ["Nix", v.trusted ? "Trusted project · offline" : "Evaluation and builds disabled"]));
    for (const d of v.diagnostics) {
      const where = [d.optionPath, d.file, d.span?.line].filter(Boolean).join(" · ");
      box.append(node("p", [where, d.message, d.action].filter(Boolean).join(" "), "op-warning"));
    }
    for (const d of v.definitions) box.append(node("p", `${d.path} · line ${d.line} · ${d.zone}`));
    if (v.code === "built") {
      box.append(facts(["System fingerprint", v.system], ["Closure", v.paths + " paths"],
        ["Previous build", v.previous || "None recorded"]));
      if (v.previous) box.append(node("p", `Since that build · +${v.added} / −${v.removed} closure paths`));
    }
    if (v.trusted !== true || !Object.hasOwn(messages, v.code) ||
        !fingerprint(v.snapshot) || !Number.isSafeInteger(v.serial)) return box;

    const actions = node("div", null, "op-actions");
    function step(action, title, progress) {
      const request = {action, snapshot: v.snapshot, serial: v.serial};
      if (action === "advance") request.phase = v.code;
      actions.append(button(action, title, () => send("compute", request, computePanel, progress)));
    }
    if (v.code === "queued" || v.code === "building") {
      const build = v.code === "building";
      if ((v.action === "build" && v.build === true) || (!build && v.action === "evaluate" && v.evaluate === true)) {
        step("advance", build ? "Run build" : "Run evaluation", build ? "Building the system…" : "Evaluating the snapshot…");
      }
      step("cancel", "Cancel check", "Cancelling this check…");
    } else {
      if (v.evaluate === true) step("evaluate", "Evaluate", "Queuing evaluation…");
      if (v.build === true) step("build", "Build", "Queuing build…");
      else box.append(node("p", "Build permission unavailable for this target."));
    }
    if (actions.childElementCount) box.append(node("p", "Only run trusted Nix. Offline evaluation is not a sandbox."), actions);
    return box;
  }

  function switchPanel(v) {
    const box = panel("switch", "Switch review", v.code);
    const messages = {
      denied: "No authorized switch review. A trusted worker must prepare this target and its build.",
      invalid: "The service rejected the request. Refresh before continuing.",
      cancelled: "The worker cancelled this switch.",
      waiting: "Waiting for a healthy starting generation. Refresh when the worker has new evidence.",
      transfer: "Transferring the reviewed system.",
      transferFailed: "Transfer failed. Check the target with the operator before starting a new review.",
      review: "Review the exact system and target. Switching may restart services and interrupt access.",
      expired: "The switch permit expired. Ask the operator for a fresh review.",
      stale: "The switch review is stale. Refresh and check the latest operation. Do not resend the confirmation.",
      queued: "Switch confirmation queued. Refresh to check the outcome before taking any further action.",
      uncertain: "Switch outcome uncertain. Do not retry. Ask the operator to reconcile the running system and profile.",
      mismatch: "The observed generation differs from the expected system. Stop and inspect the target.",
      checks: "Switch observed. Waiting for the service check.",
      verified: "The worker verified the candidate and passing health at the last check.",
      unconfirmed: "Health passed earlier. Current status is unconfirmed.",
      recovery: "The candidate failed its health check. Review recovery separately.",
      rollbackPending: "Rollback outcome uncertain. Do not retry. Check recovery with the operator.",
      rollbackFailed: "Rollback failed. Stop and inspect the target with the operator.",
      rollbackHistorical: "Restoration recorded. Current status is unconfirmed.",
      restored: "The worker verified the prior generation and passing health at the last check.",
    };
    box.append(node("p", messages[v.code] || "Unknown switch status. Refresh before continuing.",
      v.recovery || v.code === "stale" ? "op-warning" : ""));
    if (v.code === "review" && (!fingerprint(v.digest) ||
        ![v.rootUuid, v.route, v.service, v.before, v.after, v.observation].every(present) ||
        ![v.previous, v.proposed, v.closure, v.added, v.removed, v.seconds].every(Number.isSafeInteger))) {
      box.append(node("p", "Incomplete switch evidence. Refresh before continuing.", "op-warning"));
      return box;
    }
    if (!v.digest) return box;
    box.append(facts(["Target", `${v.machine} · ${v.route}`], ["Root UUID", v.rootUuid],
      ["Service", v.service], ["Observation", v.observation],
      ["Prior generation " + v.previous, v.before], ["Candidate " + v.proposed, v.after],
      ["Candidate closure", `${v.closure} paths · +${v.added} / −${v.removed}`],
      ["Review digest", v.digest, "switch-digest"]));
    if (v.code === "review" && v.confirm === true) {
      box.append(node("p", `Switch permit · ${v.seconds} seconds remaining at last read. The worker rechecks it before dispatch.`));
      const approve = button("switch-approve", "Confirm switch", () =>
        send("switch", {action: "approve", digest: v.digest}, switchPanel, "Sending switch confirmation…"));
      box.append(decision("switch",
        `I reviewed this digest and want to switch ${v.machine} from generation ${v.previous} to ${v.proposed}.`, approve));
    }
    if (v.recovery) box.append(button("show-recovery", "View recovery", () => byId("op-recovery").focus()));
    return box;
  }

  function recoveryPanel(v) {
    const box = panel("recovery", "Generation recovery", v.code);
    const messages = {
      empty: "No recorded recovery point. A failed health check and a verified prior generation are required.",
      blocked: "Rollback blocked. The worker needs a failing candidate and its available, verified baseline.",
      eligible: "Health check failed. Preview the prior generation before requesting rollback.",
      preview: "Review this rollback. The ticket expires two minutes after preview.",
      requested: "Rollback requested. An independent operator must authorize dispatch. Refresh to check progress.",
      cancelled: "Recovery cancelled. A new preview is required before requesting rollback.",
      stale: "Recovery selection is stale. Refresh and review the latest operation. Do not repeat the request.",
      uncertain: "Rollback outcome uncertain. Do not retry. Ask the operator to verify the running generation and profile.",
      failed: "Rollback failed. Stop the rollout and inspect the profile, running system and service with the operator.",
      historical: "Restoration recorded earlier. The worker has no current confirmation of healthy restoration.",
      restored: "Prior generation and passing service health verified at the last check.",
    };
    const warning = ["uncertain", "failed", "stale"].includes(v.code);
    box.append(node("p", messages[v.code] || "Recovery unavailable. Refresh before continuing.", warning ? "op-warning" : ""));
    if (!v.operation) return box;
    box.append(facts(["Machine", v.machine], ["Operation", v.operation],
      ["Observation", v.state === "confirmed" ? `Generation ${v.active} · ${v.health}` : v.state],
      ["Candidate", v.proposed], ["Rollback destination", v.generation],
      ["Prior system", v.state !== "confirmed" ? "Unconfirmed" : v.available ? "Available" : "Unavailable"],
      ["Prior vs candidate", changes(v.reviewed)], ["Prior vs saved project", changes(v.saved)]));
    box.append(node("p", "System rollback leaves project files, Git history and persistent data in place. Services can still write data. Data restoration requires separate approval."));
    if (![v.operation, v.generation, v.proposed].every(present) || typeof v.ticket !== "string") return box;
    const ask = action => send("recovery", {
      action, operation: v.operation, generation: v.generation, ticket: v.ticket,
    }, recoveryPanel, "Sending recovery request…");
    if (v.code === "preview" && v.ticket && v.reviewed && present(v.active) && v.available === true) {
      const request = button("recovery-request", "Request rollback approval", () => ask("request"));
      box.append(decision("recovery", `I want to request rollback of ${v.machine} to generation ${v.generation}.`, request));
    }
    const actions = node("div", null, "op-actions");
    if (v.code === "eligible" || v.code === "cancelled") {
      actions.append(button("recovery-preview", "Preview rollback", () => ask("preview")));
    } else if (["preview", "requested"].includes(v.code) && v.ticket) {
      actions.append(button("recovery-cancel", "Cancel recovery", () => ask("cancel")));
    }
    if (actions.childElementCount) box.append(actions);
    return box;
  }

  function load() {
    run("Reading machine status…", async () => {
      machine = select.value;
      panels.replaceChildren();
      const checks = await post("compute", {action: "status"});
      const feed = await post("operations");
      const readAt = new Date().toLocaleTimeString();
      if (feed.version !== 1) throw new Error();
      const review = await post("switch", {action: "status", digest: ""});
      const recovery = await post("recovery", {action: "read", operation: "", generation: "", ticket: ""});
      panels.append(observation(feed, readAt), switchPanel(review), recoveryPanel(recovery),
        computePanel(checks), history(feed));
      notice.textContent = "";
    });
  }

  signal.addEventListener("abort", () => {
    root.hidden = true;
    root.removeAttribute("aria-busy");
    refresh.onclick = select.onchange = null;
    select.replaceChildren();
    panels.replaceChildren();
    projectTitle.textContent = notice.textContent = "";
  }, {once: true});
  projectTitle.textContent = project.project;
  for (const name of project.machines) select.add(new Option(name, name));
  refresh.onclick = select.onchange = load;
  root.hidden = false;
  load();
}
