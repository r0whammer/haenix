// DOM bindings for the catalog's field types and the Blood syntax tree.
// Text stays literal until the server's Nix writer quotes it.
function optionWidgets(request, palette, changed) {
  const el = (tag, text = "", cls = "") => {
    const element = document.createElement(tag);
    element.textContent = text;
    if (cls) element.className = cls;
    return element;
  };
  const button = (text, click, cls) => {
    const b = el("button", text, cls);
    b.type = "button";
    b.onclick = click;
    return b;
  };
  const label = (text, control) => {
    const field = el("label", text);
    control.setAttribute("aria-label", text);
    field.append(control);
    return field;
  };
  const input = (value = "", multiline = false) => {
    const field = el(multiline ? "textarea" : "input");
    field.autocomplete = "off";
    field.spellcheck = false;
    field.value = value;
    return field;
  };
  const select = items => {
    const out = el("select");
    for (const item of items) {
      const [text, value] = Array.isArray(item) ? item : [item, item];
      out.add(new Option(text, value));
    }
    return out;
  };
  const row = (...items) => {
    const wrap = el("div", "", "opt-row");
    wrap.append(...items);
    return wrap;
  };
  function references(field, destination, replace) {
    const list = el("div", "", "opt-names");
    let timer;
    field.addEventListener("input", () => {
      list.replaceChildren();
      clearTimeout(timer);
      const query = field.value.trim();
      if (!query) return;
      timer = setTimeout(async () => {
        try {
          const result = await request({ action: "search", scope: "names", query });
          if (query !== field.value.trim() || !field.isConnected) return;
          for (const { name, data } of result.hits.slice(0, 6)) {
            const pick = button(name, () => {
              field.value = "";
              replace(name);
              list.replaceChildren();
              changed();
            });
            if (data) pick.append(el("small", data));
            list.append(pick);
          }
        } catch { list.textContent = "Name lookup unavailable. Enter the expression directly."; }
      }, 150);
    });
    destination.append(list);
  }

  // Each widget reads back one Node. The form can nest lists, alternatives
  // and attribute sets without teaching the host how to print Nix.
  const kinds = { bool: "On or off", int: "Whole number", float: "Number", str: "Text",
    lines: "Multiline text", enum: "Choice", either: "Choose a type", attrs: "Properties",
    list: "List", path: "Path", package: "Package", sub: "Module", func: "Function",
    data: "Structured data", any: "Nix expression", null: "Optional value" };
  function field(type, title = "Value", initial) {
    const box = el("div", "", "opt-field");
    const children = type.c || [];
    const kind = type.k;
    if (kind === "null" || kind === "either") {
      const variants = children.map((child, i) => [kinds[child.k] || "Nix expression", String(i)]);
      if (kind === "null") variants.push(["No value (null)", "null"]);
      const choice = select(variants);
      if (kind === "null" && initial?.k === "var" && initial.v === "null") choice.value = "null";
      const slot = el("div");
      const update = () => {
        slot.replaceChildren();
        if (choice.value === "null") box.read = () => ({ k: "var", v: "null" });
        else {
          const child = field(children[choice.selectedIndex], title, initial);
          slot.append(child);
          box.read = () => child.read();
        }
      };
      choice.onchange = update;
      box.append(label("Value type", choice), slot);
      update();
    } else if (kind === "list" || kind === "attrs") {
      const items = el("div", "", "opt-items");
      function add(node) {
        const line = el("div", "", "opt-item");
        const child = field(children[0] || { k: "any" }, "Item value", kind === "list" ? node : node?.c?.[1]);
        const key = input(node?.c?.[0]?.c?.[0]?.v);
        if (kind === "attrs") {
          key.required = true;
          line.append(label("Property name", key));
        }
        line.append(child, button("Remove", () => { line.remove(); changed(); }));
        line.read = () => kind === "list" ? child.read() : {
          k: "bind", c: [{ k: "attrs", c: [{ k: "name", v: key.value }] }, child.read()]
        };
        items.append(line);
        return line;
      }
      for (const item of initial?.c || []) add(item);
      box.append(el("strong", title), items, button(kind === "list" ? "+ Add item" : "+ Add property", () => {
        add().querySelector("input, select, textarea, button")?.focus();
        changed();
      }));
      box.read = () => ({ k: kind === "list" ? "list" : "set", c: [...items.children].map(line => line.read()) });
    } else if (kind === "bool") {
      const toggle = select([["On · true", "true"], ["Off · false", "false"]]);
      if (initial) toggle.value = initial.v;
      box.append(label(title, toggle));
      box.read = () => ({ k: "var", v: toggle.value });
    } else if (kind === "enum") {
      const menu = select(type.o);
      if (initial) menu.value = initial.source;
      box.append(label(title, menu));
      box.read = () => ({ k: "raw", v: menu.value });
    } else if (kind === "str" || kind === "lines") {
      const text = input(initial?.c?.[0]?.v, kind === "lines");
      text.required = !!type.full;
      box.append(label(title, text));
      box.read = () => ({ k: kind === "str" ? "str" : "ind", c: [{ k: "text", v: text.value }] });
    } else if (kind === "int" || kind === "float") {
      const number = input();
      number.type = "number";
      if (initial) number.value = initial.v || "";
      number.step = kind === "int" ? "1" : "any";
      number.required = true;
      for (const bound of ["min", "max"]) if (type[bound] != null) number[bound] = type[bound];
      box.append(label(title, number));
      box.read = () => ({ k: kind === "int" ? "int" : "raw", v: number.value });
    } else if (kind === "package") {
      const pkg = input(initial?.source);
      pkg.placeholder = "Search packages or enter pkgs.…";
      box.append(label("Package", pkg));
      references(pkg, box, name => { pkg.value = name; pkg.focus(); });
      box.read = () => ({ k: "raw", v: pkg.value });
    } else {
      const source = input(initial?.source, kind !== "path");
      source.placeholder = kind === "path" ? "./file.nix" : "Enter Nix, or switch to Blocks";
      box.append(label(title + " · Nix", source));
      box.read = () => ({ k: "raw", v: source.value });
    }
    return box;
  }

  // Keep the syntax nodes, comments and order returned by Blood. Only
  // explicitly edited fields change when someone opens an existing tree.
  function blocks(tree) {
    const root = el("div", "", "opt-blocks");
    const titles = {
      if: ["When", "Then", "Otherwise"], let: ["Local names", "Result"], with: ["Scope", "Result"],
      assert: ["Condition", "Result"], op: ["Left", "Right"], select: ["From", "Property", "Fallback"],
      has: ["From", "Property"], bind: ["Property", "Value"], fn: ["Input", "Result"],
    };
    const labels = { name: "Name", text: "Text", dyn: "Computed name", attrs: "Path", binds: "Bindings",
      formals: "Arguments", formal: "Argument", bind: "Definition", note: "Comment", inherit: "Inherit" };
    const starter = () => ({ k: "raw", v: "" });
    function render(node, title, replace, remove) {
      const { k } = node;
      const box = el("fieldset", "", "opt-block");
      const heading = el("legend", title);
      box.append(heading);
      const add = (text, make) => button("+ " + text, () => {
        node.c ??= [];
        node.c.push(make());
        repaint();
      });
      if (replace) {
        const menu = select([["Change type…", ""], ...palette.map(({ label }, i) => [label, String(i)])]);
        menu.setAttribute("aria-label", "Change " + title);
        menu.onchange = () => {
          if (menu.value === "") return;
          const next = structuredClone(palette[Number(menu.value)].node);
          if (node.n) next.n = node.n;
          replace(next);
          repaint();
        };
        const kind = palette.find(t => t.node.k === k && (k !== "var" || t.node.v === node.v))?.label;
        box.append(row(el("strong", kind || (k === "var" ? "Name" : k)), menu));
      }
      if (node.n) {
        const comment = input(node.n, true);
        comment.oninput = () => node.n = comment.value;
        box.append(label("Comment", comment));
      }
      const children = node.c || [];
      if (["name","text","note","int","float","var","spath","op","fn","formal","raw"].includes(k)) {
        const value = k === "op" ? select(["+","-","*","/","++","//","==","!=","<",">","<=",">=","&&","||","->","|>","<|"])
          : input(node.v || "", ["text", "note", "raw"].includes(k));
        value.value = node.v || "";
        value.setAttribute("aria-label", k === "fn" ? "Argument name" : labels[k] || title);
        value.oninput = () => node.v = value.value;
        box.append(value);
      }
      children.forEach((child, i) => {
        const fixed = Boolean(labels[child.k]);
        const caption = k === "fn" && children.length === 1 ? "Result" : titles[k]?.[i] || labels[child.k]
          || (k === "call" && i === 0 ? "Function" : "Value " + (i + 1));
        const repeat = ["set","list","binds","attrs","formals","str","ind","path","inherit"].includes(k) ||
          (k === "call" && i > 0) || (k === "select" && i === 2) || k === "formal";
        box.append(render(child, caption, fixed ? null : value => { children[i] = value; },
          repeat ? () => { children.splice(i, 1); repaint(); } : null));
      });
      const actions = row();
      if (k === "set" || k === "binds") {
        actions.append(add("Property", () => ({ k: "bind", c: [{ k: "attrs", c: [{ k: "name" }] }, starter()] })),
          add("Inherit", () => ({ k: "inherit", c: [{ k: "name" }] })));
      }
      if (k === "attrs" || k === "inherit") actions.append(add("Name", () => ({ k: "name" })));
      if (k === "attrs") actions.append(add("Computed name", () => ({ k: "dyn", c: [starter()] })));
      if (k === "list" || k === "call") actions.append(add(k === "list" ? "Item" : "Argument", starter));
      if (k === "formals") actions.append(add("Argument", () => ({ k: "formal" })));
      if (k === "formal" && !children.length) actions.append(add("Default", starter));
      if (k === "select" && children.length === 2) actions.append(add("Fallback", starter));
      if (["str","ind","path"].includes(k)) actions.append(add("Text", () => ({ k: "text" })), add("Expression", starter));
      if (remove) actions.append(button("Remove", remove));
      if (actions.childElementCount) box.append(actions);
      return box;
    }
    function repaint() {
      const top = window.scrollY;
      root.replaceChildren(render(tree, "Value", next => { tree = next; }));
      changed();
      window.scrollTo(0, top);
    }
    root.append(render(tree, "Value", next => { tree = next; }));
    root.read = () => tree;
    return root;
  }
  return { el, button, label, input, select, row, field, blocks, references };
}
