import { openDB } from "idb";
import { createClient } from "@supabase/supabase-js";

export const url = "https://zlauzlopijuqaykgcqww.supabase.co";
export const supa = createClient(
  url,
  "sb_publishable_CAgvKL7025BcWKbqg6PYYA_k11LUyCd",
  { auth: { storageKey: "chachoux-session" } },
);
export async function call(uid, action, args = {}) {
  const { data, error } = await supa
    .rpc("chachoux", { action, arg: { ...args, uid } })
    .abortSignal(AbortSignal.timeout(15000));
  if (error) throw error;
  return data;
}

const db = openDB("chachoux", 1, {
  upgrade(d) {
    d.createObjectStore("vault");
  },
});
const encoder = new TextEncoder();
export async function transaction(uid, modify) {
  return navigator.locks.request("carnet:" + uid, async () => {
    const storage = await db;
    const record = await storage.get("vault", uid);
    const key =
      record?.key ??
      (await crypto.subtle.generateKey(
        { name: "AES-GCM", length: 256 },
        false,
        ["encrypt", "decrypt"],
      ));
    const params = { name: "AES-GCM", additionalData: encoder.encode(uid) };
    const state = record
      ? JSON.parse(
          new TextDecoder().decode(
            await crypto.subtle.decrypt(
              { ...params, iv: record.iv },
              key,
              record.data,
            ),
          ),
        )
      : { queue: [] };
    if (modify) {
      if (modify(state) === "purge") {
        await storage.delete("vault", uid);
        return { queue: [] };
      }
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const data = await crypto.subtle.encrypt(
        { ...params, iv },
        key,
        encoder.encode(JSON.stringify(state)),
      );
      await storage.put("vault", { key, data, iv }, uid);
    }
    return state;
  });
}

export function visible(state) {
  const map = new Map(state.remote.events.map((e) => [e.id, e]));
  for (const e of state.queue) {
    if (e.body) map.set(e.id, { ...e, pending: true, version: e.version + 1 });
    else map.delete(e.id);
  }
  return [...map.values()].sort(
    (a, b) => Date.parse(b.body.at) - Date.parse(a.body.at),
  );
}

export function enqueue(state, event, previousOperation) {
  const last = state.queue.findLast((e) => e.id === event.id);
  if (
    last &&
    (last.version + 1 !== event.version || last.operation !== previousOperation)
  )
    throw Error("changed");
  // An unsent change can be replaced locally. Once sent, its response
  // might have been lost, so keep its operation ID and append a correction.
  if (last && last.sent === false && !last.conflict) {
    state.queue.splice(state.queue.indexOf(last), 1);
    if (!last.version && !event.body) return;
    event = { ...event, version: last.version };
  }
  state.queue.push({ ...event, sent: false, operation: crypto.randomUUID() });
}

export function resolve(state, id, local) {
  const list = state.queue.filter((e) => e.id === id);
  const conflict = list[0]?.conflict;
  if (!conflict) throw Error("changed");
  state.queue = state.queue.filter((e) => e.id !== id);
  if (local)
    enqueue(state, {
      ...list.at(-1),
      version: conflict.version,
      conflict: undefined,
      failed: false,
      accepted: false,
    });
}

export async function sync(uid, commit, request = call) {
  // Only one tab can dispatch a given account’s queue at a time.
  return navigator.locks.request("dispatch:" + uid, () =>
    dispatch(uid, commit, request),
  );
}

async function dispatch(uid, commit, request) {
  const start = await transaction(uid);
  const { family, revision } = start.remote ?? {};
  const done = [],
    blocked = new Set();
  let failed = false;
  for (const e of start.queue) {
    if (e.accepted) {
      done.push(e.operation);
      continue;
    }
    if (e.conflict || blocked.has(e.id)) {
      blocked.add(e.id);
      continue;
    }
    const marked = await commit((s) => {
      const row = s.queue.find((q) => q.operation === e.operation);
      if (row) row.sent = true;
    });
    if (!marked.queue.some((q) => q.operation === e.operation)) continue;
    try {
      const result = await request(uid, "write", {
        family,
        id: e.id,
        operation: e.operation,
        version: e.version,
        body: e.body,
      });
      if (result === true) {
        // Persist acknowledgement before sending the next version. A failed
        // read must never cause older writes to be replayed as conflicts.
        await commit((s) => {
          const row = s.queue.find((q) => q.operation === e.operation);
          if (row) {
            row.accepted = true;
            row.failed = false;
          }
        });
        done.push(e.operation);
      } else if (result?.conflict) {
        blocked.add(e.id);
        await commit((s) => {
          const row = s.queue.find((q) => q.operation === e.operation);
          if (row) row.conflict = result.conflict;
        });
      } else throw Error("account");
    } catch (err) {
      if (!navigator.onLine) throw err;
      failed = true;
      blocked.add(e.id);
      await commit((s) => {
        const row = s.queue.find((q) => q.operation === e.operation);
        if (row) row.failed = true;
      });
    }
  }
  const fresh = await request(uid, "read", { family, revision });
  await commit((s) => {
    if (fresh === null || (fresh?.family && family && fresh.family !== family))
      return "purge";
    if (fresh !== true && (!s.remote || fresh.revision >= s.remote.revision))
      s.remote = fresh;
    s.queue = s.queue.filter((e) => !done.includes(e.operation));
  });
  return { joined: !!fresh, failed };
}
