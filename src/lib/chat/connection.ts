/* eslint-disable @typescript-eslint/no-explicit-any */
import type { HubConnection } from "@microsoft/signalr";

// Module-level handle on the shared /hubs/messaging connection (created by
// RealtimeProvider) so chat components can invoke hub methods
// (JoinConversation / Typing / Call*) without prop drilling.
let connection: HubConnection | null = null;
let desiredConversation: string | null = null;
let joinedConversation: string | null = null;
const readyListeners = new Set<() => void>();

function isConnected() {
  return connection?.state === "Connected";
}

async function syncJoin() {
  if (!isConnected() || !connection) return;
  const want = desiredConversation;
  if (joinedConversation && joinedConversation !== want) {
    const prev = joinedConversation;
    joinedConversation = null;
    await connection.invoke("LeaveConversation", prev).catch(() => undefined);
  }
  if (want && joinedConversation !== want) {
    const ok = await connection.invoke<boolean>("JoinConversation", want).catch(() => false);
    joinedConversation = ok ? want : null;
  }
}

type Sub = { event: string; fn: (...args: any[]) => void };
const subs = new Set<Sub>();

/** Called by RealtimeProvider once the connection object exists. */
export function setChatConnection(c: HubConnection | null) {
  connection = c;
  if (!c) joinedConversation = null;
  else subs.forEach((sub) => c.on(sub.event, sub.fn));
}

/** Subscribe to a hub event; works before or after the connection is created. */
export function subscribeHub(event: string, fn: (...args: any[]) => void): () => void {
  const sub = { event, fn };
  subs.add(sub);
  connection?.on(event, fn);
  return () => {
    subs.delete(sub);
    connection?.off(event, fn);
  };
}

export function notifyChatConnectionReady() {
  // Reconnects drop group membership: join again.
  joinedConversation = null;
  void syncJoin();
  readyListeners.forEach((l) => l());
}

export function onChatConnectionReady(l: () => void) {
  readyListeners.add(l);
  return () => {
    readyListeners.delete(l);
  };
}

/** Open chat: needed server-side for Typing / ReadReceipt events. */
export function joinChatConversation(id: string | null) {
  desiredConversation = id;
  void syncJoin();
}

export async function invokeHub<T = void>(method: string, ...args: unknown[]): Promise<T | undefined> {
  if (!isConnected() || !connection) return undefined;
  return connection.invoke<T>(method, ...args);
}

export function getChatConnection() {
  return connection;
}
