"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import { invokeHub, subscribeHub } from "@/lib/chat/connection";
import { callsApi } from "@/lib/api/calls.api";
import { useAppDispatch } from "@/store/hooks";
import { startRingtone } from "./ringtone";

export type CallPhase = "idle" | "outgoing" | "incoming" | "connecting" | "active";

export type CallState = {
  phase: CallPhase;
  callId: string | null;
  peerUserId: string | null;
  peerName: string;
  video: boolean;
  muted: boolean;
  cameraOff: boolean;
  startedAt: number | null;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
};

const IDLE: CallState = {
  phase: "idle",
  callId: null,
  peerUserId: null,
  peerName: "",
  video: false,
  muted: false,
  cameraOff: false,
  startedAt: null,
  localStream: null,
  remoteStream: null,
};

type CallApi = {
  state: CallState;
  startCall: (userId: string, userName: string, video: boolean) => Promise<void>;
  accept: () => Promise<void>;
  reject: () => void;
  end: () => void;
  toggleMute: () => void;
  toggleCamera: () => void;
};

const Ctx = createContext<CallApi | null>(null);
export const useCall = () => useContext(Ctx);

const FALLBACK_ICE_SERVERS: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

type InviteResult = { ok: boolean; callId: string | null; reason: string | null };

// User <-> user calls over WebRTC; the hub only relays signaling (handoff Part I).
// All mutable call data lives in refs so hub handlers never see stale state.
export function CallProvider({ children }: { children: React.ReactNode }) {
  const t = useTranslations("chat.calls");
  const dispatch = useAppDispatch();
  const [state, setState] = useState<CallState>(IDLE);
  const stateRef = useRef<CallState>(IDLE);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const pendingCandidates = useRef<RTCIceCandidateInit[]>([]);
  const pendingOffer = useRef<string | null>(null);
  const stopRing = useRef<(() => void) | null>(null);
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  const update = useCallback((patch: Partial<CallState>) => {
    stateRef.current = { ...stateRef.current, ...patch };
    setState(stateRef.current);
  }, []);

  const stopRinging = useCallback(() => {
    stopRing.current?.();
    stopRing.current = null;
  }, []);

  const cleanup = useCallback(() => {
    stopRinging();
    pcRef.current?.close();
    pcRef.current = null;
    stateRef.current.localStream?.getTracks().forEach((tr) => tr.stop());
    pendingCandidates.current = [];
    pendingOffer.current = null;
    stateRef.current = IDLE;
    setState(IDLE);
  }, [stopRinging]);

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
      const remote = new MediaStream();
      pc.ontrack = (e) => {
        e.streams[0]?.getTracks().forEach((tr) => remote.addTrack(tr));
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
      await flushCandidates();
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await invokeHub("SdpAnswer", callId, answer.sdp);
    },
    [flushCandidates]
  );

  const startCall = useCallback(
    async (userId: string, userName: string, video: boolean) => {
      if (stateRef.current.phase !== "idle") return;
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true, video });
      } catch {
        toast.error(tRef.current("errors.media"));
        return;
      }
      update({ ...IDLE, phase: "outgoing", peerUserId: userId, peerName: userName, video, localStream: stream });
      const res = await invokeHub<InviteResult>("CallInvite", userId, video);
      if (!res?.ok || !res.callId) {
        cleanup();
        const known = ["offline", "busy", "already_in_call", "user_not_found", "cannot_call_yourself"];
        toast.error(tRef.current(`errors.${known.includes(res?.reason ?? "") ? res!.reason! : "failed"}`));
        return;
      }
      update({ callId: res.callId });
      stopRing.current = startRingtone(); // ringback
    },
    [cleanup, update]
  );

  const accept = useCallback(async () => {
    const s = stateRef.current;
    if (s.phase !== "incoming" || !s.callId) return;
    stopRinging();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: s.video });
      update({ phase: "connecting", localStream: stream });
      await createPc(s.callId, stream);
      await invokeHub("CallAccept", s.callId);
      if (pendingOffer.current) await handleOffer(s.callId, pendingOffer.current);
    } catch {
      void invokeHub("CallReject", s.callId);
      cleanup();
      toast.error(tRef.current("errors.media"));
    }
  }, [cleanup, createPc, handleOffer, stopRinging, update]);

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

  const toggleCamera = useCallback(() => {
    const next = !stateRef.current.cameraOff;
    stateRef.current.localStream?.getVideoTracks().forEach((tr) => (tr.enabled = !next));
    update({ cameraOff: next });
  }, [update]);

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
      subscribeHub("CallAnsweredElsewhere", (e: { callId: string }) => {
        if (stateRef.current.callId === e.callId && stateRef.current.phase === "incoming") cleanup();
      }),
    ];
    return () => offs.forEach((off) => off());
  }, [cleanup, createPc, flushCandidates, handleOffer, stopRinging, update]);

  const api = useMemo(
    () => ({ state, startCall, accept, reject, end, toggleMute, toggleCamera }),
    [state, startCall, accept, reject, end, toggleMute, toggleCamera]
  );
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}
