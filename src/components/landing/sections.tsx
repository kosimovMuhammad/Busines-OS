import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ArrowIcon, CheckIcon, Kicker, LogoMark, richTags } from "./bits";
import { Langs } from "./nav";

const CHANNELS = ["WhatsApp", "Telegram", "Instagram", "Email", "SMS", "Google Calendar"];

export async function ChannelStrip() {
  const t = await getTranslations("lp.strip");
  return (
    <section aria-label={t("aria")} className="strip">
      <div>
        <span className="label" style={{ flex: "0 1 auto" }}>{t("title")}</span>
        <ul>
          {CHANNELS.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export async function Problem() {
  const t = await getTranslations("lp.problem");
  const rows = t.raw("rows") as { k: string }[];
  return (
    <section aria-labelledby="problem-title" className="sec">
      <Kicker>{t("label")}</Kicker>
      <h2 id="problem-title" data-reveal="" className="h2" style={{ maxWidth: "16ch" }}>
        {t.rich("title", richTags)}
      </h2>
      <div style={{ marginTop: 56, borderTop: "1px solid var(--ink)" }}>
        <div className="cmp-row cmp-head">
          <span />
          <span>{t("now")}</span>
          <span style={{ color: "var(--accent)" }}>{t("with")}</span>
        </div>
        {rows.map((r, i) => (
          <div key={r.k} data-reveal="" className="cmp-row">
            <span className="mono muted" style={{ fontSize: 12, letterSpacing: ".04em", paddingTop: 4 }}>{r.k}</span>
            <p className="muted">{t.rich(`rows.${i}.before`, richTags)}</p>
            <p>{t(`rows.${i}.after`)}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

type Lane = { h: string; sum: string; cards: [string, string, string][] };

export async function Crm() {
  const t = await getTranslations("lp.crm");
  const pipes = t.raw("pipes") as string[];
  const cols = t.raw("cols") as Lane[];
  const tasks = t.raw("tasks") as [string, string][];
  const people = t.raw("people") as [string, string][];
  const products = t.raw("products") as [string, string, string][];
  const follows = t.raw("follows") as [string, string, string][];

  return (
    <section aria-labelledby="crm-title" className="sec">
      <Kicker>{t("label")}</Kicker>
      <h2 id="crm-title" data-reveal="" className="h2" style={{ maxWidth: "18ch" }}>
        {t.rich("title", richTags)}
      </h2>

      <div className="bento">
        <article data-reveal="" className="span-a" style={{ overflow: "hidden" }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, alignItems: "baseline" }}>
            <div>
              <h3>{t("pipeTitle")}</h3>
              <p>{t("pipeText")}</p>
            </div>
            <div style={{ display: "flex", gap: 4, fontSize: 12 }}>
              {pipes.map((p, i) => (
                <span key={p} className={`pill${i === 0 ? " on" : ""}`}>{p}</span>
              ))}
            </div>
          </div>
          <div style={{ overflowX: "auto", margin: "24px -24px -24px", padding: "0 24px 24px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4,minmax(150px,1fr))", gap: 10, minWidth: 640 }}>
              {cols.map((c, ci) => (
                <div key={c.h} className="lane">
                  <div className="mono muted" style={{ display: "flex", justifyContent: "space-between", fontSize: 10, letterSpacing: ".04em", padding: "2px 2px 10px" }}>
                    <span>{c.h}</span>
                    <span>{c.sum}</span>
                  </div>
                  {c.cards.map(([name, meta, sum], i) => (
                    <div key={name} className={`deal-card${ci === 1 && i === 0 ? " hot" : ""}`}>
                      <div style={{ fontWeight: 500 }}>{name}</div>
                      <div className="muted" style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                        <span>{meta}</span>
                        <span className="mono" style={{ fontSize: 11, color: "var(--ink)" }}>{sum}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </article>

        <article data-reveal="" className="span-b">
          <h3>{t("tasksTitle")}</h3>
          <p>{t("tasksText")}</p>
          <div className="cap10" style={{ marginTop: 18 }}>{t("tasksDay")}</div>
          <div style={{ marginTop: 8, fontSize: 13.5 }}>
            {tasks.map(([time, text], i) => (
              <div key={time} className="row-line" style={i === tasks.length - 1 ? { borderBottom: "1px solid var(--line)" } : undefined}>
                {i === 0 ? (
                  <span style={{ width: 14, height: 14, border: "1px solid var(--ink)", borderRadius: 3, background: "var(--ink)", display: "grid", placeItems: "center", color: "#fff" }}>
                    <CheckIcon size={10} width={2.5} />
                  </span>
                ) : (
                  <span style={{ width: 14, height: 14, border: "1px solid var(--muted)", borderRadius: 3 }} />
                )}
                <span className="mono muted" style={{ fontSize: 11 }}>{time}</span>
                {i === 0 ? <s className="muted">{text}</s> : <span>{text}</span>}
              </div>
            ))}
          </div>
        </article>

        <article data-reveal="" className="span-b">
          <h3>{t("contactsTitle")}</h3>
          <p>{t("contactsText")}</p>
          <div style={{ marginTop: 18, border: "1px solid var(--line)", borderRadius: 8, padding: 12, fontSize: 13 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontWeight: 600 }}>{t("company")}</span>
              <span className="mono muted" style={{ fontSize: 10 }}>{t("companyCity")}</span>
            </div>
            <div className="muted" style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 10 }}>
              {people.map(([n, r]) => (
                <div key={n} style={{ display: "flex", justifyContent: "space-between" }}>
                  <span style={{ color: "var(--ink)" }}>{n}</span>
                  <span>{r}</span>
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>{t("dealsCount")}</span>
                <span className="mono" style={{ fontSize: 11 }}>64 300 TJS</span>
              </div>
            </div>
          </div>
        </article>

        <article data-reveal="" className="span-c">
          <h3>{t("productsTitle")}</h3>
          <p>{t("productsText")}</p>
          <table className="tbl" style={{ marginTop: 18, fontSize: 13.5 }}>
            <thead>
              <tr>
                <th style={{ padding: "0 0 8px" }}>{t("item")}</th>
                <th style={{ padding: "0 0 8px", textAlign: "right" }}>{t("qty")}</th>
                <th style={{ padding: "0 0 8px", textAlign: "right" }}>{t("sum")}</th>
              </tr>
            </thead>
            <tbody>
              {products.map(([n, q, s]) => (
                <tr key={n}>
                  <td style={{ padding: "8px 0" }}>{n}</td>
                  <td className="num">{q}</td>
                  <td className="num">{s}</td>
                </tr>
              ))}
              <tr className="total" style={{ fontWeight: 600 }}>
                <td style={{ padding: "10px 0" }}>{t("total")}</td>
                <td />
                <td className="num" style={{ fontSize: 13 }}>17 200 TJS</td>
              </tr>
            </tbody>
          </table>
        </article>

        <article data-reveal="" className="span-c">
          <h3>{t("followTitle")}</h3>
          <p>{t("followText")}</p>
          <div style={{ marginTop: 18, fontSize: 13.5 }}>
            {follows.map(([d, text, ch], i) => (
              <div
                key={d}
                style={{ display: "grid", gridTemplateColumns: "72px 1fr auto", gap: 12, padding: "10px 0", borderTop: "1px solid var(--line)", borderBottom: i === follows.length - 1 ? "1px solid var(--line)" : undefined, alignItems: "baseline" }}
              >
                <span className="mono muted" style={{ fontSize: 11 }}>{d}</span>
                <span>{text}</span>
                <span className="mono muted" style={{ fontSize: 10 }}>{ch}</span>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}

const AI_BARS = [
  ["96,4", 68],
  ["99,8", 71],
  ["105,3", 75],
  ["117,4", 84],
] as const;

export async function Ai() {
  const t = await getTranslations("lp.ai");
  const chips = t.raw("chips") as string[];
  const items = t.raw("items") as [string, string][];
  return (
    <section id="ai" aria-labelledby="ai-title" className="night">
      <div className="wrap">
        <div className="kicker">
          <span>{t("label")}</span>
          <span className="rule" />
          <span className="badge-dark">{t("badge")}</span>
        </div>
        <h2 id="ai-title" data-reveal="" className="h2" style={{ maxWidth: "15ch" }}>
          {t.rich("title", richTags)}
        </h2>
        <div className="g2 c75" style={{ marginTop: 64 }}>
          <div data-reveal="" style={{ border: "1px solid #2a2c33", borderRadius: 10, padding: "clamp(16px,3vw,28px)", display: "flex", flexDirection: "column", gap: 16, background: "#17181d" }}>
            <div style={{ alignSelf: "flex-end", maxWidth: "85%", background: "var(--paper)", color: "var(--ink)", borderRadius: "10px 10px 2px 10px", padding: "12px 16px", fontSize: 16 }}>
              {t("question")}
              <div className="mono muted" style={{ fontSize: 10, textAlign: "right", marginTop: 4 }}>{t("who")}</div>
            </div>
            <div style={{ border: "1px solid #2a2c33", borderRadius: 10, padding: 20, background: "#121317" }}>
              <div className="mono" style={{ fontSize: 11, letterSpacing: ".06em", color: "#a3a6ad" }}>{t("head")}</div>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "8px 16px", marginTop: 12 }}>
                <span style={{ fontSize: "clamp(40px,5vw,60px)", fontWeight: 600, letterSpacing: "-0.04em", lineHeight: 1 }}>418 900</span>
                <span style={{ fontSize: 18, color: "#a3a6ad" }}>TJS</span>
                <span className="mono" style={{ fontSize: 12, border: "1px solid #3a3c44", borderRadius: 4, padding: "2px 6px" }}>{t("delta")}</span>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 10, alignItems: "end", height: 96, marginTop: 24, borderBottom: "1px solid #2a2c33" }}>
                {AI_BARS.map(([v, h], i) => (
                  <div key={v} className="bar">
                    <span className="mono" style={{ fontSize: 10, color: i === 3 ? "var(--paper)" : "#a3a6ad" }}>{v}</span>
                    <i style={{ height: `${h}%`, background: i === 3 ? "#5d63e6" : "#3a3c44" }} />
                  </div>
                ))}
              </div>
              <div className="bar-x" style={{ gap: 10, color: "#a3a6ad" }}>
                <span>1–7</span>
                <span>8–14</span>
                <span>15–21</span>
                <span>22–30</span>
              </div>
              <p style={{ margin: "18px 0 0", fontSize: 15, lineHeight: 1.55, color: "#d6d7db", textWrap: "pretty" }}>{t("answer")}</p>
              <div className="mono" style={{ fontSize: 10, letterSpacing: ".04em", color: "#a3a6ad", marginTop: 14 }}>{t("source")}</div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {chips.map((c) => (
                <span key={c} style={{ border: "1px solid #2a2c33", borderRadius: 6, padding: "8px 12px", fontSize: 14, color: "#d6d7db" }}>{c}</span>
              ))}
            </div>
          </div>
          <div>
            <p data-reveal="" style={{ margin: 0, fontSize: 18, lineHeight: 1.55, color: "#a3a6ad", maxWidth: "44ch", textWrap: "pretty" }}>{t("lead")}</p>
            <ol className="ai-list">
              {items.map(([h, d], i) => (
                <li key={h}>
                  <span className="mono" style={{ fontSize: 12, color: "#a3a6ad", paddingTop: 3 }}>{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <div style={{ fontSize: 18, fontWeight: 500 }}>{h}</div>
                    <div style={{ fontSize: 15, color: "#a3a6ad", marginTop: 2 }}>{d}</div>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

function Node({ cap, title, sub, strong }: { cap: string; title: string; sub: string; strong?: boolean }) {
  return (
    <div className={`node${strong ? " strong" : ""}`}>
      <div className="cap10">{cap}</div>
      <div style={{ fontWeight: 600, marginTop: 6 }}>{title}</div>
      <div className="muted" style={{ fontSize: 13 }}>{sub}</div>
    </div>
  );
}

export async function Automation() {
  const t = await getTranslations("lp.auto");
  const rows = t.raw("rows") as [string, string, string, string, string][];
  return (
    <section aria-labelledby="auto-title" className="sec">
      <Kicker>{t("label")}</Kicker>
      <div className="split">
        <h2 id="auto-title" data-reveal="" className="h2" style={{ maxWidth: "13ch" }}>
          {t.rich("title", richTags)}
        </h2>
        <p data-reveal="" className="lead" style={{ maxWidth: "44ch" }}>{t("lead")}</p>
      </div>

      <div data-reveal="" className="canvas">
        <div className="flow">
          <Node cap={t("trigger")} title={t("triggerT")} sub={t("triggerS")} />
          <span aria-hidden="true" className="conn" />
          <Node cap={t("cond")} title={t("condT")} sub={t("condS")} strong />
          <span aria-hidden="true" className="conn" />
          <div className="acts">
            <Node cap={t("action")} title={t("a1T")} sub={t("a1S")} />
            <Node cap={t("action")} title={t("a2T")} sub={t("a2S")} />
          </div>
        </div>
        <div style={{ marginTop: 32, display: "flex", flexWrap: "wrap", gap: 8 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, background: "#fff", border: "1px solid var(--line)", borderRadius: 6, padding: "8px 12px", fontSize: 13 }}>
            <span className="cap10">{t("robot")}</span>
            {t("robotText")}
          </span>
        </div>
      </div>

      <div data-reveal="" className="card" style={{ marginTop: 16, overflowX: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 20px", borderBottom: "1px solid var(--line)", fontSize: 14 }}>
          <span style={{ fontWeight: 600 }}>{t("runs")}</span>
          <span className="mono muted" style={{ fontSize: 11 }}>{t("last3")}</span>
        </div>
        <div className="log" style={{ minWidth: 620 }}>
          {rows.map(([id, when, what, res, kind]) => (
            <div key={id} style={{ gridTemplateColumns: "64px 110px 1fr 70px" }}>
              <span className="muted">{id}</span>
              <span className="muted">{when}</span>
              <span className={kind === "skip" ? "muted" : undefined}>{what}</span>
              <span className={kind === "skip" ? "muted" : undefined} style={{ textAlign: "right" }}>{res}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export async function Money() {
  const t = await getTranslations("lp.money");
  const list = t.raw("list") as [string, string][];
  const lines = t.raw("lines") as [string, string][];
  const events = t.raw("events") as [string, string, string][];
  return (
    <section aria-labelledby="money-title" className="sec">
      <Kicker>{t("label")}</Kicker>
      <div className="g2 c57">
        <div>
          <h2 id="money-title" data-reveal="" className="h2" style={{ maxWidth: "12ch" }}>
            {t.rich("title", richTags)}
          </h2>
          <p data-reveal="" className="lead" style={{ marginTop: 24, maxWidth: "40ch" }}>{t("lead")}</p>
          <dl className="dl" style={{ margin: "48px 0 0", borderTop: "1px solid var(--ink)" }}>
            {list.map(([k, v]) => (
              <div key={k} data-reveal="">
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <article data-reveal="" aria-label={t("invoiceAria")} className="card shadow-3" style={{ padding: "clamp(20px,3vw,36px)", fontSize: 14 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
            <div>
              <div className="cap">{t("invoice")}</div>
              <div style={{ fontSize: 24, fontWeight: 600, letterSpacing: "-0.02em", marginTop: 4 }}>№ 2026-0418</div>
            </div>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6, border: "1px solid var(--accent)", color: "var(--accent)", borderRadius: 5, padding: "4px 10px", fontSize: 13, fontWeight: 500 }}>
              <span style={{ width: 6, height: 6, borderRadius: "50%", background: "var(--accent)" }} />
              {t("partial")}
            </span>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 24, paddingTop: 16, borderTop: "1px solid var(--line)" }}>
            <div>
              <div className="cap10">{t("from")}</div>
              <div style={{ marginTop: 4 }}>
                {t("fromName")}
                <br />
                <span className="muted">{t("fromCity")}</span>
              </div>
            </div>
            <div>
              <div className="cap10">{t("to")}</div>
              <div style={{ marginTop: 4 }}>
                {t("toName")}
                <br />
                <span className="muted">{t("toCity")}</span>
              </div>
            </div>
          </div>
          <table className="tbl" style={{ marginTop: 24 }}>
            <thead>
              <tr>
                <th style={{ paddingBottom: 8 }}>{t("item")}</th>
                <th style={{ paddingBottom: 8, textAlign: "right" }}>{t("amount")}</th>
              </tr>
            </thead>
            <tbody>
              {lines.map(([n, s]) => (
                <tr key={n}>
                  <td style={{ padding: "9px 0" }}>{n}</td>
                  <td className="num" style={{ fontSize: 13 }}>{s}</td>
                </tr>
              ))}
              <tr className="total">
                <td style={{ padding: "12px 0", fontWeight: 600 }}>{t("total")}</td>
                <td className="num" style={{ fontSize: 15, fontWeight: 500 }}>17 200</td>
              </tr>
              <tr style={{ borderTop: 0 }}>
                <td className="muted" style={{ padding: "0 0 4px" }}>{t("due")}</td>
                <td className="num" style={{ fontSize: 15, fontWeight: 500, color: "var(--accent)" }}>7 200</td>
              </tr>
            </tbody>
          </table>
          <div style={{ marginTop: 24, paddingTop: 16, borderTop: "1px solid var(--line)" }}>
            <div className="cap10" style={{ marginBottom: 8 }}>{t("history")}</div>
            <div className="mono" style={{ fontSize: 12, display: "flex", flexDirection: "column", gap: 6 }}>
              {events.map(([d, what, v], i) => (
                <div key={d} style={{ display: "grid", gridTemplateColumns: "56px 1fr auto", gap: 12 }}>
                  <span className="muted">{d}</span>
                  <span>{what}</span>
                  <span className={i === 2 ? "muted" : undefined}>{v}</span>
                </div>
              ))}
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}

export async function Leads() {
  const t = await getTranslations("lp.leads");
  const list = t.raw("list") as [string, string][];
  const days = t.raw("days") as [string, string][];
  const phoneTop = (
    <div style={{ height: 28, display: "flex", justifyContent: "center", alignItems: "center" }}>
      <span style={{ width: 64, height: 6, borderRadius: 3, background: "var(--line)" }} />
    </div>
  );
  const fields: [string, string, boolean?][] = [
    [t("fName"), t("fNameV")],
    [t("fPhone"), "+992 93 5__ __ __", true],
    [t("fAge"), t("fAgeV")],
  ];

  return (
    <section aria-labelledby="leads-title" className="sec">
      <Kicker>{t("label")}</Kicker>
      <div className="g2 c75 leads-grid">
        <div className="phones">
          <div data-reveal="" className="phone" role="img" aria-label={t("phone1Aria")}>
            <div aria-hidden="true">
              {phoneTop}
              <div style={{ padding: "10px 16px 14px", borderBottom: "1px solid var(--line)" }}>
                <div className="mono muted" style={{ fontSize: 9, letterSpacing: ".06em" }}>{t("clinic")}</div>
                <div style={{ fontWeight: 600, fontSize: 17, letterSpacing: "-0.02em", marginTop: 4 }}>{t("booking")}</div>
              </div>
              <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 12, flex: 1 }}>
                <div className="field" style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>{t("service")}</span>
                  <span className="muted">{t("minutes")}</span>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 4, textAlign: "center" }}>
                  {days.map(([d, n], i) => (
                    <div
                      key={n}
                      style={{
                        border: `1px solid ${i === 2 ? "var(--ink)" : "var(--line)"}`,
                        background: i === 2 ? "var(--ink)" : undefined,
                        color: i === 2 ? "var(--paper)" : i === 3 ? "var(--muted)" : undefined,
                        borderRadius: 6,
                        padding: "6px 0",
                      }}
                    >
                      <div style={{ fontSize: 9, color: i === 2 ? "#a3a6ad" : "var(--muted)" }}>{d}</div>
                      {n}
                    </div>
                  ))}
                </div>
                <div className="mono" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, fontSize: 12, textAlign: "center" }}>
                  {["09:30", "11:00", "14:30", "16:00"].map((s, i) => (
                    <span key={s} style={{ border: `1px solid ${i === 0 ? "var(--accent)" : "var(--line)"}`, color: i === 0 ? "var(--accent)" : undefined, borderRadius: 6, padding: "8px 0" }}>{s}</span>
                  ))}
                </div>
                <div style={{ flex: 1 }} />
                <div style={{ background: "var(--accent)", color: "#fff", borderRadius: 8, height: 42, display: "grid", placeItems: "center", fontWeight: 500 }}>{t("bookBtn")}</div>
              </div>
            </div>
          </div>
          <div data-reveal="" data-delay="100" className="phone" style={{ marginTop: 40 }} role="img" aria-label={t("phone2Aria")}>
            <div aria-hidden="true">
              {phoneTop}
              <div style={{ padding: "10px 16px 14px", borderBottom: "1px solid var(--line)" }}>
                <div className="mono muted" style={{ fontSize: 9, letterSpacing: ".06em" }}>{t("academy")}</div>
                <div style={{ fontWeight: 600, fontSize: 17, letterSpacing: "-0.02em", marginTop: 4 }}>{t("trial")}</div>
              </div>
              <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10, flex: 1 }}>
                {fields.map(([label, value, focus]) => (
                  <div key={label}>
                    <div className="muted" style={{ fontSize: 10, marginBottom: 4 }}>{label}</div>
                    <div className={`field${focus ? " mono" : ""}`} style={focus ? { borderColor: "var(--accent)", fontSize: 12 } : undefined}>{value}</div>
                  </div>
                ))}
                <div>
                  <div className="muted" style={{ fontSize: 10, marginBottom: 4 }}>{t("fBranch")}</div>
                  <div className="field" style={{ display: "flex", justifyContent: "space-between" }}>
                    {t("fBranchV")}
                    <span className="muted">▾</span>
                  </div>
                </div>
                <div style={{ flex: 1 }} />
                <div style={{ background: "var(--accent)", color: "#fff", borderRadius: 8, height: 42, display: "grid", placeItems: "center", fontWeight: 500 }}>{t("sendBtn")}</div>
              </div>
            </div>
          </div>
        </div>
        <div>
          <h2 id="leads-title" data-reveal="" className="h2" style={{ maxWidth: "12ch" }}>
            {t.rich("title", richTags)}
          </h2>
          <p data-reveal="" className="lead" style={{ marginTop: 24, maxWidth: "40ch" }}>{t("lead")}</p>
          <ul className="list-rows">
            {list.map(([a, b]) => (
              <li key={a}>
                <span>{a}</span>
                <span className="mono muted" style={{ fontSize: 12 }}>{b}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

// Per role, one letter per module: f full, o own records, r read only, n none.
const ACCESS = ["fffffff", "fffffff", "fffrffn", "ooonron", "rrfnnnn", "ooonnnn", "rrrrrrn"];

export async function Roles() {
  const t = await getTranslations("lp.roles");
  const modules = t.raw("modules") as string[];
  const roles = t.raw("roles") as string[];
  const log = t.raw("log") as [string, string, string, string][];
  return (
    <section aria-labelledby="roles-title" className="sec">
      <Kicker>{t("label")}</Kicker>
      <div className="split">
        <h2 id="roles-title" data-reveal="" className="h2" style={{ maxWidth: "14ch" }}>
          {t.rich("title", richTags)}
        </h2>
        <p data-reveal="" className="lead" style={{ maxWidth: "40ch" }}>{t("lead")}</p>
      </div>
      <div data-reveal="" className="card" style={{ marginTop: 56, overflowX: "auto" }}>
        <table className="matrix">
          <caption className="sr-only">{t("caption")}</caption>
          <thead>
            <tr>
              <th scope="col" style={{ textAlign: "left", padding: "16px 20px" }}>{t("role")}</th>
              {modules.map((m) => (
                <th key={m} scope="col">{m}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {roles.map((r, ri) => (
              <tr key={r}>
                <th scope="row" style={{ textAlign: "left", fontWeight: 500, padding: "13px 20px" }}>{r}</th>
                {ACCESS[ri].split("").map((c, ci) => (
                  <td key={ci} style={{ color: c === "r" ? "var(--muted)" : c === "n" ? "var(--faint)" : "var(--ink)" }}>
                    {c === "f" ? (
                      <span role="img" aria-label={t("full")}>
                        <CheckIcon stroke="var(--ink)" style={{ verticalAlign: "middle" }} />
                      </span>
                    ) : c === "o" ? (
                      t("own")
                    ) : c === "r" ? (
                      t("read")
                    ) : (
                      "—"
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div data-reveal="" className="card" style={{ marginTop: 16, overflowX: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 20px", borderBottom: "1px solid var(--line)", fontSize: 14 }}>
          <span style={{ fontWeight: 600 }}>{t("audit")}</span>
          <span className="mono muted" style={{ fontSize: 11 }}>{t("allBranches")}</span>
        </div>
        <div className="log" style={{ minWidth: 640 }}>
          {log.map(([when, who, what, kind]) => (
            <div key={when + what} style={{ gridTemplateColumns: "110px 130px 1fr", padding: "9px 20px" }}>
              <span className="muted">{when}</span>
              <span className={kind === "muted" ? "muted" : undefined}>{who}</span>
              <span>{what}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export async function Start() {
  const t = await getTranslations("lp.start");
  const steps = t.raw("steps") as [string, string, string][];
  return (
    <section aria-labelledby="start-title" className="sec">
      <Kicker>{t("label")}</Kicker>
      <h2 id="start-title" data-reveal="" className="h2" style={{ maxWidth: "14ch" }}>
        {t.rich("title", richTags)}
      </h2>
      <ol className="start">
        {steps.map(([time, h, p], i) => (
          <li key={h} data-reveal="" data-delay={String(i * 80)}>
            <div className="big-n">{String(i + 1).padStart(2, "0")}</div>
            <div className="mono muted" style={{ fontSize: 12, letterSpacing: ".06em", marginTop: 24 }}>{time}</div>
            <h3 style={{ margin: "8px 0 0", fontSize: 22, fontWeight: 600, letterSpacing: "-0.02em" }}>{h}</h3>
            <p className="muted" style={{ margin: "8px 0 0", fontSize: 16, textWrap: "pretty" }}>{p}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export async function FinalCta() {
  const t = await getTranslations("lp.cta");
  return (
    <section aria-labelledby="cta-title" className="cta">
      <div>
        <h2 id="cta-title" data-reveal="" className="h2" style={{ fontSize: "clamp(44px,7vw,96px)", lineHeight: 0.98, letterSpacing: "-0.035em" }}>
          {t.rich("title", richTags)}
        </h2>
        <div data-reveal="" data-delay="100" style={{ display: "flex", flexDirection: "column", gap: 14, alignItems: "flex-start" }}>
          <Link href="/register" prefetch={false} className="btn btn-primary" style={{ height: 56, padding: "0 26px", fontSize: 17 }}>
            {t("try")}
            <ArrowIcon />
          </Link>
          <span className="note">{t("note")}</span>
        </div>
      </div>
    </section>
  );
}

export async function LandingFooter() {
  const [t, tn] = await Promise.all([getTranslations("lp.footer"), getTranslations("lp.nav")]);
  return (
    <footer className="footer">
      <div className="wrap" style={{ paddingTop: 64, paddingBottom: 32 }}>
        <div className="foot-grid">
          <div>
            <div className="logo">
              <LogoMark />
              Business OS
            </div>
            <p className="muted" style={{ margin: "16px 0 0", fontSize: 15, maxWidth: "30ch" }}>{t("tagline")}</p>
            <Langs className="foot-langs" label={tn("language")} />
          </div>
          <nav aria-label={t("product")}>
            <div className="cap" style={{ marginBottom: 14 }}>{t("product")}</div>
            <ul className="foot-list">
              <li><a href="#branches">{t("branches")}</a></li>
              <li><a href="#inbox">{t("inbox")}</a></li>
              <li><a href="#ai">{t("ai")}</a></li>
              <li><a href="#pricing">{t("pricing")}</a></li>
            </ul>
          </nav>
          <nav aria-label={t("account")}>
            <div className="cap" style={{ marginBottom: 14 }}>{t("account")}</div>
            <ul className="foot-list">
              <li><Link href="/login" prefetch={false}>{t("login")}</Link></li>
              <li><Link href="/register" prefetch={false}>{t("register")}</Link></li>
            </ul>
          </nav>
          <nav aria-label={t("help")}>
            <div className="cap" style={{ marginBottom: 14 }}>{t("help")}</div>
            <ul className="foot-list">
              <li><a href="#faq">{t("faq")}</a></li>
            </ul>
          </nav>
        </div>
        <div className="muted" style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 16, marginTop: 64, paddingTop: 24, borderTop: "1px solid var(--line)", fontSize: 13 }}>
          <span>{t("rights", { year: new Date().getFullYear() })}</span>
          <span className="mono" style={{ fontSize: 12, letterSpacing: ".06em" }}>{t("made")}</span>
        </div>
      </div>
    </footer>
  );
}
