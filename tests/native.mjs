// Host-side checks for a freshly scaffolded, single-machine project.
import assert from "node:assert/strict";
import { lstatSync, readdirSync, readFileSync } from "node:fs";

function paths(machine) {
  return ["flake.lock", "flake.nix", "machines/" + machine + "/generated.nix", "machines/" + machine + "/local.nix"];
}

export async function checkSetup(page, root, machine) {
  await page.locator("#setup-trust").waitFor();
  assert.deepEqual((await page.locator("#setup li").allTextContents()).sort(), paths(machine));
  assert.deepEqual(readdirSync(root), []);
}

export function readProject(root, machine) {
  const files = readdirSync(root, { recursive: true }).filter(path => !lstatSync(root + "/" + path).isDirectory()).sort();
  assert.deepEqual(files, paths(machine));
  const [lock, flake, generated, local] = files.map(path => readFileSync(root + "/" + path, "utf8"));
  return { lock, flake, generated, local };
}
