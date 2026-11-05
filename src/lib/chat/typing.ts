import { useSyncExternalStore } from "react";

type Entry = { userName: string; expires: number };
const store = new Map<string, Map<string, Entry>>();
const listeners = new Set<() => void>();
const TTL_MS = 5000;
let snapshotVersion = 0;
const EMPTY: string[] = [];
const cache = new Map<string, { v: number; names: string[] }>();

function emit() {
  snapshotVersion++;
  listeners.forEach((l) => l());
}

export function noteTyping(e: { conversationId: string; userId: string; userName: string }) {
  const m = store.get(e.conversationId) ?? new Map<string, Entry>();
  m.set(e.userId, { userName: e.userName, expires: Date.now() + TTL_MS });
  store.set(e.conversationId, m);
  emit();
  setTimeout(() => {
    const cur = store.get(e.conversationId);
    const en = cur?.get(e.userId);
    if (cur && en && en.expires <= Date.now()) {
      cur.delete(e.userId);
      emit();
    }
  }, TTL_MS + 50);
}

export function clearTyping(conversationId: string, userId: string) {
  if (store.get(conversationId)?.delete(userId)) emit();
}

function namesFor(conversationId: string): string[] {
  const hit = cache.get(conversationId);
  if (hit && hit.v === snapshotVersion) return hit.names;
  const now = Date.now();
  const names = [...(store.get(conversationId)?.values() ?? [])]
    .filter((e) => e.expires > now)
    .map((e) => e.userName);
  const result = names.length ? names : EMPTY;
  cache.set(conversationId, { v: snapshotVersion, names: result });
  return result;
}

/** Names of colleagues currently typing in a conversation. */
export function useTypingUsers(conversationId: string): string[] {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    () => namesFor(conversationId),
    () => EMPTY
  );
}
