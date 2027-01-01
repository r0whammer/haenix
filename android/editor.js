// WebAssembly buffer interop. A worker keeps catalog reads off the UI thread.
let wasm, packages, options, output;
const capacity = 8 * 1024 * 1024;
const encoder = new TextEncoder(), decoder = new TextDecoder("utf-8", {fatal:true});
function allocate(bytes) {
  const address = wasm.blood_alloc(bytes.length || 1, 16) >>> 0;
  if (!address) throw new Error("Allocation failed");
  new Uint8Array(wasm.memory.buffer, address, bytes.length).set(bytes);
  return [address, bytes.length];
}
export function invoke(data) {
  const inputs = [];
  try {
    if (data.module) {
      wasm = new WebAssembly.Instance(data.module).exports;
      wasm.__wasm_call_ctors?.();
      packages = allocate(data.packages);
      options = allocate(data.options);
      output = wasm.blood_alloc(capacity, 16) >>> 0;
      if (!output) throw new Error("Allocation failed");
      return true;
    }
    for (const text of [data.saved, data.draft, data.raw]) inputs.push(allocate(encoder.encode(text)));
    const size = wasm.editor(...inputs.flat(), ...packages, ...options, output, capacity);
    if (!size) throw new Error("No reply");
    // Allocations during the call may have grown memory and detached old views.
    return JSON.parse(decoder.decode(new Uint8Array(wasm.memory.buffer, output, size)));
  } finally {
    for (const [address, size] of inputs) wasm.blood_free(address, size || 1);
  }
}

if (typeof document === "undefined") self.onmessage = ({data}) => {
  try { postMessage(invoke(data)); }
  catch { postMessage(null); }
};
