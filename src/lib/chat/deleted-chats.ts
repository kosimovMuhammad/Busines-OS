// "This chat was deleted" signal (our own delete or a colleague's ConversationDeleted event), so the page can
// close the chat if it is open - without refetching it, which would only answer 404.
type Listener = (conversationId: string) => void;

const listeners = new Set<Listener>();

export function notifyChatDeleted(conversationId: string) {
  for (const listener of listeners) listener(conversationId);
}

export function onChatDeleted(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
