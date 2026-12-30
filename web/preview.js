// Loaded in the same scope as the session owner. Only typed edits cross the wire.
async function editorRequest(machine, changes, signal) {
  const edits = Object.entries(changes).map(([path, value]) => ({ path, value }));
  const response = await fetch("/api/preview", {
    method: "POST", mode: "same-origin", redirect: "error",
    credentials: "omit", cache: "no-store",
    headers: {
      Authorization: "Bearer " + session,
      "X-Haenix-Preview": JSON.stringify({ machine, changes: edits }),
    },
    signal: AbortSignal.any([signal, AbortSignal.timeout(180000)]),
  });
  if (response.status === 409 && edits.length) {
    window.dispatchEvent(new CustomEvent("haenix-invalidate", { detail: { machine } }));
  }
  if (response.status === 400 && edits.length && response.headers.get("content-type") === "application/json") {
    return { loginError: await response.json(), diagnostics: [], digest: null, diff: "" };
  }
  if (!response.ok) throw new Error("Preview unavailable. Reopen the workspace and try again.");
  const data = await response.json();
  if (!signal.aborted && !edits.length && Array.isArray(data.fields)) {
    const { fields, inspector, diagnostics } = data;
    window.dispatchEvent(new CustomEvent("haenix-settings", {
      detail: { machine, fields, inspector, diagnostics },
    }));
  }
  return data;
}

async function reviewRequest(action, machine, changes, approval, signal) {
  const edits = Object.entries(changes).map(([path, value]) => ({ path, value }));
  const request = JSON.stringify({ machine, changes: edits });
  const response = await fetch("/api/review", {
    method: "POST", mode: "same-origin", redirect: "error", credentials: "omit", cache: "no-store",
    headers: { Authorization: "Bearer " + session,
      "X-Haenix-Review": JSON.stringify({ action, request, approval }) },
    signal: nativeHost && action !== "review" ? undefined :
      AbortSignal.any([signal, AbortSignal.timeout(30000)]),
  });
  if (!response.ok) throw new Error("Review unavailable");
  return response.json();
}
