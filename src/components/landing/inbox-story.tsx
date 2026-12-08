"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Kicker, SparkIcon, richTags } from "./bits";

type Step = { k: string; t: string; p: string };

/** Sticky inbox mock-up that plays the story as the four steps scroll past. */
export function InboxStory() {
  const t = useTranslations("lp.inbox");
  const steps = t.raw("steps") as Step[];
  const others = t.raw("others") as { name: string; meta: string }[];
  const facts = t.raw("facts") as [string, string][];
  const [step, setStep] = useState(0);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const items = list.current?.querySelectorAll<HTMLElement>("[data-step]");
    if (!items) return;
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) setStep(Number((e.target as HTMLElement).dataset.step));
        }),
      { rootMargin: "-45% 0px -45% 0px" },
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const vis = (n: number) => (step >= n ? "" : " hide");
  const clock = step === 3 ? t("clockMon") : t("clockFri", { time: step >= 2 ? "23:41" : "23:40" });
  const known = step >= 1;

  return (
    <section id="inbox" aria-labelledby="inbox-title" className="sec">
      <Kicker>{t("label")}</Kicker>
      <h2 id="inbox-title" data-reveal="" className="h2" style={{ fontSize: "clamp(32px,4.4vw,56px)", lineHeight: 1.05, maxWidth: "22ch" }}>
        {t.rich("title", richTags)}
      </h2>

      <div className="story">
        <div className="story-pin">
          <div aria-hidden="true" className="story-ui shadow-3">
            <div style={{ display: "flex", alignItems: "center", gap: 8, height: 44, padding: "0 16px", borderBottom: "1px solid var(--line)", fontSize: 13 }}>
              <span style={{ fontWeight: 600 }}>{t("inbox")}</span>
              <span className="mono muted" style={{ fontSize: 11 }}>{t("branch")}</span>
              <span style={{ flex: 1 }} />
              <span className="mono muted" style={{ fontSize: 11 }}>{clock}</span>
            </div>
            <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
              <div style={{ width: 170, borderRight: "1px solid var(--line)", fontSize: 12, lineHeight: 1.35 }}>
                <div style={{ padding: "10px 12px", borderBottom: "1px solid var(--line)", background: "var(--paper)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span style={{ fontWeight: 600 }}>{known ? t("name") : "+992 92 714 08 33"}</span>
                    <span style={{ width: 7, height: 7, borderRadius: "50%", background: "var(--signal)", marginTop: 4, opacity: known ? 0 : 1, transition: "opacity .3s ease-out" }} />
                  </div>
                  <div className="mono muted" style={{ fontSize: 10, marginTop: 2 }}>WA · 23:40</div>
                </div>
                {others.map((o) => (
                  <div key={o.name} style={{ padding: "10px 12px", borderBottom: "1px solid var(--line)" }}>
                    <div style={{ fontWeight: 500 }}>{o.name}</div>
                    <div className="mono muted" style={{ fontSize: 10, marginTop: 2 }}>{o.meta}</div>
                  </div>
                ))}
              </div>

              <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, background: "var(--paper-2)" }}>
                <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--line)", background: "#fff", fontSize: 13 }}>
                  <span style={{ fontWeight: 600 }}>{known ? t("name") : t("newChat")}</span>
                  <div className="mono muted" style={{ fontSize: 10 }}>WhatsApp · +992 92 714 08 33</div>
                </div>
                <div style={{ flex: 1, minHeight: 0, overflow: "hidden", padding: 14, display: "flex", flexDirection: "column", gap: 10, fontSize: 12.5, lineHeight: 1.45 }}>
                  <div className="bubble-in" style={{ maxWidth: "88%" }}>
                    {t("msgIn")}
                    <div className="stamp">23:40</div>
                  </div>
                  <div className={`dashed-chip fade${vis(1)}`}>{t("linked")}</div>
                  <div className={`bubble-out fade${vis(3)}`} style={{ maxWidth: "88%" }}>
                    {t("msgOut")}
                    <div className="stamp">23:41 ✓✓</div>
                  </div>
                  <div
                    className={`mono fade${vis(3)}`}
                    style={{ alignSelf: "center", display: "flex", alignItems: "center", gap: 6, fontSize: 10, border: "1px solid var(--accent)", borderRadius: 4, padding: "4px 8px", transitionDelay: ".1s" }}
                  >
                    <span style={{ width: 6, height: 6, borderRadius: 1, background: "var(--accent)" }} />
                    {t("dealChip")}
                  </div>
                </div>
                <div
                  className={`fade${step === 2 ? "" : " hide"}`}
                  style={{ margin: "0 12px 10px", border: "1px solid var(--accent)", borderRadius: 8, background: "#fff", padding: "10px 12px", fontSize: 12, lineHeight: 1.45 }}
                >
                  <div className="mono" style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 10, letterSpacing: ".06em", color: "var(--accent)" }}>
                    <SparkIcon size={12} />
                    {t("aiHint")}
                  </div>
                  <div style={{ marginTop: 6 }}>«{t("msgOut")}»</div>
                  <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                    <span style={{ background: "var(--accent)", color: "#fff", borderRadius: 5, padding: "3px 10px", fontSize: 11 }}>{t("send")}</span>
                    <span style={{ border: "1px solid var(--line)", borderRadius: 5, padding: "3px 10px", fontSize: 11 }}>{t("edit")}</span>
                  </div>
                </div>
              </div>

              <div style={{ width: 180, borderLeft: "1px solid var(--line)", position: "relative", fontSize: 12 }}>
                <div style={{ position: "absolute", inset: 0, padding: "16px 14px", opacity: known ? 0 : 1, transition: "opacity .3s ease-out" }}>
                  <div className="cap10">{t("contact")}</div>
                  <div className="muted" style={{ marginTop: 10 }}>{t("noNumber")}</div>
                  <div style={{ marginTop: 12, height: 8, borderRadius: 2, background: "var(--paper)", width: "80%" }} />
                  <div style={{ marginTop: 8, height: 8, borderRadius: 2, background: "var(--paper)", width: "60%" }} />
                </div>
                <div className={`fade${vis(1)}`} style={{ position: "absolute", inset: 0, padding: "16px 14px" }}>
                  <div className="cap10">{t("contact")}</div>
                  <div style={{ fontWeight: 600, fontSize: 14, marginTop: 8 }}>{t("name")}</div>
                  <div className="muted">{t("since")}</div>
                  <div style={{ marginTop: 14 }}>
                    {facts.map(([k, v]) => (
                      <div key={k} className="fact">
                        <span className="muted">{k}</span>
                        <span>{v}</span>
                      </div>
                    ))}
                    <div className="fact" style={{ borderBottom: "1px solid var(--line)" }}>
                      <span className="muted">{t("debt")}</span>
                      <span style={{ fontWeight: 600 }}>0 TJS</span>
                    </div>
                  </div>
                  <div className="cap10" style={{ marginTop: 12, opacity: step >= 3 ? 1 : 0, transition: "opacity .35s ease-out" }}>{t("resp")}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <ol ref={list} className="steps">
          {steps.map((s, i) => (
            <li key={s.k} data-step={i} className={`step${step === i ? " on" : ""}`}>
              <div className="mono muted" style={{ fontSize: 12, letterSpacing: ".06em" }}>{s.k}</div>
              <h3>{s.t}</h3>
              <p>{s.p}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
