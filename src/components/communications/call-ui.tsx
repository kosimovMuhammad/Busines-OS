"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  ChevronLeft,
  ChevronRight,
  Headphones,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  MonitorOff,
  MonitorUp,
  Phone,
  PhoneOff,
  Settings,
  Video,
  VideoOff,
  X,
} from "lucide-react";
import { useCall, type CallState } from "@/lib/calls/call-store";
import { formatDuration } from "@/lib/chat/format";
import { cn } from "@/lib/utils";
import { ChatAvatar } from "./chat-avatar";

const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "Business OS";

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

function RoundButton({
  label,
  testId,
  onClick,
  tone = "dark",
  size = 50,
  pressed,
  children,
}: {
  label: string;
  testId?: string;
  onClick: () => void;
  tone?: "dark" | "red" | "green";
  size?: number;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      data-testid={testId}
      aria-pressed={pressed}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      style={{ width: size, height: size }}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full text-white transition-colors",
        tone === "dark" && "bg-white/15 hover:bg-white/25",
        tone === "dark" && pressed && "bg-white text-black hover:bg-white/90",
        tone === "red" && "bg-[#f0262d] hover:bg-[#d81f26]",
        tone === "green" && "bg-[#22c55e] hover:bg-[#16a34a]"
      )}
    >
      {children}
    </button>
  );
}

const selectCls =
  "w-full rounded-lg border border-white/15 bg-neutral-900 px-2.5 py-2 text-sm text-white focus:ring-2 focus:ring-white/30 focus:outline-none";

function SettingsPanel({ onClose }: { onClose: () => void }) {
  const t = useTranslations("chat.calls");
  const call = useCall()!;
  const s = call.state;
  const canSink = typeof HTMLMediaElement !== "undefined" && "setSinkId" in HTMLMediaElement.prototype;
  return (
    <div
      data-testid="call-settings-panel"
      className="absolute top-14 right-4 z-30 w-72 space-y-3 rounded-[10px] bg-neutral-800/95 p-4 shadow-2xl ring-1 ring-white/10 backdrop-blur"
    >
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">{t("settings")}</p>
        <button type="button" aria-label={t("close")} onClick={onClose} className="text-white/70 hover:text-white">
          <X className="size-4" />
        </button>
      </div>
      <label className="block space-y-1 text-xs text-white/70">
        {t("microphone")}
        <select className={selectCls} value={s.micId ?? ""} onChange={(e) => void call.selectMic(e.target.value)}>
          {s.mics.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
      </label>
      {canSink && (
        <label className="block space-y-1 text-xs text-white/70">
          {t("speaker")}
          <select className={selectCls} value={s.speakerId ?? ""} onChange={(e) => call.selectSpeaker(e.target.value)}>
            {s.speakers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="block space-y-1 text-xs text-white/70">
        {t("cameraDevice")}
        <select className={selectCls} value={s.camId ?? ""} onChange={(e) => void call.selectCamera(e.target.value)}>
          {s.cams.length === 0 && <option value="">—</option>}
          {s.cams.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function statusText(s: CallState, seconds: number, t: ReturnType<typeof useTranslations>) {
  if (s.phase === "incoming") return t(s.video ? "incomingVideo" : "incomingVoice");
  if (s.phase === "outgoing") return t(s.callId ? "ringing" : "calling");
  if (s.phase === "connecting") return t("connecting");
  return formatDuration(seconds);
}

// Full-screen call (black, Messenger / Instagram style) and the draggable mini window.
export function CallOverlay() {
  const t = useTranslations("chat.calls");
  const call = useCall();
  const localRef = useRef<HTMLVideoElement>(null);
  const remoteRef = useRef<HTMLVideoElement>(null);
  const seconds = useTimer(call?.state.startedAt ?? null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pipOpen, setPipOpen] = useState(true);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<{ dx: number; dy: number; moved: boolean } | null>(null);

  const s = call?.state;
  const mini = !!s?.minimized && s.phase !== "incoming";
  const showRemote = !!s?.remoteVideo && (s.phase === "active" || s.phase === "connecting");
  const showLocal = !!s && (s.cameraOn || s.sharing) && !!s.localStream;

  useEffect(() => {
    const el = remoteRef.current;
    if (el && s?.remoteStream) {
      el.srcObject = s.remoteStream;
      void el.play().catch(() => undefined);
    }
  }, [s?.remoteStream, s?.phase, mini, showRemote]);
  useEffect(() => {
    if (localRef.current && s?.localStream) localRef.current.srcObject = s.localStream;
  }, [s?.localStream, showLocal, mini, pipOpen]);
  // Speaker choice (Chromium): route the remote audio to the selected output device.
  useEffect(() => {
    const el = remoteRef.current as (HTMLVideoElement & { setSinkId?: (id: string) => Promise<void> }) | null;
    if (el?.setSinkId && s?.speakerId) void el.setSinkId(s.speakerId).catch(() => undefined);
  }, [s?.speakerId, mini, s?.remoteStream]);

  if (!call || !s || s.phase === "idle") return null;

  const status = statusText(s, seconds, t);
  const incoming = s.phase === "incoming";

  const controls = (size: number, compact: boolean) => (
    <>
      {!compact && (
        <RoundButton
          label={t(s.sharing ? "stopShare" : "shareScreen")}
          testId="call-share"
          size={size}
          pressed={s.sharing}
          onClick={() => void call.toggleScreenShare()}
        >
          {s.sharing ? <MonitorOff className="size-5" /> : <MonitorUp className="size-5" />}
        </RoundButton>
      )}
      <RoundButton
        label={t(s.cameraOn ? "cameraOff" : "cameraOn")}
        testId="call-camera"
        size={size}
        onClick={() => void call.toggleCamera()}
      >
        {s.cameraOn ? <Video className="size-5" /> : <VideoOff className="size-5 opacity-70" />}
      </RoundButton>
      <RoundButton label={t(s.muted ? "micOn" : "micOff")} testId="call-mute" size={size} pressed={s.muted} onClick={call.toggleMute}>
        {s.muted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
      </RoundButton>
      <RoundButton label={t("end")} testId="call-end" size={size} tone="red" onClick={call.end}>
        {compact ? <PhoneOff className="size-5" /> : <Phone className="size-5 rotate-[135deg]" />}
      </RoundButton>
    </>
  );

  // ---------------- mini window ----------------
  if (mini) {
    const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if ((e.target as HTMLElement).closest("button")) return;
      const r = e.currentTarget.getBoundingClientRect();
      drag.current = { dx: e.clientX - r.left, dy: e.clientY - r.top, moved: false };
      e.currentTarget.setPointerCapture(e.pointerId);
    };
    const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
      const d = drag.current;
      if (!d) return;
      const r = e.currentTarget.getBoundingClientRect();
      const x = Math.min(Math.max(8, e.clientX - d.dx), window.innerWidth - r.width - 8);
      const y = Math.min(Math.max(8, e.clientY - d.dy), window.innerHeight - r.height - 8);
      if (Math.abs(x - r.left) + Math.abs(y - r.top) > 2) d.moved = true;
      setPos({ x, y });
    };
    const onUp = () => {
      const d = drag.current;
      drag.current = null;
      if (d && !d.moved) call.setMinimized(false); // a click (no drag) expands
    };
    return (
      <div
        role="dialog"
        aria-label={t("title")}
        data-testid="call-overlay"
        data-mode="mini"
        data-phase={s.phase}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        style={pos ? { left: pos.x, top: pos.y } : { right: 24, bottom: 24 }}
        className="fixed z-[110] w-[min(320px,calc(100vw-16px))] cursor-grab touch-none overflow-hidden rounded-[10px] bg-[#10131c] text-white shadow-2xl ring-1 ring-white/10 select-none active:cursor-grabbing"
      >
        <video ref={remoteRef} autoPlay playsInline className={cn(showRemote ? "absolute inset-0 size-full object-cover opacity-40" : "hidden")} />
        <button
          type="button"
          aria-label={t("expand")}
          data-testid="call-expand"
          onClick={(e) => {
            e.stopPropagation();
            call.setMinimized(false);
          }}
          className="absolute top-3 left-3 z-10 flex size-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
        >
          <Maximize2 className="size-4" />
        </button>
        {showLocal && (
          <video
            ref={localRef}
            autoPlay
            playsInline
            muted
            data-testid="call-mini-preview"
            className="absolute top-3 right-3 z-10 h-[100px] w-[78px] rounded-xl bg-black object-cover ring-1 ring-white/20"
          />
        )}
        <div className="relative z-[1] flex flex-col items-center gap-1.5 px-5 pt-8 pb-5">
          <ChatAvatar name={s.peerName} size={72} />
          <div className="mt-1 text-base font-bold" data-testid="call-peer">
            {s.peerName}
          </div>
          <div className="text-sm text-white/70" data-testid="call-status">
            {status}
          </div>
          <div className="mt-3 flex items-center gap-3">{controls(44, true)}</div>
        </div>
      </div>
    );
  }

  // ---------------- full screen ----------------
  return (
    <div
      role="dialog"
      aria-label={t("title")}
      data-testid="call-overlay"
      data-mode="full"
      data-phase={s.phase}
      className="fixed inset-0 z-[110] overflow-hidden bg-black text-white"
    >
      {/* Remote media: the video element also plays the audio of voice calls. */}
      <video ref={remoteRef} autoPlay playsInline className={cn(showRemote ? "absolute inset-0 size-full bg-black object-contain" : "hidden")} />

      {/* top bar */}
      <div className="absolute inset-x-0 top-0 z-20 flex items-center justify-between p-4">
        <div className="flex items-center gap-3">
          <ChatAvatar name={APP_NAME} size={40} />
          <span className="text-base font-bold tracking-tight">{APP_NAME}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label={t("settings")}
            data-testid="call-settings"
            aria-expanded={settingsOpen}
            onClick={() => setSettingsOpen((v) => !v)}
            className="flex size-10 items-center justify-center rounded-full hover:bg-white/10"
          >
            <Settings className="size-6" />
          </button>
          {!incoming && (
            <button
              type="button"
              aria-label={t("minimize")}
              title={t("minimize")}
              data-testid="call-minimize"
              onClick={() => call.setMinimized(true)}
              className="flex size-10 items-center justify-center rounded-full hover:bg-white/10"
            >
              <Minimize2 className="size-6" />
            </button>
          )}
        </div>
      </div>
      {settingsOpen && <SettingsPanel onClose={() => setSettingsOpen(false)} />}

      {s.notice && !settingsOpen && (
        <div
          data-testid="call-notice"
          className="absolute top-[72px] right-4 z-20 flex max-w-[420px] items-center gap-3 rounded-xl bg-neutral-800/95 py-3 pr-5 pl-3 text-sm shadow-xl"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/15">
            <Headphones className="size-5" />
          </span>
          <span className="line-clamp-2">{s.notice}</span>
        </div>
      )}

      {/* identity */}
      <div
        className={cn(
          "absolute z-10 flex flex-col items-center",
          showRemote ? "top-5 left-1/2 -translate-x-1/2" : "top-1/2 left-1/2 -translate-x-1/2 -translate-y-[58%]"
        )}
      >
        {!showRemote && <ChatAvatar name={s.peerName} size={120} />}
        <div className={cn("font-bold", showRemote ? "text-base drop-shadow" : "mt-3 text-2xl")} data-testid="call-peer">
          {s.peerName}
        </div>
        <div className={cn("text-white/70", showRemote ? "text-xs drop-shadow" : "mt-1 text-sm")} data-testid="call-status">
          {status}
        </div>
      </div>

      {/* bottom controls */}
      <div className="absolute inset-x-0 bottom-10 z-20 flex items-center justify-center gap-5">
        {incoming ? (
          <>
            <RoundButton label={t("reject")} testId="call-reject" size={60} tone="red" onClick={call.reject}>
              <Phone className="size-6 rotate-[135deg]" />
            </RoundButton>
            <RoundButton label={t("accept")} testId="call-accept" size={60} tone="green" onClick={() => void call.accept()}>
              <Phone className="size-6" />
            </RoundButton>
          </>
        ) : (
          controls(50, false)
        )}
      </div>

      {/* my camera / screen: picture-in-picture bottom right, collapsible */}
      {showLocal && (
        <div
          data-testid="call-pip"
          data-open={pipOpen}
          className={cn(
            "absolute right-0 bottom-0 z-10 h-[190px] w-[320px] transition-transform duration-200",
            !pipOpen && "translate-x-[calc(100%-22px)]"
          )}
        >
          <button
            type="button"
            aria-label={t(pipOpen ? "hidePreview" : "showPreview")}
            data-testid="call-pip-toggle"
            onClick={() => setPipOpen((v) => !v)}
            className="absolute top-1/2 left-0 z-10 flex h-10 w-[22px] -translate-y-1/2 items-center justify-center rounded-l-md bg-black/60 hover:bg-black/80"
          >
            {pipOpen ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
          </button>
          <video ref={localRef} autoPlay playsInline muted className="size-full rounded-tl-xl bg-black object-cover" />
        </div>
      )}
    </div>
  );
}
