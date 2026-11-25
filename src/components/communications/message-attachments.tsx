"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import {
  Download,
  ExternalLink,
  FileText,
  ImageOff,
  Pause,
  Play,
  X,
} from "lucide-react";
import { decodeWaveform, formatDuration, formatFileSize } from "@/lib/chat/format";
import type { MessageAttachmentDto } from "@/lib/chat/types";
import { cn } from "@/lib/utils";

// ---------- Lightbox ----------

export function Lightbox({
  src,
  alt,
  onClose,
}: {
  src: string;
  alt?: string;
  onClose: () => void;
}) {
  const t = useTranslations("chat");
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    // the page behind must not scroll while the photo is open
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const toolButton =
    "flex size-10 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/20 focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none";

  // Rendered on <body>: inside the chat a transformed / clipped parent would cut the overlay and leave the
  // app header on top of the photo. (It only opens after a click, so document exists.)
  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt || t("attachment.photo")}
      data-testid="lightbox"
      className="fixed inset-0 z-[1000] flex flex-col bg-black/85 backdrop-blur-sm animate-in fade-in-0 duration-150"
      onClick={onClose}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 px-4 py-3 sm:px-6" onClick={(e) => e.stopPropagation()}>
        <p className="min-w-0 truncate text-sm text-white/80">{alt}</p>
        <div className="flex items-center gap-2">
          <a href={src} target="_blank" rel="noreferrer" aria-label={t("attachment.open")} title={t("attachment.open")} className={toolButton}>
            <ExternalLink className="size-[18px]" />
          </a>
          <a href={src} download target="_blank" rel="noreferrer" aria-label={t("attachment.download")} title={t("attachment.download")} className={toolButton}>
            <Download className="size-[18px]" />
          </a>
          <button type="button" aria-label={t("common.close")} title={t("common.close")} onClick={onClose} className={toolButton}>
            <X className="size-5" />
          </button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center px-4 pb-6 sm:px-10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt ?? ""}
          onClick={(e) => e.stopPropagation()}
          className="max-h-full max-w-full rounded-xl object-contain shadow-[0_20px_60px_rgba(0,0,0,0.5)] animate-in zoom-in-95 duration-150"
        />
      </div>
    </div>,
    document.body
  );
}

// ---------- Unavailable placeholder ----------

function Unavailable() {
  const t = useTranslations("chat");
  return (
    <div className="flex items-center gap-2 rounded-lg bg-black/20 px-3 py-2 text-xs opacity-80">
      <ImageOff className="size-4" />
      {t("attachment.unavailable")}
    </div>
  );
}

// ---------- Image ----------

function ImageAttachment({ a }: { a: MessageAttachmentDto }) {
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  if (!a.url || broken) return <Unavailable />;
  const ratio = a.width && a.height ? a.width / a.height : undefined;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="block overflow-hidden rounded-xl"
        style={{ aspectRatio: ratio ? String(Math.min(Math.max(ratio, 0.6), 2)) : undefined }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={a.url}
          alt={a.fileName ?? ""}
          loading="lazy"
          onError={() => setBroken(true)}
          className="max-h-[320px] w-full min-w-[200px] max-w-[320px] object-cover"
        />
      </button>
      {open && <Lightbox src={a.url} alt={a.fileName ?? ""} onClose={() => setOpen(false)} />}
    </>
  );
}

// ---------- Video ----------

function VideoAttachment({ a }: { a: MessageAttachmentDto }) {
  if (!a.url) return <Unavailable />;
  return (
    <video
      src={a.url}
      controls
      preload="metadata"
      className="max-h-[320px] w-full max-w-[320px] rounded-xl bg-black"
    />
  );
}

// ---------- Voice / audio ----------

const SPEEDS = [1, 1.5, 2];

export function VoicePlayer({
  a,
  color = "#ffffff",
}: {
  a: MessageAttachmentDto;
  color?: string;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0..1
  const [currentSec, setCurrentSec] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [duration, setDuration] = useState(a.durationSec ?? 0);
  const bars = decodeWaveform(a.waveform, 32);

  if (!a.url) return <Unavailable />;

  const toggle = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) void el.play();
    else el.pause();
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = audioRef.current;
    if (!el || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    el.currentTime = ((e.clientX - rect.left) / rect.width) * duration;
  };

  const cycleSpeed = () => {
    const next = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(next);
    if (audioRef.current) audioRef.current.playbackRate = SPEEDS[next];
  };

  return (
    <div className="flex min-w-[220px] items-center gap-3" data-testid="voice-player">
      <audio
        ref={audioRef}
        src={a.url}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
        }}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onTimeUpdate={(e) => {
          setCurrentSec(e.currentTarget.currentTime);
          setProgress(duration ? e.currentTarget.currentTime / duration : 0);
        }}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "pause" : "play"}
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/20 hover:bg-white/30"
        style={{ color }}
      >
        {playing ? <Pause className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className="flex h-7 cursor-pointer items-center gap-[2px]" onClick={seek}>
          {bars.map((v, i) => (
            <span
              key={i}
              className="w-[3px] shrink-0 rounded-full"
              style={{
                height: `${Math.max(12, v * 100)}%`,
                background: color,
                opacity: i / bars.length <= progress ? 1 : 0.4,
              }}
            />
          ))}
        </div>
        <div className="mt-0.5 flex items-center justify-between text-[11px] opacity-80">
          <span>{formatDuration(playing || progress > 0 ? currentSec : duration)}</span>
          <button type="button" onClick={cycleSpeed} className="rounded px-1 font-semibold hover:bg-white/10">
            {SPEEDS[speedIdx]}x
          </button>
        </div>
      </div>
    </div>
  );
}

function AudioAttachment({ a }: { a: MessageAttachmentDto }) {
  if (!a.url) return <Unavailable />;
  return <audio src={a.url} controls preload="metadata" className="h-10 w-full max-w-[280px]" />;
}

// ---------- File ----------

function FileAttachment({ a }: { a: MessageAttachmentDto }) {
  const t = useTranslations("chat");
  const isPdf = a.mimeType === "application/pdf" || a.fileName?.toLowerCase().endsWith(".pdf");
  if (!a.url) return <Unavailable />;
  return (
    <a
      href={a.url}
      target="_blank"
      rel="noreferrer"
      download={a.fileName ?? undefined}
      className="flex min-w-[220px] items-center gap-3 rounded-lg bg-black/20 p-2.5 transition-colors hover:bg-black/30"
    >
      <span
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-lg",
          isPdf ? "bg-red-500/90 text-white" : "bg-white/20"
        )}
      >
        <FileText className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{a.fileName ?? t("attachment.file")}</span>
        <span className="block text-[11px] opacity-70">{formatFileSize(a.sizeBytes)}</span>
      </span>
      <Download className="size-4 shrink-0 opacity-80" aria-label={t("attachment.download")} />
    </a>
  );
}

// ---------- Link card (Instagram shared post / reel / story mention) ----------

function LinkCard({ a }: { a: MessageAttachmentDto }) {
  const t = useTranslations("chat");
  if (!a.url) return <Unavailable />;
  let host = a.url;
  try {
    host = new URL(a.url).hostname.replace(/^www\./, "");
  } catch {
    /* keep raw */
  }
  return (
    <a
      href={a.url}
      target="_blank"
      rel="noreferrer"
      className="block min-w-[220px] max-w-[300px] overflow-hidden rounded-xl bg-black/25 transition-colors hover:bg-black/35"
    >
      <div className="flex aspect-[4/3] items-center justify-center bg-black/30">
        <ExternalLink className="size-8 opacity-50" />
      </div>
      <div className="space-y-0.5 p-2.5">
        <div className="line-clamp-2 text-sm font-medium">{a.fileName || t("attachment.link")}</div>
        <div className="text-[11px] opacity-70">{host}</div>
      </div>
    </a>
  );
}

// ---------- Sticker ----------

function TgsSticker({ url, size }: { url: string; size: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let anim: { destroy: () => void } | null = null;
    let cancelled = false;
    (async () => {
      try {
        const buf = await (await fetch(url)).arrayBuffer();
        // .tgs is gzip-compressed Lottie JSON.
        const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
        const json = JSON.parse(await new Response(stream).text());
        const lottie = (await import("lottie-web/build/player/lottie_light")).default;
        if (cancelled || !ref.current) return;
        anim = lottie.loadAnimation({
          container: ref.current,
          renderer: "svg",
          loop: true,
          autoplay: true,
          animationData: json,
        });
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
      anim?.destroy();
    };
  }, [url]);

  if (failed) return <Unavailable />;
  return <div ref={ref} style={{ width: size, height: size }} />;
}

function StickerAttachment({ a }: { a: MessageAttachmentDto }) {
  if (!a.url) return <Unavailable />;
  if (a.mimeType === "application/x-tgsticker") return <TgsSticker url={a.url} size={160} />;
  if (a.mimeType === "video/webm" || a.mimeType === "video/mp4") {
    return <video src={a.url} autoPlay loop muted playsInline className="size-40" />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={a.url} alt="" loading="lazy" className="size-40 object-contain" />;
}

// ---------- Dispatcher ----------

export function AttachmentView({
  a,
  voiceColor,
}: {
  a: MessageAttachmentDto;
  voiceColor?: string;
}) {
  switch (a.type) {
    case "Image":
      return <ImageAttachment a={a} />;
    case "Video":
      return <VideoAttachment a={a} />;
    case "Voice":
      return <VoicePlayer a={a} color={voiceColor} />;
    case "Audio":
      return <AudioAttachment a={a} />;
    case "Sticker":
      return <StickerAttachment a={a} />;
    case "Link":
      return <LinkCard a={a} />;
    default:
      return <FileAttachment a={a} />;
  }
}
