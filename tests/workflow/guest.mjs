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
    await wait("prepared");
    await connect();
    await click("Approve switch of lab to #2");
    await wait("failed");
    await connect();
    await click("Preview rollback");
    await click("Cancel recovery");
    await click("Preview rollback");
    await click("Request rollback approval");
    await wait("restored");
    await click("Refresh recovery");
    await page.locator("#recovery-panel").getByText(/System restored/).waitFor();
  });
}
