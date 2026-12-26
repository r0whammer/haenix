// Reconnect to the same process, including after a long guest operation.
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

export async function guest(session, compute, out) {
  const wait = async name => {
    for (let i = 0; i < 6000; i++) {
      if (existsSync(out + "/io/" + name)) return;
      await delay(100);
    }
    throw new Error("Guest did not reach " + name);
  };
  await session("candidate", ["--allow-plan", "--trust-evaluation", "--allow-build"], async (page, click, connect) => {
    await compute(page, "build", "built");
    await page.close();
    await wait("prepared");
    page = await connect();
    const queued = page.waitForResponse(r => r.url().endsWith("/api/switch") &&
      r.request().headers()["x-haenix-switch"]?.includes('"approve"'));
    await click("Approve switch of lab to #2");
    if ((await (await queued).json()).code !== "queued") throw new Error("Switch approval rejected");
    await page.close();
    await wait("failed");
    page = await connect();
    await click("Preview rollback");
    await click("Cancel recovery");
    await click("Preview rollback");
    const requested = page.waitForResponse(r => r.url().endsWith("/api/recovery") &&
      r.request().headers()["x-haenix-recovery"]?.includes('"request"'));
    await click("Request rollback approval");
    if ((await (await requested).json()).code !== "requested") throw new Error("Recovery request rejected");
    await page.close();
    await wait("restored");
    page = await connect();
    // The driver exits once the last observation is delivered. Its five-second
    // freshness window may expire during reconnect on an emulated machine.
    await page.locator("#recovery-panel [role=status]").filter({
      hasText:/System restored|Rollback was verified earlier/,
    }).waitFor();
  });
}
