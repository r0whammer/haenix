// DOM and transport bindings for the scalar editor exports in app.wasm.
;(() => {
  const root = document.getElementById("editor");
  const panels = new Map();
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
    const actions = node("div");
    actions.className = "edit-actions";
    const result = node("div");
    const fields = new Map();
    const changes = new Map();
    let state = 0, request, section;
    const review = button("Review changes", preview);
    const cancel = button("Cancel review", () => {
      invalidate();
      notice.textContent = "Review cancelled. Draft kept.";
      review.focus();
    });
    const discard = button("Discard draft", () => {
      for (const { control, saved, kind } of fields.values()) {
        if (kind === 1) control.checked = Boolean(saved);
        if (kind === 2) control.selectedIndex = saved;
        control.removeAttribute("data-pending");
      }
      changes.clear();
      invalidate();
      title.focus();
    });
    actions.append(review, cancel, discard);
    actions.hidden = true;
    panel.append(title, notice, list, actions, result);

    function transition(event, response) {
      const returnFocus = document.activeElement === cancel;
      state = hub.editor_review(state, event, changes.size,
        Number(Boolean(response?.diff?.trim())), Number(Boolean(response?.digest?.trim())));
      review.disabled = state === 0 || state === 2;
      cancel.hidden = state !== 2;
      discard.disabled = state === 0;
      notice.textContent = [
        "No pending changes.", "Pending changes · " + changes.size,
        "Preparing source diff…", "Review ready. No files written.",
        "Review unavailable. Check diagnostics or retry."
      ][state];
      if (returnFocus && !review.disabled) review.focus();
    }

    function invalidate() {
      request?.abort();
      result.replaceChildren();
      transition(0);
    }

    function diagnostics(data, container) {
      if (data.diagnostics.length) {
        container.append(node("h3", "Diagnostics"), node("pre", data.diagnostics.join("\n")));
      }
    }

    async function preview() {
      const current = request = new AbortController();
      result.replaceChildren();
      transition(1);
      cancel.focus();
      try {
        const data = await editorRequest(machine, Object.fromEntries(changes), current.signal);
        if (current.signal.aborted) return;
        transition(2, data);
        diagnostics(data, result);
        if (state === 3) {
          result.append(node("h3", "Source diff"), node("pre", data.diff),
            node("small", "Plan digest"), node("code", data.digest));
        }
      } catch {
        if (current.signal.aborted) return;
        transition(3);
        result.replaceChildren(node("p", "Couldn’t read the preview. Your draft is still here."));
      }
    }

    function addField(field, index) {
      const { path, label, choices, saved: value, defaultValue, effective, source } = field;
      const saved = choices.indexOf(value);
      const kind = hub.editor_field(choices.length, saved,
        Number(choices[0] === "false" && choices[1] === "true"));
      const row = node("div");
      row.className = "edit-row";
      const main = node("div");
      const name = node(kind ? "label" : "b", label);
      const details = node("small", "Saved · " + value + "   /   Default · " +
        (defaultValue ?? "Unknown") + "   /   Effective · " + (effective ?? "Not evaluated"));
      details.id = "edit-values-" + index;
      main.append(name, node("code", path), details);
      const control = node(kind === 1 ? "input" : kind === 2 ? "select" : "span");
      if (kind === 1) {
        control.type = "checkbox";
        control.checked = Boolean(saved);
      } else if (kind === 2) {
        for (const choice of choices) control.add(new Option(choice, choice));
        control.selectedIndex = saved;
      } else {
        control.textContent = "Read only";
      }
      if (kind) {
        name.htmlFor = control.id = "edit-field-" + index;
        control.setAttribute("aria-describedby", details.id);
        control.onchange = () => {
          const selected = kind === 1 ? Number(control.checked) : control.selectedIndex;
          const change = hub.editor_change(choices.length, saved, selected);
          control.toggleAttribute("data-pending", change === 2);
          if (change === 2) changes.set(path, choices[selected]);
          else changes.delete(path);
          invalidate();
        };
      }
      fields.set(path, { control, saved, kind });
      row.append(main, control);
      if (source !== null) {
        const inspector = node("pre", source);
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
      list.append(row);
    }

    async function load() {
      const current = request = new AbortController();
      notice.textContent = "Loading settings…";
      result.replaceChildren();
      try {
        const data = await editorRequest(machine, {}, current.signal);
        if (current.signal.aborted) return;
        data.fields.forEach(addField);
        actions.hidden = !data.fields.length;
        transition(0);
        if (actions.hidden) notice.textContent = "No settings available for this machine.";
        diagnostics(data, list);
        if (document.activeElement === title) focusSection();
      } catch {
        if (current.signal.aborted) return;
        list.replaceChildren();
        fields.clear();
        actions.hidden = true;
        notice.textContent = "Couldn’t read settings for this machine.";
        result.replaceChildren(button("Retry", load));
      }
    }

    function focusSection() {
      const prefix = { services: "services.", homes: "users." }[section];
      const match = [...fields].find(([path, field]) => field.kind && path.startsWith(prefix));
      (match?.[1].control ?? title).focus();
    }

    load();
    return {
      open(destination) {
        section = destination;
        root.replaceChildren(panel);
        root.hidden = false;
        focusSection();
      },
      close() { request?.abort(); },
      pending() { return changes.size; }
    };
  }

  window.addEventListener("haenix-edit", ({ detail: { machine, section } }) => {
    if (!panels.has(machine)) panels.set(machine, panelFor(machine));
    panels.get(machine).open(section);
  });
  window.addEventListener("haenix-disconnect", () => {
    for (const panel of panels.values()) panel.close();
    panels.clear();
    root.replaceChildren();
    root.hidden = true;
  });
  window.addEventListener("beforeunload", event => {
    if ([...panels.values()].some(panel => panel.pending())) event.preventDefault();
  });
})();
