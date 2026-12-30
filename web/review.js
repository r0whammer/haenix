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
    denied: "Saving is unavailable for these changes.",
    stale: "Workspace or draft changed. Review the latest files before saving.",
    conflict: "Check the machine module, paths and local changes before reviewing again.",
    pending: "A write was interrupted. Resume only with the original accepted plan.",
    pending_conflict: "A guarded file changed. Keep this workspace open, reconcile the files with the accepted plan, then resume to check again.",
    invalid: "Check the draft settings and try again.",
    unavailable: "Could not verify the workspace. Check the folder and try again.",
  };
  const settings = new Map();
  window.addEventListener("haenix-settings", ({ detail }) => settings.set(detail.machine, detail.fields));
  window.addEventListener("haenix-invalidate", ({ detail }) => {
    if (detail?.machine) settings.delete(detail.machine);
    else settings.clear();
  });
  window.addEventListener("haenix-saved", () => settings.clear());
  let request, selected, interrupted, displayed;
  function clear() {
    displayed = null;
    request?.abort();
    root.replaceChildren();
    root.hidden = true;
  }
  window.addEventListener("haenix-disconnect", () => { clear(); settings.clear(); selected = interrupted = null; });
  window.addEventListener("haenix-select", ({ detail }) => {
    clear();
    selected = detail.machine;
  });

  function file(change, diff) {
    const box = node("details", "");
    const title = node("summary", change.path);
    const kind = change.path.endsWith("/generated.nix") ? "Machine module" : "Workspace file";
    title.append(node("small", (change.prior_hash ? "Update" : "Create") + " · " + kind));
    box.append(title);
    const source = node("pre", diff);
    source.tabIndex = 0;
    source.setAttribute("aria-label", change.path + " replacement diff");
    box.append(source);
    return box;
  }

  window.addEventListener("haenix-draft", ({ detail }) => {
    const { machine, count, digest } = detail;
    if (machine !== selected) return;
    if (digest && displayed === digest && !interrupted) return;
    clear();
    const recovery = interrupted?.machine === machine ? interrupted : null;
    if (!recovery && (!count || !digest)) return;
    displayed = digest;
    const changes = recovery?.changes ?? { ...detail.changes };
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
    if (interrupted && !recovery) {
      notice.textContent = "Return to " + interrupted.machine + " to check the previous save first.";
      return;
    }
    if (recovery) {
      notice.textContent = errors.pending;
      body.append(node("code", "Plan " + recovery.approval));
      actions.append(resume(recovery));
    } else actions.append(review);

    function resume(accepted) {
      return button("Resume accepted save", () => run("resume", accepted.approval, accepted.digest));
    }

    function display(plan) {
      const files = new Map(plan.changes.map((change, i) => [change.path, file(change, plan.diffs[i])]));
      body.replaceChildren(node("h2", "Summary · " + machine), node("code", "Plan " + plan.approval));
      const list = node("ul", "");
      for (const { path, summary, warning } of plan.effects) {
        const item = node("li", summary);
        const local = settings.get(machine)?.find(field => field.path === path)?.overrideWarning;
        if (local) item.append(node("strong", local));
        if (warning) item.append(node("strong", warning));
        const links = node("div", "");
        links.append(button(path, () => {
          const section = path.startsWith("users.") ? "people" : path.startsWith("services.") ? "services" : "system";
          window.dispatchEvent(new CustomEvent("haenix-edit", { detail: { machine, section, path } }));
          const field = [...document.querySelectorAll("#editor .edit-row code")].find(el => el.textContent === path);
          field?.closest(".edit-row").querySelector("input, select")?.focus();
        }));
        const name = "machines/" + machine + "/generated.nix";
        const target = files.get(name);
        if (target) links.append(button("Diff · " + name, () => {
          target.open = true;
          target.querySelector("summary").focus();
        }));
        item.append(links);
        list.append(item);
      }
      body.append(list);
      if (plan.manual) body.append(node("p", "The flake differs. Check its imports manually."));
      body.append(node("p", "Saving updates only the listed Nix files. Existing local modules, flake and lock stay untouched. Effective draft values are unverified. Check local overrides before relying on a change. No evaluation, build, Git commit or activation."));
      body.append(node("h2", "Files and Nix diff"), ...files.values());
      notice.textContent = !files.size ? "No changes to save." : plan.writable
        ? "Review each full replacement below. − marks old lines and + marks new lines."
        : snapshot?.writable ? "Saving custom Nix is disabled for this workspace." : "Read-only workspace.";
      actions.replaceChildren(cancel);
      if (files.size && plan.writable) {
        actions.append(button("Accept and save", () => run("save", plan.approval)));
      }
    }

    function saved(digest) {
      interrupted = null;
      clear();
      window.dispatchEvent(new CustomEvent("haenix-saved", { detail: { machine, digest } }));
    }

    async function run(action, approval = "", acceptedDigest = digest) {
      const current = request = new AbortController();
      if (action === "save") interrupted = { machine, digest, changes, approval };
      notice.textContent = action === "review" ? "Reviewing files…" : "Publishing files…";
      actions.replaceChildren();
      if (action === "review") actions.append(cancel);
      let result;
      try {
        const send = () => reviewRequest(action, machine, changes, approval, current.signal);
        result = await (nativeHost && action !== "review" ? desktopSave(send) : send());
      } catch {
        result = { code: "unknown" };
      }
      if (current.signal.aborted) return;
      if (result.code === "stale") {
        // Invalidation immediately publishes a new draft. No matching journal remains.
        interrupted = null;
        window.dispatchEvent(new CustomEvent("haenix-invalidate", { detail: { machine } }));
        return;
      }
      if (result.code !== "ok") {
        notice.textContent = errors[result.code] || errors.unavailable;
        if (interrupted?.machine === machine && ["pending", "pending_conflict", "unknown"].includes(result.code)) {
          actions.replaceChildren(resume(interrupted));
          if (result.code === "unknown" && !recovery) actions.append(review);
        } else {
          interrupted = null;
          if (!recovery) actions.replaceChildren(review);
        }
        return;
      }
      if (action === "review") {
        interrupted = null;
        return display(result);
      }
      saved(acceptedDigest);
    }
  });
})();
