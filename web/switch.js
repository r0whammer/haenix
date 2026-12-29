// DOM and authenticated transport only. The native worker owns all decisions.
;(() => {
  const panel = document.getElementById("switch-panel");
  const messages = {
    denied: "Switch unavailable. Requires a verified, non-synthetic target, reviewed build and independent activation permission.",
    transfer: "Transferring the reviewed closure…",
    transferFailed: "Transfer failed. No switch was dispatched.",
    review: "Check the target and generation before approving.",
    queued: "Approval received. Waiting for the worker to recheck the target and build.",
    uncertain: "Activation dispatched. Waiting for a settled target observation. Do not retry.",
    checks: "Verifying the running generation and service…",
    verified: "Verified the running generation and service.",
    unconfirmed: "Current health unconfirmed. Check the operation history.",
    recovery: "The service check failed. Check recovery status before taking further action.",
    mismatch: "The observed generation differs from the reviewed switch. Check history before starting a new review.",
    rollbackPending: "Rollback dispatched. Wait for the generation and service checks before acting.",
    rollbackFailed: "Rollback failed. Check recovery status and the target logs before acting.",
    rollbackHistorical: "Rollback was previously verified. Current generation and service health are unconfirmed.",
    restored: "Previous generation restored and service health verified. The saved project is unchanged.",
    expired: "Approval expired. Request a fresh review.",
    cancelled: "Switch cancelled. Review the target and build again.",
    waiting: "Waiting for a current observation of the reviewed starting generation.",
    stale: "Confirmation rejected. Refresh the review.",
  };
  const element = (tag, text) => {
    const item = document.createElement(tag);
    item.textContent = text;
    return item;
  };
  let current;
  function clear() {
    current?.abort();
    current = null;
    panel.replaceChildren();
    panel.hidden = true;
  }
  window.addEventListener("haenix-disconnect", clear);
  window.addEventListener("pagehide", clear);
  window.haenixSwitch = (machine, session) => {
    clear();
    if (!machine || !session) return;
    const controller = new AbortController();
    current = controller;
    const { signal } = controller;
    const status = element("p", "Reading switch permissions…");
    status.setAttribute("role", "status");
    const details = element("div", "");
    const actions = element("div", "");
    panel.hidden = false;
    panel.append(element("h2", "Switch and verify · " + machine), status, details, actions);
    let timer, pending, submitting = false, previous = "";
    signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
    function button(label, click) {
      const b = element("button", label);
      b.type = "button";
      b.onclick = click;
      actions.append(b);
    }
    function display(data) {
      if (!Object.hasOwn(messages, data.code) || (data.machine && data.machine !== machine)) throw new Error();
      const key = JSON.stringify({ ...data, seconds: undefined });
      if (key !== previous) {
        previous = key;
        status.textContent = messages[data.code];
        details.replaceChildren();
        actions.replaceChildren();
        if (data.machine) {
          const facts = element("dl", "");
          for (const [name, value] of [
            ["Target", data.route + " · " + machine + " · root UUID " + data.rootUuid],
            ["Current at review", "#" + data.previous + " · " + data.before],
            ["Proposed", "#" + data.proposed + " · " + data.after],
            ["Closure", data.closure + " paths · " + data.added + " added · " + data.removed + " removed"],
            ["Service check", data.service + " · restart may interrupt connections"],
            ["Recovery", "Generation " + data.previous + " · system only"],
            ["Review digest", data.digest],
            ["Observation", data.observation],
          ]) facts.append(element("dt", name), element("dd", value));
          details.append(facts);
        }
        if (data.confirm && data.machine === machine) {
          details.append(element("small", ""));
          button("Approve switch of " + machine + " to #" + data.proposed, () => run(data.digest));
        }
        if (data.recovery) {
          const link = element("a", "Review recovery");
          link.href = "#recovery-panel";
          link.onclick = () => window.dispatchEvent(new CustomEvent("haenix-recovery", { detail: { machine } }));
          actions.append(link);
        }
        if (data.code === "denied" || data.code === "stale") button("Refresh review", () => run());
      }
      if (data.confirm) details.querySelector("small").textContent = "Approval expires in " + data.seconds + " s";
    }
    async function run(digest = "") {
      if (submitting || signal.aborted) return;
      pending?.abort();
      const request = new AbortController();
      pending = request;
      submitting = Boolean(digest);
      clearTimeout(timer);
      if (digest) {
        previous = "";
        actions.replaceChildren();
        status.textContent = "Submitting confirmation…";
      }
      try {
        const reply = await fetch("/api/switch", {
          method: "POST", mode: "same-origin", credentials: "omit", cache: "no-store", redirect: "error",
          headers: { Authorization: "Bearer " + session,
            "X-Haenix-Switch": JSON.stringify({ machine, action: digest ? "approve" : "status", digest }) },
          signal: AbortSignal.any([signal, request.signal, AbortSignal.timeout(4000)]),
        });
        if (!reply.ok) throw new Error();
        const data = await reply.json();
        if (signal.aborted || request.signal.aborted) return;
        display(data);
        if (data.machine) timer = setTimeout(() => run(), 2000);
      } catch {
        if (signal.aborted || request.signal.aborted) return;
        previous = "";
        status.textContent = "Switch status unknown. Refresh to reconcile before acting.";
        details.replaceChildren();
        actions.replaceChildren();
        button("Refresh status", () => run());
      } finally {
        if (pending === request) submitting = false;
      }
    }
    window.addEventListener("haenix-compute", ({ detail }) => {
      if (detail.machine === machine && detail.code === "built") run();
    }, { signal });
    run();
  };
})();
