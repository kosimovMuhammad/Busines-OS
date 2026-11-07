"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { invokeHub, subscribeHub } from "@/lib/chat/connection";
import { callsApi } from "@/lib/api/calls.api";
import { useAppDispatch } from "@/store/hooks";
import { startRingtone } from "./ringtone";

export type CallPhase = "idle" | "outgoing" | "incoming" | "connecting" | "active";

export type DeviceOption = { id: string; label: string };

export type CallState = {
  phase: CallPhase;
  callId: string | null;
  peerUserId: string | null;
  peerName: string;
  /** Call started as a video call. */
  video: boolean;
  muted: boolean;
  /** My camera is publishing. */
  cameraOn: boolean;
  /** I am sharing my screen. */
  sharing: boolean;
  /** The other side is sending live video (their camera or screen). */
  remoteVideo: boolean;
  /** Shrunk into the floating mini window. */
  minimized: boolean;
  startedAt: number | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  mics: DeviceOption[];
  cams: DeviceOption[];
  speakers: DeviceOption[];
  micId: string | null;
  camId: string | null;
  speakerId: string | null;
  /** Short info toast, e.g. "Connected microphone and speaker: <device>". */
  notice: string | null;
};

const IDLE: CallState = {
  phase: "idle",
  callId: null,
  peerUserId: null,
  peerName: "",
  video: false,
  muted: false,
  cameraOn: false,
  sharing: false,
  remoteVideo: false,
  minimized: false,
  startedAt: null,
  localStream: null,
  remoteStream: null,
  mics: [],
  cams: [],
  speakers: [],
  micId: null,
  camId: null,
  speakerId: null,
  notice: null,
};

type CallApi = {
  state: CallState;
  startCall: (userId: string, userName: string, video: boolean) => Promise<void>;
  accept: () => Promise<void>;
  reject: () => void;
  end: () => void;
  toggleMute: () => void;
  toggleCamera: () => Promise<void>;
  toggleScreenShare: () => Promise<void>;
  setMinimized: (v: boolean) => void;
  selectMic: (id: string) => Promise<void>;
  selectCamera: (id: string) => Promise<void>;
  selectSpeaker: (id: string) => void;
  dismissNotice: () => void;
};

const Ctx = createContext<CallApi | null>(null);
export const useCall = () => useContext(Ctx);

const FALLBACK_ICE_SERVERS: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

type InviteResult = { ok: boolean; callId: string | null; reason: string | null };

const KNOWN_FAIL_REASONS = ["offline", "busy", "already_in_call", "user_not_found", "cannot_call_yourself"];

function videoSenderOf(pc: RTCPeerConnection | null): RTCRtpSender | null {
  if (!pc) return null;
  const tr = pc.getTransceivers().find((x) => x.receiver.track.kind === "video");
  return tr?.sender ?? null;
}

// User <-> user calls over WebRTC; the hub only relays signaling (handoff Part I).
// All mutable call data lives in refs so hub handlers never see stale state.
// A video m-line is always negotiated (sendrecv), so the camera / screen share can be switched on
// mid-call with replaceTrack, without renegotiation.
export function CallProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations("chat.calls");
  const dispatch = useAppDispatch();
  const [state, setState] = useState<CallState>(IDLE);
  const stateRef = useRef<CallState>(IDLE);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingCandidates = useRef<RTCIceCandidateInit[]>([]);
  const pendingOffer = useRef<string | null>(null);
  const stopRing = useRef<(() => void) | null>(null);
  const cameraTrackRef = useRef<MediaStreamTrack | null>(null);
  const screenTrackRef = useRef<MediaStreamTrack | null>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const update = useCallback((patch: Partial<CallState>) => {
    stateRef.current = { ...stateRef.current, ...patch };
    setState(stateRef.current);
  }, []);

  const showNotice = useCallback(
    (text: string) => {
      update({ notice: text });
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
      noticeTimer.current = setTimeout(() => update({ notice: null }), 6000);
    },
    [update]
  );

  const stopRinging = useCallback(() => {
    stopRing.current?.();
    stopRing.current = null;
  }, []);

  const cleanup = useCallback(() => {
    stopRinging();
    pcRef.current?.close();
    pcRef.current = null;
    stateRef.current.localStream?.getTracks().forEach((tr) => tr.stop());
    screenTrackRef.current?.stop();
    cameraTrackRef.current?.stop();
    screenTrackRef.current = null;
    cameraTrackRef.current = null;
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    pendingCandidates.current = [];
    pendingOffer.current = null;
    stateRef.current = IDLE;
    setState(IDLE);
  }, [stopRinging]);

  // ---- devices ----
  const refreshDevices = useCallback(async (): Promise<DeviceOption[][]> => {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      const pick = (kind: MediaDeviceKind) =>
        all
          .filter((d) => d.kind === kind && d.deviceId)
          .map((d, i) => ({ id: d.deviceId, label: d.label || `${kind} ${i + 1}` }));
      const mics = pick("audioinput");
      const cams = pick("videoinput");
      const speakers = pick("audiooutput");
      update({ mics, cams, speakers });
      return [mics, cams, speakers];
    } catch {
      return [[], [], []];
    }
  }, [update]);

  const announceDevices = useCallback(
    async (stream: MediaStream) => {
      const [mics, , speakers] = await refreshDevices();
      const micTrack = stream.getAudioTracks()[0];
      const micId = (micTrack?.getSettings().deviceId as string | undefined) ?? mics[0]?.id ?? null;
      const camTrack = stream.getVideoTracks()[0];
      update({
        micId,
        camId: (camTrack?.getSettings().deviceId as string | undefined) ?? stateRef.current.camId,
        speakerId: stateRef.current.speakerId ?? speakers[0]?.id ?? null,
      });
      const name = micTrack?.label || mics.find((m) => m.id === micId)?.label;
      if (name) showNotice(tRef.current("devicesConnected", { name }));
    },
    [refreshDevices, showNotice, update]
  );

  const createPc = useCallback(
    async (callId: string, stream: MediaStream) => {
      // TURN credentials come from the API; if that endpoint is unavailable (e.g. 403/5xx) fall back to
      // public STUN so same-network / direct calls still connect.
      const iceServers = await dispatch(
        callsApi.endpoints.getIceServers.initiate(undefined, { forceRefetch: true, subscribe: false })
      )
        .unwrap()
        .then((r) => r.iceServers)
        .catch(() => FALLBACK_ICE_SERVERS);
      const pc = new RTCPeerConnection({ iceServers });
      pcRef.current = pc;
      stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));
      // Always negotiate video so the camera / screen share can start later without renegotiating.
      if (!stream.getVideoTracks().length) pc.addTransceiver("video", { direction: "sendrecv" });
      const remote = new MediaStream();
      pc.ontrack = (e) => {
        const track = e.track;
        remote.addTrack(track);
        if (track.kind === "video") {
          // Switching the other side's camera off (replaceTrack(null)) does not reliably fire "mute":
          // the real signal is the inbound frame counter polled below.
          track.onunmute = () => update({ remoteVideo: true });
        }
        update({ remoteStream: remote });
      };
      pc.onicecandidate = (e) => {
        if (e.candidate) void invokeHub("IceCandidate", callId, e.candidate.toJSON());
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") {
          stopRinging();
          update({ phase: "active", startedAt: stateRef.current.startedAt ?? Date.now() });
        } else if (pc.connectionState === "failed") {
          void invokeHub("CallEnd", callId);
          cleanup();
          toast.error(tRef.current("errors.failed"));
        }
      };
      return pc;
    },
    [cleanup, dispatch, stopRinging, update]
  );

  const flushCandidates = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc?.remoteDescription) return;
    for (const c of pendingCandidates.current.splice(0)) await pc.addIceCandidate(c).catch(() => undefined);
  }, []);

  const handleOffer = useCallback(
    async (callId: string, sdp: string) => {
      const pc = pcRef.current;
      if (!pc) {
        pendingOffer.current = sdp; // arrived while we were still asking for the microphone
        return;
      }
      pendingOffer.current = null;
      await pc.setRemoteDescription({ type: "offer", sdp });
      // The video m-line created from the offer is recvonly by default: make it sendrecv so our
      // camera / screen can be sent later.
      pc.getTransceivers().forEach((tr) => {
        if (tr.receiver.track.kind === "video" && tr.direction === "recvonly") tr.direction = "sendrecv";
      });
      await flushCandidates();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await invokeHub("SdpAnswer", callId, answer.sdp);
    },
    [flushCandidates]
  );

  const media = useCallback((video: boolean, micId?: string | null, camId?: string | null) => {
    return navigator.mediaDevices.getUserMedia({
      audio: micId ? { deviceId: { exact: micId } } : true,
      video: video ? (camId ? { deviceId: { exact: camId } } : true) : false,
    });
  }, []);

  const startCall = useCallback(
    async (userId: string, userName: string, video: boolean) => {
      if (stateRef.current.phase !== "idle") return;
      let stream: MediaStream;
      try {
        stream = await media(video);
      } catch {
        toast.error(tRef.current("errors.media"));
        return;
      }
      cameraTrackRef.current = stream.getVideoTracks()[0] ?? null;
      update({ ...IDLE, phase: "outgoing", peerUserId: userId, peerName: userName, video, cameraOn: video, localStream: stream });
      void announceDevices(stream);
      const res = await invokeHub<InviteResult>("CallInvite", userId, video);
      if (!res?.ok || !res.callId) {
        cleanup();
        toast.error(tRef.current(`errors.${KNOWN_FAIL_REASONS.includes(res?.reason ?? "") ? res!.reason! : "failed"}`));
        return;
      }
      update({ callId: res.callId });
      stopRing.current = startRingtone(); // ringback
    },
    [announceDevices, cleanup, media, update]
  );

  const accept = useCallback(async () => {
    const s = stateRef.current;
    if (s.phase !== "incoming" || !s.callId) return;
    stopRinging();
    try {
      const stream = await media(s.video);
      cameraTrackRef.current = stream.getVideoTracks()[0] ?? null;
      update({ phase: "connecting", localStream: stream, cameraOn: s.video });
      void announceDevices(stream);
      await createPc(s.callId, stream);
      await invokeHub("CallAccept", s.callId);
      if (pendingOffer.current) await handleOffer(s.callId, pendingOffer.current);
    } catch {
      void invokeHub("CallReject", s.callId);
      cleanup();
      toast.error(tRef.current("errors.media"));
    }
  }, [announceDevices, cleanup, createPc, handleOffer, media, stopRinging, update]);

  const reject = useCallback(() => {
    const id = stateRef.current.callId;
    if (id) void invokeHub("CallReject", id);
    cleanup();
  }, [cleanup]);

  const end = useCallback(() => {
    const id = stateRef.current.callId;
    if (id) void invokeHub("CallEnd", id);
    cleanup();
  }, [cleanup]);

  const toggleMute = useCallback(() => {
    const next = !stateRef.current.muted;
    stateRef.current.localStream?.getAudioTracks().forEach((tr) => (tr.enabled = !next));
    update({ muted: next });
  }, [update]);

  /** Sends `track` (or nothing) as our video and mirrors it in the local stream (picture-in-picture). */
  const publishVideo = useCallback(
    async (track: MediaStreamTrack | null) => {
      const stream = stateRef.current.localStream;
      await videoSenderOf(pcRef.current)?.replaceTrack(track);
      if (stream) {
        stream.getVideoTracks().forEach((v) => stream.removeTrack(v));
        if (track) stream.addTrack(track);
        // new MediaStream so React / <video> notice the change
        update({ localStream: new MediaStream(stream.getTracks()) });
      }
    },
    [update]
  );

  const toggleCamera = useCallback(async () => {
    const s = stateRef.current;
    if (s.sharing) return;
    if (s.cameraOn) {
      cameraTrackRef.current?.stop();
      cameraTrackRef.current = null;
      await publishVideo(null);
      update({ cameraOn: false });
      return;
    }
    try {
      const cam = await navigator.mediaDevices.getUserMedia({
        video: s.camId ? { deviceId: { exact: s.camId } } : true,
      });
      cameraTrackRef.current = cam.getVideoTracks()[0];
      await publishVideo(cameraTrackRef.current);
      update({ cameraOn: true });
      void refreshDevices();
    } catch {
      toast.error(tRef.current("errors.media"));
    }
  }, [publishVideo, refreshDevices, update]);

  const stopScreenShare = useCallback(async () => {
    screenTrackRef.current?.stop();
    screenTrackRef.current = null;
    await publishVideo(stateRef.current.cameraOn ? cameraTrackRef.current : null);
    update({ sharing: false });
  }, [publishVideo, update]);

  const toggleScreenShare = useCallback(async () => {
    if (stateRef.current.sharing) {
      await stopScreenShare();
      return;
    }
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({ video: true });
      const track = display.getVideoTracks()[0];
      screenTrackRef.current = track;
      track.onended = () => void stopScreenShare(); // user pressed the browser's "Stop sharing"
      await publishVideo(track);
      update({ sharing: true });
    } catch {
      /* cancelled by the user */
    }
  }, [publishVideo, stopScreenShare, update]);

  const selectMic = useCallback(
    async (id: string) => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: id } } });
        const track = stream.getAudioTracks()[0];
        track.enabled = !stateRef.current.muted;
        const sender = pcRef.current?.getSenders().find((x) => x.track?.kind === "audio");
        await sender?.replaceTrack(track);
        const local = stateRef.current.localStream;
        if (local) {
          local.getAudioTracks().forEach((a) => {
            a.stop();
            local.removeTrack(a);
          });
          local.addTrack(track);
        }
        update({ micId: id });
      } catch {
        toast.error(tRef.current("errors.media"));
      }
    },
    [update]
  );

  const selectCamera = useCallback(
    async (id: string) => {
      update({ camId: id });
      if (!stateRef.current.cameraOn || stateRef.current.sharing) return;
      try {
        const cam = await navigator.mediaDevices.getUserMedia({ video: { deviceId: { exact: id } } });
        cameraTrackRef.current?.stop();
        cameraTrackRef.current = cam.getVideoTracks()[0];
        await publishVideo(cameraTrackRef.current);
      } catch {
        toast.error(tRef.current("errors.media"));
      }
    },
    [publishVideo, update]
  );

  const selectSpeaker = useCallback((id: string) => update({ speakerId: id }), [update]);
  const setMinimized = useCallback((v: boolean) => update({ minimized: v }), [update]);
  const dismissNotice = useCallback(() => update({ notice: null }), [update]);

  // ---- is the other side sending live video? (inbound frame counter of the video m-line) ----
  const active = state.phase === "active";
  useEffect(() => {
    if (!active) return;
    let lastFrames = -1;
    let stalled = 0;
    const id = setInterval(async () => {
      const pc = pcRef.current;
      if (!pc) return;
      let frames = 0;
      (await pc.getStats()).forEach((r) => {
        if (r.type === "inbound-rtp" && r.kind === "video") frames = r.framesDecoded ?? 0;
      });
      if (frames > lastFrames && lastFrames >= 0) {
        stalled = 0;
        if (!stateRef.current.remoteVideo) update({ remoteVideo: true });
      } else if (lastFrames >= 0) {
        stalled++;
        if (stalled >= 2 && stateRef.current.remoteVideo) update({ remoteVideo: false });
      }
      lastFrames = frames;
    }, 1000);
    return () => clearInterval(id);
  }, [active, update]);

  // ---- hub events ----
  useEffect(() => {
    const offs = [
      subscribeHub("CallInvite", (e: { callId: string; fromUserId: string; fromName: string; video: boolean }) => {
        if (stateRef.current.phase !== "idle") {
          void invokeHub("CallBusy", e.callId);
          return;
        }
        update({ ...IDLE, phase: "incoming", callId: e.callId, peerUserId: e.fromUserId, peerName: e.fromName, video: e.video });
        stopRing.current = startRingtone();
      }),
      subscribeHub("CallAccept", async (e: { callId: string }) => {
        const s = stateRef.current;
        if (s.callId !== e.callId || s.phase !== "outgoing" || !s.localStream) return;
        stopRinging();
        update({ phase: "connecting" });
        try {
          const pc = await createPc(e.callId, s.localStream);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await invokeHub("SdpOffer", e.callId, offer.sdp);
        } catch {
          void invokeHub("CallEnd", e.callId);
          cleanup();
          toast.error(tRef.current("errors.failed"));
        }
      }),
      subscribeHub("SdpOffer", (e: { callId: string; data: { sdp: string } }) => {
        if (stateRef.current.callId === e.callId) void handleOffer(e.callId, e.data.sdp);
      }),
      subscribeHub("SdpAnswer", async (e: { callId: string; data: { sdp: string } }) => {
        const pc = pcRef.current;
        if (!pc || stateRef.current.callId !== e.callId) return;
        await pc.setRemoteDescription({ type: "answer", sdp: e.data.sdp });
        await flushCandidates();
      }),
      subscribeHub("IceCandidate", async (e: { callId: string; data: RTCIceCandidateInit }) => {
        if (stateRef.current.callId !== e.callId) return;
        const pc = pcRef.current;
        if (pc?.remoteDescription) await pc.addIceCandidate(e.data).catch(() => undefined);
        else pendingCandidates.current.push(e.data);
      }),
      ...["CallEnd", "CallTimeout", "CallReject", "CallBusy"].map((ev) =>
        subscribeHub(ev, (e: { callId: string; reason?: string }) => {
          if (stateRef.current.callId !== e.callId) return;
          cleanup();
          const key = ev === "CallReject" ? "rejected" : ev === "CallBusy" ? "busy" : ev === "CallTimeout" ? "timeout" : "ended";
          toast.info(tRef.current(`ended.${key}`));
        })
      ),
      // The backend refuses calls to users who are not online (docs/BACKEND_REQUESTS.md): the same
      // information also arrives as the CallInvite result (reason "offline").
      subscribeHub("CallUnavailable", (e: { callId?: string; userId?: string; reason?: string }) => {
        const s = stateRef.current;
        if (s.phase !== "outgoing") return;
        if (e.callId && s.callId && e.callId !== s.callId) return;
        cleanup();
        toast.error(tRef.current("errors.offline"));
      }),
      subscribeHub("CallAnsweredElsewhere", (e: { callId: string }) => {
        if (stateRef.current.callId === e.callId && stateRef.current.phase === "incoming") cleanup();
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [cleanup, createPc, flushCandidates, handleOffer, stopRinging, update]);

  const api = useMemo(
    () => ({
      state,
      startCall,
      accept,
      reject,
      end,
      toggleMute,
      toggleCamera,
      toggleScreenShare,
      setMinimized,
      selectMic,
      selectCamera,
      selectSpeaker,
      dismissNotice,
    }),
    [state, startCall, accept, reject, end, toggleMute, toggleCamera, toggleScreenShare, setMinimized, selectMic, selectCamera, selectSpeaker, dismissNotice]
  );
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
