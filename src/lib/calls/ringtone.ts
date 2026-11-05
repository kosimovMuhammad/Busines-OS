// Soft marimba-style ringtone generated with the Web Audio API (royalty-free: no
// sample files, nothing borrowed from any phone vendor). Plays a short pentatonic
// phrase every ~2.4 s until stopped.
const NOTES = [523.25, 659.25, 783.99, 659.25, 880.0, 783.99]; // C5 E5 G5 E5 A5 G5

export function startRingtone(): () => void {
  if (typeof window === "undefined") return () => undefined;
  const AC =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return () => undefined;
  let ctx: AudioContext;
  try {
    ctx = new AC();
  } catch {
    return () => undefined;
  }

  const playPhrase = () => {
    const t0 = ctx.currentTime + 0.02;
    NOTES.forEach((f, i) => {
      const t = t0 + i * 0.18;
      // Marimba: sine fundamental + a quick decaying 4th-harmonic "knock".
      for (const [mult, peak, decay] of [
        [1, 0.22, 0.55],
        [4, 0.06, 0.12],
      ] as const) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = f * mult;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
        osc.connect(g).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + decay + 0.05);
      }
    });
  };

  void ctx.resume().catch(() => undefined);
  playPhrase();
  const timer = setInterval(playPhrase, 2400);
  return () => {
    clearInterval(timer);
    void ctx.close().catch(() => undefined);
  };
}
