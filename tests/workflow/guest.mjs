// Reconnect to the same process, including after a long guest operation.
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

export async function guest(session, compute, out, api, managed) {
  const wait = async name => {
    for (let i = 0; i < 6000; i++) {
      if (existsSync(out + "/io/" + name)) return;
      await delay(100);
    }
    throw new Error("Guest did not reach " + name);
  };
  await session("candidate", ["--allow-plan", "--trust-evaluation", "--allow-build"], async (page, _, connect, closeChecked) => {
    await compute(page, "build", "built", "lab");
    await closeChecked();
    await wait("prepared");
    page = await connect();
    const machine = "lab";
    const review = await api(page, "switch", {machine, action:"status", digest:""});
    if (!review.confirm || review.machine !== machine || String(review.proposed) !== "2") throw new Error("Unexpected guest review");
    const queued = await api(page, "switch", {machine, action:"approve", digest:review.digest});
    if (queued.code !== "queued") throw new Error("Switch approval rejected");
    await closeChecked();
    await wait("failed");
    page = await connect();
    await managed(page,machine);
    await page.locator('#op-recovery[data-code="eligible"]').waitFor();
    for (const [action, expected] of [["preview","preview"], ["cancel","cancelled"],
      ["preview","preview"], ["request","requested"]]) {
      if (action === "request") await page.locator("#op-recovery-accept").check();
      await page.locator("#op-recovery-"+action).click();
      await page.locator('#op-recovery[data-code="'+expected+'"]').waitFor();
    }
    await closeChecked();
    await wait("restored");
    page = await connect();
    await managed(page,machine);
    await page.locator('#op-recovery:is([data-code="restored"],[data-code="historical"])').waitFor();
  });
}
