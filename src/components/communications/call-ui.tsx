"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from "lucide-react";
import { useCall } from "@/lib/calls/call-store";
import { useGetUsersQuery } from "@/lib/api/users.api";
import { useAppSelector } from "@/store/hooks";
import { selectUserId } from "@/store/authSelectors";
import { formatDuration } from "@/lib/chat/format";
import { useOutsideClick } from "@/hooks/use-outside-click";
import { ChatAvatar } from "./chat-avatar";
import { cn } from "@/lib/utils";

// ---------- Header button: pick a colleague to call (internal calls only) ----------

export function CallButton() {
  const t = useTranslations("chat.calls");
  const call = useCall();
  const myId = useAppSelector(selectUserId);
  const { data: users } = useGetUsersQuery();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutsideClick(ref, open, () => setOpen(false));

  if (!call) return null;
  const colleagues = (users ?? []).filter((u) => u.id !== myId && u.status === "Active");
  if (!colleagues.length) return null;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={t("call")}
        aria-expanded={open}
        data-testid="call-button"
        disabled={call.state.phase !== "idle"}
        onClick={() => setOpen((v) => !v)}
        className="flex size-9 items-center justify-center rounded-full text-text-secondary hover:bg-surface-elevated disabled:opacity-40"
      >
        <Phone className="size-[18px]" />
      </button>
      {open && (
        <div className="absolute top-full right-0 z-30 mt-1 w-64 overflow-hidden rounded-xl border border-border-subtle bg-surface py-1 shadow-2xl">
          <p className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-text-tertiary uppercase">
            {t("callColleague")}
          </p>
          <div className="max-h-64 overflow-y-auto">
            {colleagues.map((u) => (
              <div key={u.id} className="flex items-center gap-2 px-3 py-1.5 hover:bg-surface-elevated">
                <ChatAvatar name={u.name} src={u.avatarUrl} size={28} />
                <span className="min-w-0 flex-1 truncate text-sm">{u.name}</span>
                <button
                  type="button"
                  aria-label={t("voice")}
                  data-testid={`call-voice-${u.id}`}
                  onClick={() => {
                    setOpen(false);
                    void call.startCall(u.id, u.name, false);
                  }}
                  className="flex size-8 items-center justify-center rounded-full bg-surface-elevated hover:bg-border-subtle"
                >
                  <Phone className="size-4" />
                </button>
                <button
                  type="button"
                  aria-label={t("video")}
                  onClick={() => {
                    setOpen(false);
                    void call.startCall(u.id, u.name, true);
                  }}
                  className="flex size-8 items-center justify-center rounded-full bg-surface-elevated hover:bg-border-subtle"
                >
                  <Video className="size-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Incoming / outgoing / in-call screens ----------

function useTimer(startedAt: number | null) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!startedAt) return;
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [startedAt]);
  return startedAt && now ? Math.max(0, Math.round((now - startedAt) / 1000)) : 0;
}

export function CallOverlay() {
  const t = useTranslations("chat.calls");
  const call = useCall();
  const localRef = useRef<HTMLVideoElement>(null);
  const remoteRef = useRef<HTMLVideoElement>(null);
  const seconds = useTimer(call?.state.startedAt ?? null);

  const s = call?.state;
  useEffect(() => {
    if (localRef.current && s?.localStream) localRef.current.srcObject = s.localStream;
  }, [s?.localStream, s?.phase]);
  useEffect(() => {
    if (remoteRef.current && s?.remoteStream) remoteRef.current.srcObject = s.remoteStream;
  }, [s?.remoteStream, s?.phase]);

  if (!call || !s || s.phase === "idle") return null;
  const inCall = s.phase === "connecting" || s.phase === "active";
  const status =
    s.phase === "incoming"
      ? t(s.video ? "incomingVideo" : "incomingVoice")
      : s.phase === "outgoing"
        ? t("calling")
        : s.phase === "connecting"
          ? t("connecting")
          : formatDuration(seconds);

  return (
    <div
      role="dialog"
      aria-label={t("title")}
      data-testid="call-overlay"
      data-phase={s.phase}
      className={cn(
        "fixed z-[110] overflow-hidden bg-[#10131c] text-white shadow-2xl ring-1 ring-white/10",
        s.video && inCall
          ? "inset-0 md:inset-auto md:right-6 md:bottom-6 md:h-[480px] md:w-[360px] md:rounded-2xl"
          : "right-4 bottom-4 w-[calc(100vw-2rem)] max-w-[340px] rounded-2xl"
      )}
    >
      {/* Remote media: video element also plays audio for voice calls. */}
      <video ref={remoteRef} autoPlay playsInline className={cn(s.video && inCall ? "absolute inset-0 size-full object-cover" : "hidden")} />
      {s.video && s.localStream && (
        <video
          ref={localRef}
          autoPlay
          playsInline
          muted
          className="absolute top-3 right-3 z-10 h-28 w-20 rounded-lg bg-black object-cover ring-1 ring-white/20"
        />
      )}

      <div className={cn("relative z-10 flex flex-col items-center gap-3 p-6", s.video && inCall && "h-full justify-between bg-gradient-to-t from-black/70 via-transparent to-black/40")}>
        <div className="flex flex-col items-center gap-2 pt-2">
          <ChatAvatar name={s.peerName} size={s.video && inCall ? 56 : 72} />
          <div className="text-base font-semibold" data-testid="call-peer">{s.peerName}</div>
          <div className="text-sm text-white/70" data-testid="call-status">{status}</div>
        </div>

        <div className="flex items-center gap-4 pb-1">
          {s.phase === "incoming" ? (
            <>
              <button type="button" aria-label={t("reject")} data-testid="call-reject" onClick={call.reject} className="flex size-14 items-center justify-center rounded-full bg-red-500 hover:bg-red-600">
                <PhoneOff className="size-6" />
              </button>
              <button type="button" aria-label={t("accept")} data-testid="call-accept" onClick={() => void call.accept()} className="flex size-14 animate-pulse items-center justify-center rounded-full bg-green-500 hover:bg-green-600">
                <Phone className="size-6" />
              </button>
            </>
          ) : (
            <>
              <button type="button" aria-label={t("mute")} aria-pressed={s.muted} data-testid="call-mute" onClick={call.toggleMute} className={cn("flex size-12 items-center justify-center rounded-full", s.muted ? "bg-white text-black" : "bg-white/15 hover:bg-white/25")}>
                {s.muted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
              </button>
              {s.video && (
                <button type="button" aria-label={t("camera")} aria-pressed={s.cameraOff} onClick={call.toggleCamera} className={cn("flex size-12 items-center justify-center rounded-full", s.cameraOff ? "bg-white text-black" : "bg-white/15 hover:bg-white/25")}>
                  {s.cameraOff ? <VideoOff className="size-5" /> : <Video className="size-5" />}
                </button>
              )}
              <button type="button" aria-label={t("end")} data-testid="call-end" onClick={call.end} className="flex size-14 items-center justify-center rounded-full bg-red-500 hover:bg-red-600">
                <PhoneOff className="size-6" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
