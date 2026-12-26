// Display one server plan. Only the session adapter supplies write authority.
;(() => {
  const root = document.getElementById("edit-review");
  const node = (tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  };
  const button = (label, click) => {
    const el = node("button", label);
    el.type = "button";
    el.onclick = click;
    return el;
  };
  const errors = {
    denied: "This session cannot save the proposed changes.",
    stale: "Project or draft changed. Review the latest files before saving.",
    conflict: "Check file ownership, paths and local changes before reviewing again.",
    pending: "A write was interrupted. Resume only with the original accepted plan.",
    invalid: "Check the draft settings and try again.",
    unavailable: "Could not verify the project. Check the local session.",
  };
  let request, selected, interrupted;
  function clear() {
    request?.abort();
    root.replaceChildren();
    root.hidden = true;
  }
  window.addEventListener("haenix-disconnect", () => { clear(); selected = interrupted = null; });
  window.addEventListener("haenix-select", ({ detail }) => {
    clear();
    selected = detail.machine;
  });

  function file(change) {
    const box = node("details", "");
    const title = node("summary", change.path);
    const owner = change.path === "haenix.json" ? "User input"
      : change.path === ".haenix/ownership.json" ? "Ownership metadata"
      : change.path.endsWith("/generated.nix") ? "Generated module" : "User-owned scaffold";
    title.append(node("small", (change.prior_hash ? "Update" : "Create") + " · " + owner));
    box.append(title);
    for (const [name, text] of [["− Before", change.before], ["+ After", change.after]]) {
      const source = node("pre", text);
      source.tabIndex = 0;
      box.append(node("strong", name), source);
      if (text && !text.endsWith("\n")) box.append(node("small", "No final newline"));
    }
    return box;
  }

  window.addEventListener("haenix-draft", ({ detail }) => {
    const { machine, count, digest } = detail;
    if (machine !== selected) return;
    clear();
    if (!count) return;
    const changes = { ...detail.changes };
    const notice = node("p", "");
    notice.setAttribute("role", "status");
    const body = node("div", "");
    const actions = node("div", "");
    const review = button("Review files", () => run("review"));
    const cancel = button("Cancel review", () => {
      request?.abort();
      body.replaceChildren();
      actions.replaceChildren(review);
      notice.textContent = "Review cancelled. Draft kept.";
      review.focus();
    });
    root.hidden = false;
    root.append(notice, body, actions);
    actions.replaceChildren(review);

    function display(plan) {
      const files = plan.changes.map(file);
      body.replaceChildren(node("h2", "Summary · " + machine), node("code", "Plan " + plan.approval));
      const module = files[plan.changes.findIndex(c => c.path === "machines/" + machine + "/generated.nix")];
      const list = node("ul", "");
      for (const [path, value] of Object.entries(changes)) {
        const item = node("li", "");
        const field = [...document.querySelectorAll("#editor .edit-row code")]
          .find(el => el.textContent === path)?.previousElementSibling;
        const label = (field ? field.textContent + " · " : "") + path + " → " + value;
        item.append(module ? button(label, () => {
          module.open = true;
          module.querySelector("summary").focus();
        }) : node("span", label + " · No generated module change"));
        list.append(item);
      }
      body.append(list);
      if (plan.manual) body.append(node("p", "The flake differs. Check its imports manually."));
      body.append(node("p", plan.changes.some(c => c.path === "haenix.json")
        ? "Save haenix.json and publish the listed changes."
        : "Keep haenix.json unchanged. Only listed files will be regenerated."));
      body.append(node("p", "Existing local modules, flake, lock and unrelated files stay untouched. Local overrides may leave effective settings unchanged. No evaluation, build, Git commit or activation."));
      body.append(node("h2", "Files and Nix diff"), ...files);
      notice.textContent = !files.length ? "No changes to save." : plan.writable
        ? "Review the complete before and after text below." : "Read-only session.";
      actions.replaceChildren(cancel);
      if (files.length && plan.writable) {
        actions.append(button("Accept and save", () => run("save", plan.approval)));
      }
    }

    async function run(action, approval = "") {
      const current = request = new AbortController();
      if (action === "save") interrupted = { machine, digest, approval };
      notice.textContent = action === "review" ? "Reviewing files…" : "Publishing files…";
      actions.replaceChildren();
      if (action === "review") actions.append(cancel);
      let result;
      try {
        result = await reviewRequest(action, machine, changes, approval, current.signal);
      } catch {
        result = { code: "unavailable" };
      }
      if (current.signal.aborted) return;
      if (result.code !== "ok") {
        notice.textContent = errors[result.code] || errors.unavailable;
        actions.replaceChildren(review);
        if (interrupted?.machine === machine && interrupted.digest === digest &&
            ["pending", "unavailable"].includes(result.code)) {
          const accepted = interrupted.approval;
          actions.append(button("Resume accepted save", () => run("resume", accepted)));
        }
        return;
      }
      if (action === "review") return display(result);
      interrupted = null;
      body.replaceChildren();
      notice.textContent = "Files saved. Restart Haenix to reload the project.";
      window.dispatchEvent(new CustomEvent("haenix-saved", { detail: { machine, digest } }));
    }
  });
})();
