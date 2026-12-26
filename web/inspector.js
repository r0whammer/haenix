// Render only the native inspector projection. No file picker or path requests.
;window.systemInspector = function (row, field, saved) {
  const node = (tag, text) => {
    const element = document.createElement(tag);
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const button = (label, click) => {
    const element = node("button", label);
    element.type = "button";
    element.onclick = click;
    return element;
  };
  const panel = node("section");
  panel.className = "system-inspector";
  panel.setAttribute("aria-label", field.label + " source");
  panel.hidden = true;
  const opener = button("View Nix", () => {
    panel.hidden = !panel.hidden;
    opener.setAttribute("aria-expanded", String(!panel.hidden));
    if (!panel.hidden) code.focus();
  });
  opener.setAttribute("aria-expanded", "false");
  const files = node("div");
  const location = node("small");
  const code = node("pre");
  code.tabIndex = 0;
  const status = node("p");
  status.setAttribute("role", "status");
  const definition = button("Follow definition", () => {
    select("local");
    code.focus();
  });
  const controls = new Map();
  const base = "machines/" + saved.inspector.machine + "/";
  const sources = [
    ["generated", "generated.nix", base + "generated.nix · Haenix generated"],
    ["local", "local.nix", base + "local.nix · User owned · Evaluated projection"],
    ["flake", "flake.nix", "flake.nix · Haenix render · Module imports"],
    ["managed", "Managed input", "haenix.json · Managed fields for " + saved.inspector.machine]
  ];
  let selected = "generated", view, pending;
  for (const [key, label] of sources) {
    const control = button(label, () => select(key));
    controls.set(key, control);
    files.append(control);
  }
  function select(key) {
    selected = key;
    for (const [id, control] of controls) control.setAttribute("aria-pressed", String(id === key));
    location.textContent = sources.find(([id]) => id === key)[2] +
      (key === "local" ? " · Saved" : pending ? " · Draft" : " · Saved");
    code.replaceChildren();
    const excerpt = view?.[key];
    if (!excerpt) {
      code.textContent = !view ? "Source preview unavailable." : key === "local"
        ? "No verified local definition. Handwritten source is private."
        : "No supported lines.";
      return;
    }
    for (const line of excerpt.trimEnd().split("\n")) {
      const highlight = line.includes("time.timeZone =") || line.includes('"timeZone":');
      code.append(highlight ? node("mark", line) : line, "\n");
    }
  }
  function update(data, edited) {
    pending = edited;
    view = data?.inspector;
    const effective = saved.fields.find(item => item.path === field.path)?.effective;
    const evaluation = effective == null ? "Saved evaluation unavailable."
      : "Saved effective value · " + effective + (saved.inspector.local
        ? " · local.nix overrides the generated default." : ".");
    status.textContent = evaluation + (edited
      ? (data === null ? " Source preview pending." : "") + " Draft evaluation unavailable." +
        (effective == null ? "" : " Saved evaluation is stale for this draft.") : "") +
      " Running value unknown.";
    // Preserve proven saved provenance across draft-only renders.
    if (view) view = { ...view, local: saved.inspector.local };
    definition.hidden = !view?.local;
    select(selected);
  }
  panel.onkeydown = event => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    opener.click();
    opener.focus();
  };
  panel.append(files, location, code, status, definition);
  row.append(opener, panel);
  update(saved, false);
  return update;
};
