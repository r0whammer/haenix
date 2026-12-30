// Reconnect to the same process, including after a long guest operation.
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

export async function guest(session, compute, out, api) {
  const wait = async name => {
    for (let i = 0; i < 6000; i++) {
      if (existsSync(out + "/io/" + name)) return;
      await delay(100);
    }
    throw new Error("Guest did not reach " + name);
  };
  await session("candidate", ["--allow-plan", "--trust-evaluation", "--allow-build"], async (page, _, connect) => {
    await compute(page, "build", "built", "lab");
    await page.close();
    await wait("prepared");
    page = await connect();
    const machine = "lab";
    const review = await api(page, "switch", {machine, action:"status", digest:""});
    if (!review.confirm || review.machine !== machine || String(review.proposed) !== "2") throw new Error("Unexpected guest review");
    const queued = await api(page, "switch", {machine, action:"approve", digest:review.digest});
    if (queued.code !== "queued") throw new Error("Switch approval rejected");
    await page.close();
    await wait("failed");
    page = await connect();
    let selection = {};
    async function recover(action) {
      const {operation = "", generation = "", ticket = ""} = action === "read" ? {} : selection;
      selection = await api(page, "recovery", {machine, action, operation, generation, ticket});
      return selection.code;
    }
    for (const [action, expected] of [["read","eligible"], ["preview","preview"], ["cancel","cancelled"],
      ["preview","preview"], ["request","requested"]]) {
      if (await recover(action) !== expected) throw new Error("Unexpected recovery response to " + action);
    }
    await page.close();
    await wait("restored");
    page = await connect();
    if (!["restored","historical"].includes(await recover("read"))) throw new Error("Recovery unverified");
  });
}
