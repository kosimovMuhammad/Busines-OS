"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceResult = {
  blob: Blob;
  mimeType: string;
  durationSec: number;
  /** base64 of 64 amplitude bytes (0-255), as the backend expects. */
  waveform: string;
  fileName: string;
};

const BARS = 64;

function pickMime(): string {
  if (typeof MediaRecorder === "undefined") return "";
  for (const m of ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]) {
    if (MediaRecorder.isTypeSupported(m)) return m;
  }
  return "";
}

// MediaRecorder-based voice-note recorder that also samples a live waveform.
export function useVoiceRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);
  const [error, setError] = useState<"denied" | "unsupported" | null>(null);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const samplesRef = useRef<number[]>([]);
  const startedAtRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const resolveRef = useRef<((r: VoiceResult | null) => void) | null>(null);
  const cancelledRef = useRef(false);

  const cleanup = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
    rafRef.current = null;
    timerRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    void audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    setIsRecording(false);
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const start = useCallback(async (): Promise<boolean> => {
    setError(null);
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("unsupported");
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mime = pickMime();
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      recorderRef.current = recorder;
      chunksRef.current = [];
      samplesRef.current = [];
      cancelledRef.current = false;
      setLevels([]);
      setElapsed(0);

      recorder.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      recorder.onstop = () => {
        const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        const type = (recorder.mimeType || mime || "audio/webm").split(";")[0];
        const blob = new Blob(chunksRef.current, { type });
        const s = samplesRef.current;
        const bars = Array.from({ length: BARS }, (_, i) => {
          const from = Math.floor((i * s.length) / BARS);
          const to = Math.max(from + 1, Math.floor(((i + 1) * s.length) / BARS));
          const slice = s.slice(from, to);
          const avg = slice.length ? slice.reduce((a, b) => a + b, 0) / slice.length : 0;
          return Math.min(255, Math.round(avg * 255));
        });
        const waveform = btoa(String.fromCharCode(...bars));
        const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : "webm";
        cleanup();
        const resolve = resolveRef.current;
        resolveRef.current = null;
        resolve?.(
          cancelledRef.current || !blob.size
            ? null
            : { blob, mimeType: type, durationSec, waveform, fileName: `voice.${ext}` }
        );
      };

      // Live amplitude for the waveform preview / stored waveform.
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const buf = new Uint8Array(analyser.fftSize);
      let last = 0;
      const tick = (now: number) => {
        if (now - last > 90) {
          last = now;
          analyser.getByteTimeDomainData(buf);
          let peak = 0;
          for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
          const level = Math.min(1, (peak / 128) * 1.8);
          samplesRef.current.push(level);
          setLevels((prev) => [...prev.slice(-47), level]);
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);

      startedAtRef.current = Date.now();
      timerRef.current = setInterval(
        () => setElapsed(Math.round((Date.now() - startedAtRef.current) / 1000)),
        250
      );
      recorder.start(200);
      setIsRecording(true);
      return true;
    } catch {
      setError("denied");
      cleanup();
      return false;
    }
  }, [cleanup]);

  /** Stops and resolves with the recording (or null when cancelled / empty). */
  const stop = useCallback(
    (cancel = false): Promise<VoiceResult | null> =>
      new Promise((resolve) => {
        const recorder = recorderRef.current;
        if (!recorder || recorder.state === "inactive") {
          cleanup();
          resolve(null);
          return;
        }
        cancelledRef.current = cancel;
        resolveRef.current = resolve;
        recorder.stop();
      }),
    [cleanup]
  );

  return { isRecording, elapsed, levels, error, start, stop };
}
