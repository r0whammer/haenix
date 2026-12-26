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
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  if (!response.ok) throw new Error("Preview unavailable. Check the selection and reconnect.");
  return response.json();
}
