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
  if (!response.ok) throw new Error("Preview unavailable. Check the selection and reconnect.");
  return response.json();
}

async function reviewRequest(action, machine, changes, approval, signal) {
  const edits = Object.entries(changes).map(([path, value]) => ({ path, value }));
  const request = JSON.stringify({ machine, changes: edits });
  const response = await fetch("/api/review", {
    method: "POST", mode: "same-origin", redirect: "error", credentials: "omit", cache: "no-store",
    headers: { Authorization: "Bearer " + session,
      "X-Haenix-Review": JSON.stringify({ action, request, approval }) },
    signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
  });
  if (!response.ok) throw new Error("Review unavailable");
  const result = await response.json();
  if (result.code === "stale") window.dispatchEvent(new CustomEvent("haenix-invalidate", { detail: { machine } }));
  return result;
}
