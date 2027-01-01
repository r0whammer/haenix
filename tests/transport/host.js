// Browser-only harness for the actual freestanding workspace module.
const result = document.querySelector("output");
function check(condition) {
  if (!condition) throw new Error("Browser boundary check failed");
}

try {
  const module = await WebAssembly.compileStreaming(fetch("/app.wasm"));
  check(WebAssembly.Module.imports(module).length === 0);
  const { label_byte, memory } = new WebAssembly.Instance(module).exports;
  const initial = memory?.buffer.byteLength;
  const encoder = new TextEncoder();
  function transfer(bytes) {
    let state = 0;
    for (const byte of bytes) {
      state = label_byte(state, byte);
      if (!state) return false;
    }
    return state > 0 && state <= 255;
  }

  const full = encoder.encode("界".repeat(81) + "🌱".repeat(3));
  check(full.length === 255 && transfer(full));
  check(!transfer([...full, 65]) && !transfer(full.subarray(0, 254)));
  check(!transfer([0xc0, 0x80]) && !transfer([0xed, 0xa0, 0x80]));
  check(!transfer([0]) && !transfer([]));
  const button = document.querySelector("button");
  let count = 0;
  button.addEventListener("click", () => {
    const bytes = encoder.encode("café🌱");
    const ok = transfer(bytes);
    bytes.fill(0);
    if (ok && !transfer(bytes) && transfer(full)) count++;
  });
  for (let i = 0; i < 1000; i++) button.click();
  check(count === 1000 && memory?.buffer.byteLength === initial);
  check(typeof process === "undefined" && typeof require === "undefined");
  for (const path of ["/api/machines", "/api/apply", "/api/exec", "/flake.nix", "/machines/homelab/local.nix"]) {
    const response = await fetch(path, { method: "POST" });
    check(response.status === 403 && !response.headers.has("Access-Control-Allow-Origin"));
  }
  result.textContent = "Passed 1000 browser events";
} catch (error) {
  result.textContent = "Failed";
  throw error;
}
