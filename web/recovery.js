// DOM and authenticated transport only. The server owns selection and eligibility.
;(() => {
  const root = document.getElementById("recovery-panel");
  if (!root) return;
  let current, refresh;
  function clear() {
    current?.abort();
    current = refresh = null;
    root.replaceChildren();
    root.hidden = true;
  }
  window.addEventListener("haenix-disconnect", clear);
  window.addEventListener("pagehide", clear);
  window.addEventListener("haenix-recovery", ({ detail }) => refresh?.(detail.machine));

  const messages = {
    empty: "No generation history for this machine.",
    blocked: "No verified recovery point for the latest operation.",
    eligible: "Health checks failed. The previous generation is available for review.",
    preview: "Review the generation change before requesting independent operator approval.",
    requested: "Waiting for independent operator approval. No rollback has been dispatched.",
    cancelled: "Recovery request cancelled. The failed health check remains open.",
    stale: "Selection changed or expired. Refresh and review the latest observation.",
    uncertain: "Rollback dispatched. Check the guest console and reconcile the running system and service before retrying.",
    failed: "Rollback failed. Check the system profile, running system and service logs before a new review.",
    historical: "Rollback was verified earlier. Current restoration cannot be confirmed.",
    restored: "System restored. The running generation matches and service health passed.",
  };
  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }
  function counts(delta) {
    return `${delta.sources} changed sources · ${delta.added} closure entries added · ${delta.removed} removed`;
  }
  window.haenixRecovery = (machine, session) => {
    clear();
    if (!machine || !session) return;
    const controller = new AbortController();
    current = controller;
    const { signal } = controller;
    const title = element("h2", "Generation recovery · " + machine);
    title.tabIndex = -1;
    const notice = element("p", "Reading generation history…");
    notice.setAttribute("role", "status");
    const body = document.createElement("div");
    const actions = document.createElement("div");
    root.replaceChildren(title, notice, body, actions);
    root.hidden = false;
    let timer, busy = false, last, selection;
    signal.addEventListener("abort", () => clearTimeout(timer), { once: true });

    function button(label, action) {
      const el = element("button", label);
      el.type = "button";
      el.onclick = () => run(action);
      actions.append(el);
    }
    function render(data) {
      if (data.machine !== machine || !Object.hasOwn(messages, data.code)) throw new Error();
      const key = JSON.stringify(data);
      if (last === key) return;
      const focus = actions.contains(document.activeElement);
      last = key;
      selection = data;
      const { code, generation, proposed, active, health, state } = data;
      notice.textContent = messages[code];
      body.replaceChildren();
      actions.replaceChildren();
      if (data.operation) {
        body.append(element("p", state === "confirmed" ? `Running generation ${active} · Health ${health}`
          : state === "unreachable" ? "Target unreachable. Check connectivity and refresh."
          : "Running generation unknown. Wait for a fresh target check."));
        body.append(element("p", `Previous ${generation} · Proposed ${proposed} · Operation ${data.operation}`));
        if (state === "confirmed" && !data.available)
          body.append(element("p", "Previous generation unavailable. It may have been garbage-collected."));
        if (data.reviewed)
          body.append(element("p", "Previous → reviewed project · " + counts(data.reviewed)));
      }
      if (code === "restored" || code === "preview" || code === "requested") {
        body.append(element("strong", code === "restored" ? "Remaining changes" :
          `Restore ${machine} from generation ${active} to ${generation}`));
        body.append(element("p", data.saved ? "Generation " + generation + " → saved project · " + counts(data.saved)
          : "Current saved project comparison unavailable. Revalidate the saved project."));
        body.append(element("p", "System rollback leaves project files, Git history and persistent data in place. Services may write data on startup. Application data restoration requires separate approval."));
      }
      if (code === "eligible" || code === "cancelled") button("Preview rollback", "preview");
      if (code === "preview") button("Request rollback approval", "request");
      if (code === "preview" || code === "requested") button("Cancel recovery", "cancel");
      button("Refresh recovery", "read");
      if (focus) actions.firstElementChild.focus();
    }
    async function run(action) {
      if (busy || signal.aborted) return;
      busy = true;
      clearTimeout(timer);
      const { operation = "", generation = "", ticket = "" } = action === "read" ? {} : selection;
      if (action !== "read") for (const child of actions.children) child.disabled = true;
      try {
        const reply = await fetch("/api/recovery", {
          method: "POST", mode: "same-origin", cache: "no-store", credentials: "omit", redirect: "error",
          headers: { Authorization: "Bearer " + session, "X-Haenix-Recovery":
            JSON.stringify({ machine, action, operation, generation, ticket }) },
          signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]),
        });
        if (!reply.ok) throw new Error();
        const data = await reply.json();
        if (signal.aborted) return;
        const previous = selection?.code;
        render(data);
        if (previous !== data.code && ["restored", "failed", "uncertain"].includes(data.code))
          window.haenixOperations?.(machine, session);
      } catch {
        if (signal.aborted) return;
        last = selection = null;
        notice.textContent = "Recovery status unknown. Refresh before taking further action. No request will be repeated.";
        body.replaceChildren();
        actions.replaceChildren();
        button("Refresh recovery", "read");
      } finally {
        busy = false;
        if (!signal.aborted && selection && selection.code !== "stale")
          timer = setTimeout(() => run("read"), 2000);
      }
    }
    refresh = name => {
      if (name !== machine) return;
      title.focus();
      run("read");
    };
    run("read");
  };
})();
