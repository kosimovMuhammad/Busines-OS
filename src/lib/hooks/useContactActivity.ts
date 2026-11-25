"use client";

import { useMemo } from "react";
import { useGetDealsQuery } from "@/lib/api/deals.api";
import { useGetConversationsQuery } from "@/lib/api/conversations.api";
import type { ChatChannel } from "@/lib/chat/types";

export type ContactActivity = {
  /** Channels the contact has conversations in, most recently used first. */
  channels: ChatChannel[];
  /** The newest chat on each of those channels (same order), to open it from anywhere. */
  chats: { channel: ChatChannel; id: string }[];
  lastAt: string | null;
  lastChannel: ChatChannel | null;
  openDeals: number;
  openDealsValue: number;
  currency: string | null;
};

const EMPTY: ContactActivity = {
  channels: [],
  chats: [],
  lastAt: null,
  lastChannel: null,
  openDeals: 0,
  openDealsValue: 0,
  currency: null,
};

// The contacts list endpoint carries no deal or conversation data, so both columns are derived from the
// two lists the app already caches (deals, and the first page of conversations).
export function useContactActivity() {
  const { data: deals } = useGetDealsQuery();
  const { data: conversations } = useGetConversationsQuery({ limit: 100 });

  const byContact = useMemo(() => {
    const map = new Map<string, ContactActivity>();
    const get = (id: string) => {
      let v = map.get(id);
      if (!v) {
        v = { ...EMPTY, channels: [], chats: [] };
        map.set(id, v);
      }
      return v;
    };

    for (const d of deals ?? []) {
      if (!d.contactId || d.stage === "Won" || d.stage === "Lost") continue;
      const v = get(d.contactId);
      v.openDeals += 1;
      v.openDealsValue += d.value ?? 0;
      v.currency ??= d.currency;
    }

    const items = [...(conversations?.items ?? [])].sort(
      (a, b) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? "")
    );
    for (const c of items) {
      if (!c.contactId) continue;
      const v = get(c.contactId);
      if (!v.channels.includes(c.channel)) {
        v.channels.push(c.channel);
        v.chats.push({ channel: c.channel, id: c.id });
      }
      if (c.lastMessageAt && (!v.lastAt || c.lastMessageAt > v.lastAt)) {
        v.lastAt = c.lastMessageAt;
        v.lastChannel = c.channel;
      }
    }
    return map;
  }, [deals, conversations]);

  return (contactId: string): ContactActivity => byContact.get(contactId) ?? EMPTY;
}
