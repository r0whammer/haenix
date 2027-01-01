// Local WebView host. The application package has no network transport,
// session token or path to the desktop service.
const byId = id => document.getElementById(id);
const nativeHost = false;
const session = true;
const storageKey = "haenix.nix";
const status = byId("status");

async function startEditor(assets) {
  let worker;
  try {
    worker = new Worker("/editor.js", {type:"module"});
    const exchange = message => new Promise((resolve, reject) => {
      worker.onmessage = ({data}) => data ? resolve(data) : reject(new Error("Editor failure"));
      worker.onerror = worker.onmessageerror = reject;
      worker.postMessage(message);
    });
    await exchange(assets);
    return exchange;
  } catch {
    // Some WebViews intercept document fetches but cannot start a worker
    // from an intercepted HTTPS URL. Use the identical local module inline.
    worker?.terminate();
    const {invoke} = await import("/editor.js");
    invoke(assets);
    return invoke;
  }
}

async function openLibrary() {
  if (!CSS.supports("color", "light-dark(black, white)")) throw new Error("WebView");
  const bytes = async path => {
    const response = await fetch(path);
    if (!response.ok) throw new Error("Missing catalog");
    return new Uint8Array(await response.arrayBuffer());
  };
  const [module, packages, options] = await Promise.all([
    WebAssembly.compileStreaming(fetch("/editor.wasm")), bytes("/packages.bin"), bytes("/options.bin")
  ]);
  const exchange = await startEditor({module, packages, options});

  // Send requests in order, including searches that overlap a button press.
  // Only advance the continuation after a successful storage write.
  let draft = "", queue = Promise.resolve();
  async function send(request) {
    const saved = localStorage.getItem(storageKey) ?? "";
    const [result, next] = await exchange({saved, draft, raw:JSON.stringify(request)});
    if (result.saved) {
      if ((localStorage.getItem(storageKey) ?? "") !== saved) return {error:"stale"};
      try { localStorage.setItem(storageKey, result.source); }
      catch { return {error:"storage"}; }
    }
    if (next !== null) draft = next;
    return result;
  }
  byId("composer").hidden = false;
  await connectComposer({project:"This device"}, request => {
    const result = queue.then(() => send(request));
    queue = result.catch(() => {});
    return result;
  });
  status.textContent = "";
}

// The shared composer is appended before this module finishes evaluating.
document.addEventListener("DOMContentLoaded", () => openLibrary().catch(() => {
  byId("composer").hidden = true;
  status.textContent = "Could not open the on-device library. Your saved file was left in place. Check Android System WebView and available storage, then reopen Haenix.";
}));
