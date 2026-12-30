// DOM and transport bindings for the scalar editor exports in app.wasm.
;(() => {
  const root = document.getElementById("editor");
  const panels = new Map();
  let selected;
  function confirmLoss(count, destination) {
    return hub.editor_guard(count, 0) || hub.editor_guard(count,
      Number(window.confirm("Discard " + count + " unsaved change(s) " + destination + "?")));
  }

  function publish(machine, changes = new Map(), digest = null) {
    if (machine !== selected) return;
    const detail = { machine, count: changes.size, changes: Object.fromEntries(changes), digest };
    window.dispatchEvent(new CustomEvent("haenix-draft", { detail }));
  }
  const node = (tag, text) => {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const button = (text, click) => {
    const control = node("button", text);
    control.type = "button";
    control.onclick = click;
    return control;
  };

  function panelFor(machine) {
    const panel = node("div");
    const title = node("h2", "Settings · " + machine);
    title.tabIndex = -1;
    const notice = node("p", "Loading settings…");
    notice.setAttribute("role", "status");
    const list = node("div");
    const groups = new Map();
    const actions = node("div");
    actions.className = "edit-actions";
    const result = node("div");
    const fields = new Map();
    const changes = new Map();
    const profiles = new Map();
    const account = node("select");
    const loginError = node("small", "");
    loginError.id = "edit-login-error";
    loginError.hidden = true;
    account.setAttribute("aria-label", "Account");
    let login, targetPath;
    account.onchange = () => {
      login = account.value;
      for (const [key, profile] of profiles) profile.hidden = key !== login;
    };

    function profileFor(group, key) {
      if (!profiles.size) {
        const header = node("div");
        header.className = "people-heading";
        header.append(node("h3", "People & homes"), account);
        group.append(header, node("p", "Role and groups affect the system account. The shell also configures Home Manager. Removing a home program leaves personal data in place."),
          node("p", "Effective values include handwritten settings in the saved workspace. Review covers all edited accounts."));
      }
      if (!profiles.has(key)) {
        const profile = node("section");
        const name = key === "_new" ? "New account" : key;
        profile.setAttribute("aria-label", name);
        profiles.set(key, profile);
        account.add(new Option(name, key));
        group.append(profile);
      }
      return profiles.get(key);
    }
    let state = 0, request, section, baseline, updateInspector, digest = null;
    const count = node("small");
    const review = button("Review changes", preview);
    const cancel = button("Cancel review", () => {
      invalidate();
      notice.textContent = "Review cancelled. Draft kept.";
      review.focus();
    });
    const discard = button("Discard draft", () => {
      if (!confirmLoss(changes.size, "for " + machine)) return;
      if (state === 5) return reload();
      for (const path of fields.keys()) restore(path);
      syncServices();
      invalidate();
      title.focus();
    });
    actions.append(count, review, cancel, discard);
    actions.hidden = true;
    panel.append(title, notice, list, actions, result);

    function transition(event, response) {
      const returnFocus = document.activeElement === cancel;
      state = hub.editor_review(state, event, changes.size,
        Number(Boolean(response?.diff?.trim())), Number(Boolean(response?.digest?.trim())));
      digest = state === 3 ? response.digest : null;
      const serviceDraft = [...changes.keys()].some(path => path.startsWith("services."));
      for (const [path, field] of fields) {
        if (!field.network) continue;
        const reviewed = digest && response.fields?.find(item => item.path === path)?.source;
        field.network.textContent = serviceDraft ? reviewed || "Exposure unknown. Review changes to check the draft." : field.source;
      }
      count.textContent = changes.size + " pending";
      review.disabled = state === 0 || state === 2 || state === 5;
      cancel.hidden = state !== 2;
      discard.disabled = state === 0;
      notice.textContent = [
        "No pending changes.", "Pending changes · " + changes.size,
        "Preparing source diff…", "Review ready. No files written.",
        "Review unavailable. Check diagnostics or retry.",
        "Snapshot changed. Restart the local server to read external changes."
      ][state];
      discard.textContent = state === 5 ? "Reload settings" : "Discard draft";
      publish(machine, changes, digest);
      if (returnFocus && !review.disabled) review.focus();
    }

    function invalidate() {
      request?.abort();
      result.replaceChildren();
      transition(0);
      updateInspector?.(changes.size ? {} : baseline, changes.size > 0);
    }

    function restore(path) {
      const { control, saved, kind, value } = fields.get(path);
      if (kind === 1) control.checked = Boolean(saved);
      if (kind === 2) control.selectedIndex = saved;
      if (kind === 3) control.value = value;
      control.removeAttribute("data-pending");
      control.removeAttribute("aria-invalid");
      if (path === "users._new.name") loginError.hidden = true;
      changes.delete(path);
    }

    function syncServices() {
      for (const [path, { control, kind }] of fields) {
        if (kind !== 1 || !/^services\.[^.]+\.enable$/.test(path)) continue;
        const prefix = path.slice(0, -"enable".length);
        for (const [key, field] of fields) {
          if (key === path || !key.startsWith(prefix) || !field.kind) continue;
          field.control.disabled = !control.checked;
          if (!control.checked) restore(key);
        }
      }
    }

    function diagnostics(data, container) {
      if (data.diagnostics.length) {
        container.append(node("h3", "Diagnostics"), node("pre", data.diagnostics.join("\n")));
      }
    }

    async function inspectDraft() {
      const current = request = new AbortController();
      updateInspector(null, true);
      try {
        const data = await editorRequest(machine, Object.fromEntries(changes), current.signal);
        if (!current.signal.aborted) updateInspector(data, true);
      } catch {
        if (current.signal.aborted) return;
        updateInspector({}, true);
        notice.textContent = "Inspector preview unavailable. Draft kept.";
      }
    }

    async function preview() {
      request?.abort();
      const current = request = new AbortController();
      result.replaceChildren();
      transition(1);
      updateInspector?.(null, true);
      cancel.focus();
      try {
        const data = await editorRequest(machine, Object.fromEntries(changes), current.signal);
        if (current.signal.aborted) return;
        transition(2, data);
        updateInspector?.(data, true);
        if (data.loginError && profiles.has("_new")) {
          account.value = "_new";
          account.onchange();
          const field = fields.get("users._new.name").control;
          field.setAttribute("aria-invalid", "true");
          loginError.textContent = data.loginError;
          loginError.hidden = false;
          notice.textContent = "Check the new account login. Draft kept.";
          field.focus();
          return;
        }
        diagnostics(data, result);
        if (state === 3) {
          for (const [path, value] of changes) {
            if (path.startsWith("users.") && path.endsWith(".role")) {
              const key = path.split(".")[1];
              result.append(node("p", (key === "_new" ? changes.get("users._new.name") : key) +
                (value === "admin" ? " · Grant administrator privileges through wheel." :
                  " · Remove the managed wheel grant. Other grants may remain.")));
            }
          }
          result.append(node("h3", data.settingsOnly ? "Setting changes" : "Source diff"), node("pre", data.diff),
            node("small", "Generated module digest"), node("code", data.digest));
        }
      } catch {
        if (current.signal.aborted) return;
        transition(3);
        updateInspector?.({}, true);
        result.replaceChildren(node("p", "Couldn’t read the preview. Your draft is still here."));
      }
    }

    function addField(field, index) {
      const { path, label, choices = [], saved: value, defaultValue, effective, source } = field;
      const saved = choices.indexOf(value);
      const kind = field.kind === "text" ? 3 : hub.editor_field(choices.length, saved,
        Number(choices[0] === "false" && choices[1] === "true"));
      const row = node("div");
      row.className = "edit-row";
      const main = node("div");
      const name = node(kind ? "label" : "b", label);
      const details = node("small", "Saved · " + value + "   /   Default · " +
        (defaultValue ?? "Unknown") + "   /   Effective · " + (effective ?? "Not evaluated"));
      details.id = "edit-values-" + index;
      main.append(name, node("code", path), details);
      const control = node(kind === 2 ? "select" : kind ? "input" : "span");
      if (kind === 1) {
        control.type = "checkbox";
        control.checked = Boolean(saved);
      } else if (kind === 2) {
        for (const choice of choices) control.add(new Option(choice, choice));
        control.selectedIndex = saved;
      } else if (kind === 3) {
        control.type = "text";
        control.value = value;
        control.autocomplete = "off";
      } else {
        control.textContent = "Read only";
      }
      if (kind) {
        name.htmlFor = control.id = "edit-field-" + index;
        control.setAttribute("aria-describedby", details.id);
        if (path === "users._new.name") {
          loginError.hidden = true;
          main.append(loginError);
          control.setAttribute("aria-describedby", details.id + " " + loginError.id);
        }
        control.addEventListener(kind === 3 ? "input" : "change", () => {
          control.removeAttribute("aria-invalid");
          if (path === "users._new.name") loginError.hidden = true;
          const selected = kind === 1 ? Number(control.checked) : control.selectedIndex;
          const change = kind === 3 ? hub.editor_text(Number(control.value === value))
            : hub.editor_change(choices.length, saved, selected);
          control.toggleAttribute("data-pending", change === 2);
          if (change === 2) changes.set(path, kind === 3 ? control.value : choices[selected]);
          else changes.delete(path);
          syncServices();
          invalidate();
          if (updateInspector && changes.has("time.timeZone")) inspectDraft();
        });
      }
      fields.set(path, { control, saved, kind, value });
      row.append(main, control);
      if (path === "time.timeZone" && baseline.inspector && window.systemInspector) {
        updateInspector = window.systemInspector(row, field, baseline);
      } else if (source != null) {
        const inspector = node("pre", source);
        if (path.endsWith(".exposure")) Object.assign(fields.get(path), { network: inspector, source });
        inspector.id = "edit-source-" + index;
        inspector.hidden = true;
        inspector.tabIndex = 0;
        const toggle = button("View Nix", () => {
          inspector.hidden = !inspector.hidden;
          toggle.setAttribute("aria-expanded", String(!inspector.hidden));
          toggle.textContent = inspector.hidden ? "View Nix" : "Hide Nix";
          if (!inspector.hidden) inspector.focus();
        });
        toggle.setAttribute("aria-controls", inspector.id);
        toggle.setAttribute("aria-expanded", "false");
        name.id = "edit-label-" + index;
        toggle.setAttribute("aria-describedby", name.id);
        row.onkeydown = event => {
          if (event.key === "Escape" && !inspector.hidden) {
            toggle.click();
            toggle.focus();
          }
        };
        row.append(toggle, inspector);
      }
      const [prefix, key] = path.split(".");
      if (!groups.has(prefix)) {
        const group = node("div");
        groups.set(prefix, group);
        list.append(group);
      }
      const group = groups.get(prefix);
      const container = prefix === "users" ? profileFor(group, key) : group;
      container.append(row);
    }

    function reload() {
      request?.abort();
      changes.clear();
      fields.clear();
      groups.clear();
      list.replaceChildren();
      actions.hidden = true;
      state = 0;
      digest = baseline = updateInspector = null;
      publish(machine);
      load();
      title.focus();
    }

    async function load() {
      const current = request = new AbortController();
      notice.textContent = "Loading settings…";
      result.replaceChildren();
      try {
        const data = await editorRequest(machine, {}, current.signal);
        if (current.signal.aborted) return;
        baseline = data;
        profiles.clear();
        account.replaceChildren();
        data.fields.forEach(addField);
        if (profiles.size) {
          account.hidden = profiles.size === 1 && !profiles.has("_new");
          if (profiles.has(login)) account.value = login;
          account.onchange();
        }
        syncServices();
        actions.hidden = !data.fields.length;
        transition(0);
        if (actions.hidden) notice.textContent = "No settings available for this machine.";
        diagnostics(data, list);
        showSection(document.activeElement === title);
      } catch {
        if (current.signal.aborted) return;
        list.replaceChildren();
        groups.clear();
        fields.clear();
        actions.hidden = true;
        notice.textContent = "Couldn’t read settings for this machine.";
        result.replaceChildren(button("Retry", load));
      }
    }

    function focusControl(control) {
      control.focus({ preventScroll: true });
      control.scrollIntoView({ block: "nearest" });
    }

    function showSection(focus = true) {
      const prefix = { services: "services", caddy: "services", jellyfin: "services",
        homes: "users", people: "users", system: "time" }[section];
      // Keep the selected controls first in both reading and tab order.
      // All remaining groups retain their original order and draft values.
      const first = groups.get(prefix);
      if (first) list.prepend(first, ...[...groups.values()].filter(group => group !== first));
      if (!focus) return;
      if (prefix === "users" && profiles.size) {
        const target = fields.get(targetPath);
        if (target && targetPath.startsWith("users.")) {
          account.value = targetPath.split(".")[1];
          account.onchange();
          if (target.kind && !target.control.disabled) return focusControl(target.control);
        }
        if (!account.hidden) return focusControl(account);
      }
      const match = [...fields].find(([path, field]) => field.kind && !field.control.disabled && path.startsWith(prefix + "."));
      focusControl(match?.[1].control ?? title);
    }

    load();
    return {
      open(destination, path) {
        section = destination;
        targetPath = path;
        root.replaceChildren(panel);
        root.hidden = false;
        showSection();
      },
      close() { request?.abort(); },
      emit() { publish(machine, changes, digest); },
      saved(plan) {
        if (digest && digest === plan) reload();
        else this.stale();
      },
      stale() {
        request?.abort();
        if (!changes.size) return reload();
        result.replaceChildren();
        for (const field of fields.values()) field.control.disabled = true;
        updateInspector?.({}, true);
        transition(4);
      },
      canRelease(plan) { return !changes.size || (digest && digest === plan); },
      pending() { return changes.size; }
    };
  }

  window.addEventListener("haenix-edit", ({ detail: { machine, section, path } }) => {
    selected = machine;
    if (!panels.has(machine)) panels.set(machine, panelFor(machine));
    panels.get(machine).open(section, path);
    panels.get(machine).emit();
  });
  window.addEventListener("haenix-select", ({ detail: { machine } }) => {
    selected = machine;
    // Let every adapter finish clearing the previous selection before publishing.
    queueMicrotask(() => {
      if (selected !== machine) return;
      if (panels.has(machine)) panels.get(machine).emit();
      else publish(machine);
    });
  });
  window.addEventListener("haenix-invalidate", ({ detail }) => {
    for (const [machine, panel] of panels) {
      if (!detail?.machine || detail.machine === machine) panel.stale();
    }
  });
  window.addEventListener("haenix-saved", ({ detail }) => {
    const panel = panels.get(detail.machine);
    if (!panel) return;
    // Never trigger a trusted preview just because a save succeeded. Keep
    // unrelated drafts intact and load the saved settings on explicit open.
    const visible = !root.hidden && selected === detail.machine;
    if (panel.canRelease(detail.digest) && (!visible || snapshot?.trusted)) {
      panel.close();
      panels.delete(detail.machine);
      if (visible) {
        showOverview();
        focusOverview();
      }
      return;
    }
    panel.saved(detail.digest);
  });
  window.addEventListener("haenix-disconnect", () => {
    selected = undefined;
    for (const panel of panels.values()) panel.close();
    panels.clear();
    root.replaceChildren();
    root.hidden = true;
  });
  const pending = () => [...panels.values()].reduce((n, panel) => n + panel.pending(), 0);
  document.getElementById("disconnect")?.addEventListener("click", event => {
    if (pending() && !confirmLoss(pending(), "across all machines")) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
  window.addEventListener("beforeunload", event => {
    if (pending()) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
})();
