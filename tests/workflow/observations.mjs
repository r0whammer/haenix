// Collect DOM evidence from the same verified inspection as the process sample.
export async function observeMachines(panel, tab, seen, phase = "verified") {
  if (phase === "stale") {
    for (const name of ["services", "network"]) {
      await tab(name);
      await panel.locator(".machine-stale").waitFor();
      await panel.locator(".machine-observations tbody tr").first().waitFor();
    }
    return;
  }
  const rows = panel.locator(".machine-observations tbody tr:visible");
  const cells = () => rows.evaluateAll(list => list.map(row => [...row.cells].map(cell => cell.textContent)));
  const filter = panel.locator("[name=sample-filter]");
  await tab("services");
  seen.observedUnits = await cells();
  seen.observedTime = await panel.locator(".machine-stamp").innerText();
  await filter.fill("Failed");
  seen.filteredUnits = await cells();
  await panel.locator("[data-machine-tab=services]").press("ArrowRight");
  await panel.locator("[data-machine-tab=network][aria-pressed=true]").waitFor();
  seen.observedSockets = await cells();
  seen.listenerHint = await panel.locator(".machine-note").innerText();
  seen.partialSockets = await panel.locator(".machine-partial").isVisible();
  await filter.fill("8096");
  seen.filteredSockets = await cells();
  await tab("overview");
}
