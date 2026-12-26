import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const module = new WebAssembly.Module(readFileSync(process.argv[2]));
assert.deepEqual(WebAssembly.Module.imports(module), []);
const { valid_port } = new WebAssembly.Instance(module).exports;
for (const [port, expected] of [[0, 0], [1, 1], [443, 1], [65535, 1], [65536, 0], [-1, 0]]) {
  assert.equal(valid_port(port), expected, `port ${port}`);
}
