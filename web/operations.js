// Read-only, scoped to the current authenticated selection. No browser storage.
;(() => {
  let current;
  const panel = () => document.getElementById("operations");
  const line = (tag, text) => {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  };
  function publish(machine, status, generation = null, step = 0) {
    window.dispatchEvent(new CustomEvent("haenix-observation", {
      detail: { machine, generation, step, status },
    }));
  }
  function clear() {
    current?.abort();
    current = null;
    panel()?.replaceChildren();
  }
  window.addEventListener("haenix-disconnect", clear);
  window.addEventListener("pagehide", clear);

  function render(machine, feed) {
    if (feed?.version !== 1 || feed.machine !== machine || !Array.isArray(feed.operations) ||
        feed.operations.length > 32 || !["stale", "unreachable", "confirmed"].includes(feed.state) ||
        !Number.isInteger(feed.step) || feed.step < 0 || feed.step > 4 || typeof feed.status !== "string")
      throw new Error();
    const active = feed.state === "confirmed" ? feed.active : null;
    if (feed.state === "confirmed" && (!Number.isSafeInteger(active) || active <= 0 ||
        !Array.isArray(feed.available) || !feed.available.includes(active))) throw new Error();
    const summary = active
      ? `Running generation ${active} · Health ${feed.health} · Available ${feed.available.join(", ")}`
      : feed.state === "unreachable" ? "Target unreachable. Running generation unknown."
      : "No current observation. Running generation unknown.";
    const list = document.createElement("ol");
    for (const row of feed.operations.slice().reverse()) {
      const item = line("li", `#${row.id} · ${row.stage} · ${row.outcome} · ${row.percent}%`);
      item.append(line("p", `Previous ${row.previous} · Proposed ${row.proposed} · Recorded health ${row.health}`),
        line("p", `${row.sources} changed sources · ${row.added} added · ${row.removed} removed`));
      if (row.next.length) item.append(line("p", "Operator actions: " + row.next.join(", ")));
      list.append(item);
    }
    panel()?.replaceChildren(line("h2", "Operation history"), line("p", summary),
      list.childElementCount ? list : line("p", feed.status));
    publish(machine, feed.status, active, feed.step);
  }

  window.haenixOperations = (machine, session) => {
    clear();
    if (!machine || !session) return;
    const controller = new AbortController();
    current = controller;
    const { signal } = controller;
    let timer;
    signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
    publish(machine, "Reading operation history");
    async function poll() {
      try {
        const reply = await fetch("/api/operations", {
          method: "POST", mode: "same-origin", cache: "no-store", credentials: "omit", redirect: "error",
          headers: { Authorization: "Bearer " + session, "X-Haenix-Machine": machine },
          signal: AbortSignal.any([signal, AbortSignal.timeout(2500)]),
        });
        if (!reply.ok) throw new Error();
        const feed = await reply.json();
        if (signal.aborted) return;
        render(machine, feed);
      } catch {
        if (signal.aborted) return;
        const message = "Operation history unavailable. Retrying…";
        panel()?.replaceChildren(line("p", message));
        publish(machine, message);
      }
      if (!signal.aborted) timer = setTimeout(poll, 2000);
    }
    poll();
  };
})();
