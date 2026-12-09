"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

type Msg = { t: string; who?: string };
type ConvCopy = { name: string; ini: string; branch: string; preview: string; msgs: Msg[] };

const CHN = {
  whatsapp: ["WhatsApp", "#25D366"],
  telegram: ["Telegram", "#2AABEE"],
  instagram: ["Instagram", "#E1306C"],
  email: ["Email", "#F2A93B"],
  sms: ["SMS", "#22B8A7"],
} as const;
type Ch = keyof typeof CHN;
// Channel, time, unread count and message times of the five demo conversations.
const CONVS: { ch: Ch; time: string; unread: number; tms: string[] }[] = [
  { ch: "whatsapp", time: "10:42", unread: 2, tms: ["10:36", "10:38", "10:42", "10:43"] },
  { ch: "telegram", time: "10:31", unread: 1, tms: ["10:27", "10:31", "10:33"] },
  { ch: "instagram", time: "10:15", unread: 1, tms: ["10:15", "10:19"] },
  { ch: "email", time: "09:58", unread: 0, tms: ["09:58", "10:05"] },
  { ch: "sms", time: "09:40", unread: 0, tms: ["09:30", "09:40"] },
];
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Inbox() {
  const t = useTranslations("lp.inbox");
  const copy = t.raw("convs") as ConvCopy[];
  const convs = CONVS.map((c, i) => ({ ...c, ...copy[i], id: i }));
  const [filter, setFilter] = useState<"all" | Ch>("all");
  const [sel, setSel] = useState(0);
  const [shown, setShown] = useState(1);
  const [read, setRead] = useState<Record<number, boolean>>({});
  const [waSec, setWaSec] = useState(21 * 3600 + 14 * 60 + 9);
  const frame = useRef<HTMLDivElement>(null);
  const visible = useRef(false);

  const list = convs.filter((c) => filter === "all" || c.ch === filter);
  const active = list[sel] ?? list[0] ?? convs[0];
  const unread = (c: (typeof convs)[number]) => (read[c.id] ? 0 : c.unread);

  // Messages of the open conversation appear one by one while the inbox is on screen.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => (visible.current = es[0].isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const total = active.msgs.length;
  useEffect(() => {
    const id = setInterval(() => {
      if (visible.current) setShown((s) => Math.min(total, s + 1));
    }, 1300);
    return () => clearInterval(id);
  }, [total]);
  // WhatsApp's 24-hour reply window counts down.
  useEffect(() => {
    const id = setInterval(() => setWaSec((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, []);
  // The frame tilts back as it scrolls into view.
  useEffect(() => {
    const onScroll = () => {
      const f = frame.current;
      if (!f) return;
      if (reduced()) {
        f.style.transform = "none";
        return;
      }
      const r = f.getBoundingClientRect();
      const k = Math.min(1, Math.max(0, (r.top - innerHeight * 0.15) / (innerHeight * 0.7)));
      f.style.transform = `rotateX(${(k * 9).toFixed(2)}deg) scale(${(1 - k * 0.04).toFixed(3)})`;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const waLeft = [Math.floor(waSec / 3600), Math.floor(waSec / 60) % 60, waSec % 60].map((x) => String(x).padStart(2, "0")).join(":");
  const chName = CHN[active.ch][0];
  const chips: ["all" | Ch, string, string][] = [["all", t("all"), "var(--text)"], ...(Object.keys(CHN) as Ch[]).map((k) => [k, CHN[k][0], CHN[k][1]] as [Ch, string, string])];
  const msgs = active.msgs.slice(0, shown);

  return (
    <section id="inbox" className="sec alt" style={{ overflow: "hidden" }} aria-labelledby="inbox-title">
      <div className="wrap">
        <div data-reveal="" className="head-row">
          <div style={{ maxWidth: 640 }}>
            <div className="eyebrow">{t("label")}</div>
            <h2 id="inbox-title" className="h2">{t("title")}</h2>
          </div>
          <p className="lede" style={{ maxWidth: 420 }}>{t("text")}</p>
        </div>
        <div style={{ perspective: 1800, marginTop: 56 }}>
          <div ref={frame} className="frame">
            <div style={{ height: 44, display: "flex", alignItems: "center", gap: 8, padding: "0 16px", borderBottom: "1px solid var(--line)" }}>
              <span className="dots" style={{ display: "flex", gap: 8 }} aria-hidden="true"><i /><i /><i /></span>
              <span className="mono muted ellip" style={{ marginLeft: 14, fontSize: 11, fontWeight: 500, letterSpacing: ".06em" }}>{t("frameTitle")}</span>
              <span style={{ flex: 1 }} />
              <span className="mono muted hide-m" style={{ fontSize: 11, fontWeight: 500 }}>{t("demo")}</span>
            </div>
            <div role="group" aria-label={t("filters")} style={{ padding: "12px 16px", borderBottom: "1px solid var(--line)", display: "flex", gap: 8, overflowX: "auto" }}>
              {chips.map(([k, label, dot]) => {
                const count = convs.filter((c) => k === "all" || c.ch === k).reduce((a, c) => a + unread(c), 0);
                return (
                  <button
                    key={k}
                    type="button"
                    className="ch-chip"
                    aria-pressed={filter === k}
                    onClick={() => {
                      setFilter(k);
                      setSel(0);
                      setShown(1);
                    }}
                  >
                    <span style={{ width: 7, height: 7, borderRadius: "50%", background: dot }} />
                    {label}
                    {count > 0 && <span className="badge-n">{count}</span>}
                  </button>
                );
              })}
            </div>
            <div className="inbox-cols stack-m" style={{ display: "grid", gridTemplateColumns: "340px minmax(0,1fr)", minHeight: 520 }}>
              <div style={{ borderRight: "1px solid var(--line)" }}>
                {list.map((c, i) => (
                  <button
                    key={c.id}
                    type="button"
                    className="conv"
                    aria-current={c === active}
                    onClick={() => {
                      setSel(i);
                      setShown(1);
                      setRead((r) => ({ ...r, [c.id]: true }));
                    }}
                  >
                    <div className="ava">
                      {c.ini}
                      <span style={{ position: "absolute", right: -2, bottom: -2, width: 14, height: 14, borderRadius: "50%", background: CHN[c.ch][1], border: "2px solid var(--surface)" }} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="ellip" style={{ fontSize: 14, fontWeight: 600 }}>{c.name}</div>
                      <div className="ellip muted" style={{ fontSize: 13, marginTop: 3 }}>{c.preview}</div>
                      <div className="mono muted" style={{ fontSize: 10, fontWeight: 500, marginTop: 6, letterSpacing: ".06em" }}>
                        {(CHN[c.ch][0] + " · " + c.branch).toUpperCase()}
                      </div>
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                      <span className="muted" style={{ fontSize: 12 }}>{c.time}</span>
                      {unread(c) > 0 && <span className="badge-n" style={{ width: 18, padding: 0 }}>{unread(c)}</span>}
                    </div>
                  </button>
                ))}
                {list.length === 0 && <div className="muted" style={{ padding: "40px 16px", textAlign: "center", fontSize: 14 }}>{t("empty")}</div>}
              </div>
              <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 20px", borderBottom: "1px solid var(--line)", flexWrap: "wrap" }}>
                  <div style={{ width: 36, height: 36, borderRadius: "50%", background: "var(--surface2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 600 }}>{active.ini}</div>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 600 }}>{active.name}</div>
                    <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                      {chName} · {t("branch", { branch: active.branch })}
                    </div>
                  </div>
                  <span style={{ flex: 1 }} />
                  {active.ch === "whatsapp" ? (
                    <div style={{ display: "flex", flexDirection: "column", gap: 6, minWidth: 190 }}>
                      <div className="mono" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, fontWeight: 500, letterSpacing: ".04em" }}>
                        <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#25D366", animation: "lpLivePulse 2s infinite" }} />
                        {t("window")} · <span suppressHydrationWarning>{waLeft}</span>
                      </div>
                      <div style={{ height: 3, borderRadius: 2, background: "var(--line2)", overflow: "hidden" }}>
                        <div style={{ height: "100%", width: `${(waSec / 864).toFixed(1)}%`, background: "#25D366" }} />
                      </div>
                    </div>
                  ) : (
                    <span className="mono muted" style={{ fontSize: 11, fontWeight: 500, letterSpacing: ".06em" }}>
                      {t("channel", { channel: chName.toUpperCase() })}
                    </span>
                  )}
                </div>
                <div aria-live="polite" style={{ flex: 1, padding: "24px 20px", display: "flex", flexDirection: "column", gap: 12, minHeight: 340 }}>
                  {msgs.map((m, i) =>
                    m.who ? (
                      <div key={`${active.id}-${i}`} className="bubble-out">
                        <div>{m.t}</div>
                        <div className="bubble-meta">{m.who} · {active.tms[i]}</div>
                      </div>
                    ) : (
                      <div key={`${active.id}-${i}`} className="bubble-in">
                        <div>{m.t}</div>
                        <div className="bubble-meta">{active.tms[i]}</div>
                      </div>
                    ),
                  )}
                </div>
                <div style={{ padding: "14px 20px", borderTop: "1px solid var(--line)", display: "flex", gap: 10, alignItems: "center" }}>
                  <div className="muted ellip" style={{ flex: 1, minWidth: 0, height: 42, borderRadius: 10, border: "1px solid var(--line2)", display: "flex", alignItems: "center", padding: "0 14px", fontSize: 14 }}>
                    {t("reply", { channel: chName })}
                  </div>
                  <div style={{ height: 42, padding: "0 16px", borderRadius: 10, background: "var(--accent)", color: "#fff", fontSize: 14, fontWeight: 500, display: "flex", alignItems: "center" }}>
                    {t("send")}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
