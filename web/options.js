// Host bindings for the native catalog, expression reader and reviewed workspace writes.
;(() => {
  const root = byId("options");
  const rail = byId("all-options");
  const panels = new Map();
  let opening;

  async function api(message, signal) {
    const response = await fetch("/api/options", {
      method: "POST", mode: "same-origin", redirect: "error", cache: "no-store", credentials: "omit",
      headers: { Authorization: "Bearer " + session, "Content-Type": "application/json" },
      body: JSON.stringify(message), signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
    });
    if (!response.ok) throw new Error();
    return response.json();
  }
  const focus = target => {
    target.focus({ preventScroll: true });
    const offscreen = target.getBoundingClientRect().bottom > innerHeight - 64;
    target.scrollIntoView({ block: offscreen ? "start" : "nearest" });
  };
  function panel(machine, data, life) {
    const request = body => api(body, life.signal);
    const { el, button, label, input, select, row, field, blocks, references } =
      optionWidgets(request, data.palette, changed);
    const page = el("div");
    const title = el("h2", "All options · " + machine);
    title.tabIndex = -1;
    const note = el("p");
    note.setAttribute("role", "status");
    const scope = select([["NixOS", "system"], ["Home Manager", "home"]]);
    const account = select(data.view.users);
    const user = label("Account", account);
    user.hidden = true;
    const search = input();
    search.type = "search";
    search.maxLength = 120;
    search.placeholder = "SSH, fonts, firewall…";
    const count = el("small");
    count.setAttribute("role", "status");
    const results = el("div", "", "opt-results");
    const next = button("Next", () => find(offset + 20));
    const prev = button("Previous", () => find(offset - 20));
    const list = el("div", "", "opt-library");
    const target = el("div", "", "opt-detail");
    const split = el("div", "", "opt-split");
    const back = button("← Back to search", () => {
      if (!leave()) return;
      summary(false);
      focus(search);
    }, "opt-back");
    split.append(list, back, target);
    const draft = structuredClone(data.view.options);
    let offset = 0, timer, serial = 0, version = 0, dirty = false, busy = false, interrupted;
    const pending = () => JSON.stringify(draft) !== JSON.stringify(data.view.options);
    const mine = button("", () => { if (leave()) summary(); });
    const review = button("Review files", () => { if (leave()) publish("review"); }, "primary");
    const discard = button("Discard draft", () => {
      if (window.confirm("Discard all unsaved option changes for " + machine + "?")) {
        draft.splice(0, draft.length, ...structuredClone(data.view.options));
        if (outdated) return reload();
        summary();
      }
    });
    const toolbar = row(title, mine, discard, review);
    toolbar.classList.add("opt-toolbar");
    page.append(toolbar, note, split);
    const custom = button("Custom path", () => { if (leave()) edit(null, -1, false); });
    const full = button("Whole module", () => { if (leave()) edit(null, -1, true); });
    list.append(row(label("Option catalog", scope), user), label("Find an option", search), count,
      results, row(prev, next), row(custom, full));
    search.oninput = () => {
      serial++;
      clearTimeout(timer);
      timer = setTimeout(() => find(0), 130);
    };
    scope.onchange = () => {
      if (!leave()) {
        scope.selectedIndex = scope.selectedIndex ? 0 : 1;
        return;
      }
      user.hidden = scope.value !== "home" || !account.length;
      summary(false);
      find(0);
    };
    account.onchange = () => {
      if (leave()) summary(false);
      else account.value = target.dataset.user;
    };

    async function find(from) {
      clearTimeout(timer);
      const id = ++serial;
      results.replaceChildren();
      count.textContent = "Searching…";
      prev.disabled = next.disabled = true;
      try {
        const data = await request({ action: "search", scope: scope.value, query: search.value, offset: from });
        if (id !== serial) return;
        offset = from;
        prev.disabled = !from;
        next.disabled = from + data.hits.length >= data.count;
        count.textContent = data.total ? (data.count ?
          (from + 1) + "–" + (from + data.hits.length) + " of " + data.count.toLocaleString() + " options" :
          "No matches. Try fewer words or use Custom path.") : "Catalog unavailable. Custom paths still work.";
        for (const hit of data.hits) {
          const meta = JSON.parse(hit.data);
          const item = button("", () => {
            if (!leave()) return;
            results.querySelector("[aria-current]")?.removeAttribute("aria-current");
            item.setAttribute("aria-current", "true");
            edit(meta);
          });
          item.append(el("code", hit.name), el("small", meta.r ? "Read only" : meta.y));
          results.append(item);
        }
        results.scrollTop = 0;
      } catch {
        if (id === serial) count.textContent = "Search unavailable. Check the local connection.";
      }
    }

    function changed() {
      version++;
      dirty = true;
      rail.setAttribute("data-unsaved", "");
      note.textContent = "Add this value to your draft before reviewing files.";
      target.querySelector(".opt-preview")?.replaceChildren();
    }
    function leave() {
      return !busy && !interrupted && (!dirty || window.confirm("Discard the value currently being edited?"));
    }
    function show(heading, move = true, details = false) {
      version++;
      split.classList.toggle("editing", details);
      const h = el("h3", heading);
      h.tabIndex = -1;
      target.replaceChildren(h);
      dirty = false;
      note.textContent = "";
      mine.textContent = "My definitions (" + draft.length + ")";
      review.hidden = false;
      review.disabled = !data.plan || !pending() || outdated;
      discard.hidden = !pending() && !outdated;
      rail.toggleAttribute("data-unsaved", pending());
      if (move && target.isConnected && !root.hidden) {
        if (details && back.offsetWidth) {
          h.focus({ preventScroll: true });
          back.scrollIntoView({ block: "nearest" });
        } else focus(h);
      }
    }
    function summary(move = true) {
      show("My definitions", move);
      results.querySelector("[aria-current]")?.removeAttribute("aria-current");
      if (!draft.length) {
        target.append(el("p", "Choose a setting from the catalog. Use Custom path for an option from your own module, or Whole module to define new options and imports."));
        const shortcuts = scope.value === "system"
          ? ["services.openssh.enable", "networking.firewall.allowedTCPPorts", "environment.systemPackages"]
          : ["programs.starship.enable", "home.packages", "home.sessionVariables"];
        target.append(el("small", "Try a search"));
        for (const path of shortcuts) target.append(button(path, () => {
          search.value = path;
          find(0);
          focus(search);
        }, "opt-example"));
      } else {
        target.append(el("p", "These definitions merge with guided settings and your local modules. Review any conflicts before using the result."));
      }
      draft.forEach((entry, i) => {
        const box = el("div", "", "opt-entry");
        box.append(el("small", entry.user ? "Home · " + entry.user : "NixOS"),
          el("strong", entry.path || "Whole module"), el("pre", entry.value),
          row(button("Edit", () => {
            scope.value = entry.user ? "home" : "system";
            user.hidden = !entry.user;
            if (entry.user) account.value = entry.user;
            find(0);
            editSaved(entry, i);
          }), button("Remove", () => {
            draft.splice(i, 1);
            summary();
          })));
        target.append(box);
      });
      if (!data.writable) target.append(el("p", "You can explore and draft here. Saving custom Nix requires --allow-plan --allow-write --allow-options."));
      if (pending()) note.textContent = "Unsaved definitions. Review the file changes to continue.";
      if (outdated) note.textContent = staleNotice;
    }

    // A saved setting may use arbitrary Nix, including comments or a custom
    // merge rule. Only prefill a form that reproduces its original bytes.
    async function editSaved(entry, index) {
      if (!entry.path || entry.value.length > 4096) return edit(null, index, !entry.path);
      const id = ++version;
      try {
        const matches = await request({ action: "search", scope: scope.value, query: entry.path });
        const match = matches.hits.find(hit => hit.name === entry.path);
        if (match && id === version) {
          const meta = JSON.parse(match.data);
          const { tree } = await request({ action: "expression", source: entry.value });
          if (tree && !meta.r && id === version && !meta.p.some(part => part === "*" || part.startsWith("<"))) {
            const widget = field(meta.t, "Value", { ...tree, source: entry.value });
            const result = await request({ action: "expression", block: widget.read(),
              parts: meta.p.map(name => ({ name })) });
            if (id === version && result.path === entry.path && result.value === entry.value)
              return edit(meta, index, false, widget);
          }
        }
      } catch { /* The source editor also works without the catalog. */ }
      if (id === version) edit(null, index);
    }

    function edit(meta, index = -1, module = false, initial) {
      const old = draft[index];
      const home = scope.value === "home";
      const login = home ? account.value : "";
      show(meta?.p.join(".") || (module ? "Whole module" : "Custom path"), true, true);
      target.dataset.user = login;
      const fields = el("div", "", "opt-form");
      const path = input(old?.path);
      path.placeholder = "services.example.enable";
      const parts = [];
      if (meta) {
        target.append(el("small", meta.y), el("p", meta.d || "No description provided.", "opt-doc"));
        const info = el("details");
        info.append(el("summary", "Default, example and source"));
        for (const [key, name] of [["v","Default"],["e","Example"],["f","Declared in"]]) {
          if (meta[key] != null) info.append(el("small", name), el("pre", meta[key]));
        }
        target.append(info);
        if (meta.r) { target.append(el("p", "This setting is read only in the module.")); return; }
        for (const part of meta.p) {
          if (part.startsWith("<") && part.endsWith(">")) {
            const value = input();
            value.required = true;
            fields.append(label("Name for " + part, value));
            parts.push(() => ({ name: value.value }));
          } else parts.push(() => ({ name: part, item: part === "*" }));
        }
        if (meta.p.includes("*")) fields.append(el("p", "This adds one list item. Use Blocks on the resulting definition to extend the item or add more."));
      } else if (!module) fields.append(label("Option path", path));
      else fields.append(el("p", "Enter a complete Nix module. Relative paths start in machines/" + machine + "/."));
      if (home && !login) {
        target.append(el("p", "Add an account in People & homes before assigning a Home Manager setting."));
        return;
      }
      const modes = [["Nix expression","source"], ["Blocks","blocks"]];
      if (meta) modes.unshift(["Guided","guided"]);
      const mode = select(modes);
      const modifier = select([["Normal",""],["Default","mkDefault"],["Force","mkForce"],
        ["Before other lists","mkBefore"],["After other lists","mkAfter"]]);
      const slot = el("div");
      const error = el("p", "", "opt-error");
      error.setAttribute("role","alert");
      const preview = el("div", "", "opt-preview");
      let widget, active;
      function install(kind, source = "", tree) {
        mode.value = active = kind;
        slot.replaceChildren();
        if (kind === "source") {
          widget = input(source, true);
          widget.rows = module ? 10 : 5;
          widget.placeholder = module ? "{ config, lib, pkgs, ... }: { }" : "pkgs.git";
          slot.append(label(module ? "Module source" : "Nix expression", widget));
          const ref = input();
          ref.placeholder = "pkgs, lib, builtins…";
          const helper = el("details");
          helper.append(el("summary", "Insert a package or function"), label("Find a name", ref));
          references(ref, helper, name => {
            widget.setRangeText(name, widget.selectionStart, widget.selectionEnd, "end");
            widget.focus();
          });
          slot.append(helper);
        } else {
          widget = kind === "guided" ? initial || field(meta.t) : blocks(tree || { k: "raw" });
          initial = null;
          slot.append(widget);
        }
      }
      const value = () => active === "source" ? { source: widget.value } : { block: widget.read() };
      async function convert(extra, accept) {
        const id = ++version;
        error.textContent = "";
        try {
          const result = await request({ action: "expression", ...value(), ...extra });
          if (id !== version || !fields.isConnected) return;
          if (result.code) {
            error.textContent = (result.message || "Check the expression and nesting.") +
              (result.at != null ? " (byte " + result.at + ")" : "");
            mode.value = active;
            return;
          }
          accept(result);
        } catch {
          if (id === version) error.textContent = "Unable to check this expression. Check the connection and size.";
        }
      }
      mode.onchange = () => {
        const kind = mode.value;
        mode.value = active;
        if (kind === "guided") {
          if ((!dirty && !old) || window.confirm("Start a new guided value?")) { install(kind); changed(); }
        } else if (!dirty && !old && active === "guided" && !slot.querySelector("select") &&
          !slot.querySelector(".opt-items")) {
          install(kind, "", structuredClone(data.palette[0].node));
        } else if (active === "source" && !widget.value.trim() && kind === "blocks") {
          install(kind, "", structuredClone(data.palette[0].node));
        } else convert({}, result => {
          if (kind === "blocks" && !result.tree) { error.textContent = "Too deeply nested for blocks. Keep editing the expression."; return; }
          install(kind, result.value, result.tree);
        });
      };
      const tools = row(label("Edit as", mode));
      if (!module) tools.append(label("Merge rule", modifier));
      if (meta?.e != null) tools.append(button("Use example", () => {
        install("source", meta.e);
        changed();
      }));
      install(mode.value, old?.value || "");
      function commit(add) {
        for (const control of fields.querySelectorAll("input, textarea, select")) if (!control.reportValidity()) return;
        convert({ path: path.value, parts: parts.map(read => read()), module, user: login, check: true,
          modifier: modifier.value }, result => {
          if (!add) {
            preview.replaceChildren(el("small", "Syntax checked · effective value unverified"),
              el("pre", (result.path ? result.path + " = " : "") + result.value + (result.path ? ";" : "")));
            return;
          }
          const entry = { user: login, path: result.path, value: result.value };
          if (index === -1) draft.push(entry);
          else draft[index] = entry;
          summary();
        });
      }
      fields.addEventListener("input", event => {
        if (event.target !== mode) changed();
      });
      fields.append(tools, slot, el("p", "Definitions become public source. Use runtime file references for secrets."),
        error, row(button(index === -1 ? "Add to draft" : "Update draft", () => commit(true), "primary"),
          button("Preview Nix", () => commit(false)), button("Cancel", () => { if (leave()) summary(); })), preview);
      target.append(fields);
    }

    async function publish(action, approval = "") {
      if (busy) return;
      if (drafts.get(machine)?.count) {
        note.textContent = "Finish or discard your guided settings draft before saving separate Nix definitions.";
        return;
      }
      busy = true;
      page.inert = true;
      note.textContent = action === "review" ? "Checking workspace files…" : "Saving reviewed files…";
      if (action === "save") interrupted = { revision: data.revision, approval, options: structuredClone(draft) };
      let result;
      try {
        const intent = interrupted ?? { revision: data.revision, approval, options: draft };
        result = await request({ action, machine, ...intent });
      } catch { result = { code: "unknown" }; }
      busy = page.inert = false;
      if (life.signal.aborted) return;
      if (result.code !== "ok") {
        const message = result.message || ({
          stale: "The workspace changed. Reopen it before reviewing again.",
          conflict: "Check the Nix files. Saving requires a supported machine module and flake.lock.",
          denied: "This launch does not allow the requested operation.",
          pending: "A save was interrupted. Resume the original reviewed change.",
          pending_conflict: "A guarded file changed. Keep this workspace open, reconcile the files with the accepted plan, then resume to check again.",
        })[result.code] || "Unable to verify the operation. Check the local workspace.";
        if (interrupted && ["pending", "pending_conflict", "unknown"].includes(result.code)) {
          target.replaceChildren(el("small", "Plan " + interrupted.approval),
            button("Resume accepted save", () => publish("resume")));
          discard.hidden = review.hidden = true;
        } else {
          interrupted = null;
          summary();
        }
        note.textContent = message;
        return;
      }
      if (action === "review") {
        show("Review · " + machine, true, true);
        target.append(el("p", "Saving writes these definitions to generated.nix. Custom Nix can change system privileges. Check every definition before saving. No evaluation, build or activation."));
        if (result.manual) target.append(el("p", "Check the imports in your existing flake manually."));
        for (const [i, change] of result.changes.entries()) {
          const diff = el("details");
          diff.open = change.path.endsWith("/generated.nix");
          diff.append(el("summary", change.path), el("pre", result.diffs[i]));
          target.append(diff);
        }
        target.append(el("small", "Plan " + result.approval));
        const actions = row(button("Cancel review", () => summary()));
        if (result.writable && result.changes.length)
          actions.append(button("Accept and save", () => publish("save", result.approval), "primary"));
        else target.append(el("p", "Review only. Saving requires --allow-options and write access."));
        target.append(actions);
      } else {
        interrupted = null;
        data.view.options = structuredClone(draft);
        panels.delete(machine);
        life.abort();
        rail.removeAttribute("data-unsaved");
        window.dispatchEvent(new CustomEvent("haenix-saved", { detail: { machine, digest: null } }));
        if (!root.hidden && machine === machines.value) open("Saved. Check the workspace before using these settings.");
      }
    }
    const staleNotice = "This workspace changed. Copy any values you need, then discard this draft to reload the accounts and definitions.";
    let outdated = false;
    function reload() {
      life.abort();
      panels.delete(machine);
      rail.removeAttribute("data-unsaved");
      if (!root.hidden && machines.value === machine) open();
    }
    summary(false);
    find(0);
    return { page, title, life, pending: () => dirty || pending(), note,
      async refresh() {
        if (!dirty && !pending()) return reload();
        try {
          const latest = await request({ action: "list", machine, revision: "", approval: "", options: [] });
          if (latest.revision === data.revision) return;
        } catch { if (life.signal.aborted) return; }
        if (!dirty && !pending()) return reload();
        outdated = true;
        note.textContent = staleNotice;
        review.disabled = true;
        discard.hidden = false;
      }
    };
  }

  async function open(message = "") {
    const machine = machines.value;
    if (!machine) return;
    overview.hidden = editor.hidden = true;
    root.hidden = false;
    markNavigation(rail);
    opening?.life.abort();
    if (!panels.has(machine)) {
      root.textContent = "Opening options…";
      const life = new AbortController();
      opening = { machine, life };
      try {
        const data = await api({ action: "list", machine, revision: "", approval: "", options: [] }, life.signal);
        if (life.signal.aborted) return;
        if (!data.view) throw new Error();
        panels.set(machine, panel(machine, data, life));
        opening = null;
      } catch {
        if (!life.signal.aborted) root.textContent = "Could not open the catalog. Select All options to retry.";
        return;
      }
    }
    const view = panels.get(machine);
    root.replaceChildren(view.page);
    if (message) view.note.textContent = message;
    if (!root.hidden) focus(view.title);
  }
  rail.onclick = byId("browse-options").onclick = () => open();
  window.addEventListener("haenix-select", ({ detail }) => {
    if (opening && opening.machine !== detail.machine) opening.life.abort();
    rail.toggleAttribute("data-unsaved", Boolean(panels.get(detail.machine)?.pending()));
  });
  window.addEventListener("haenix-saved", ({ detail }) => panels.get(detail.machine)?.refresh());
  window.addEventListener("haenix-disconnect", () => {
    opening?.life.abort();
    for (const view of panels.values()) view.life.abort();
    panels.clear();
    root.replaceChildren();
  });
  const pending = () => [...panels.values()].some(view => view.pending());
  byId("disconnect").addEventListener("click", event => {
    if (pending() && !window.confirm("Discard unsaved Nix definitions across all machines?")) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  window.addEventListener("beforeunload", event => {
    if (pending()) { event.preventDefault(); event.returnValue = true; }
  });
})();
