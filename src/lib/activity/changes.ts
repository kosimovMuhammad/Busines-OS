// Readable "field: before → after" lines out of a stored activity change set ({ field: { before, after } }).

const NOISE =
  /^(UpdatedAt|CreatedAt|RowVersion|Last\w*NotifiedAt|Id|CompanyId|StageId|OwnerId|ContactId|PipelineId|BranchId|ClientCompanyId|DealId|AssignedToId|CreatedById)$/i;

/** DealStage as the API stores it (enum order). */
const DEAL_STAGES = ["Lead", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];

const short = (v: unknown) => {
  if (v === null || v === undefined || v === "") return "—";
  if (Array.isArray(v)) return v.length ? v.join(", ") : "—";
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return v.slice(0, 10);
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return s.length > 40 ? s.slice(0, 39) + "…" : s;
};

export type ChangeLabels = {
  /** a field's display name ("Stage" → "Этап"); return the key itself when unknown */
  field?: (key: string) => string;
  /** a deal stage's display name ("Proposal" → "КП") */
  stage?: (stage: string) => string;
};

/** Up to `max` changed fields as "Field: before → after", joined with " · "; "" when nothing readable. */
export function describeChanges(json: string | null | undefined, max = 2, labels: ChangeLabels = {}): string {
  if (!json) return "";
  try {
    const v = JSON.parse(json) as Record<string, unknown>;
    if (!v || typeof v !== "object") return "";
    const value = (key: string, x: unknown) => {
      if (/^stage$/i.test(key) && typeof x === "number" && DEAL_STAGES[x]) {
        return labels.stage ? labels.stage(DEAL_STAGES[x]) : DEAL_STAGES[x];
      }
      if (/^stage$/i.test(key) && typeof x === "string" && labels.stage) return labels.stage(x);
      return short(x);
    };
    return Object.entries(v)
      .filter(([k]) => !NOISE.test(k))
      .map(([k, x]) => {
        const name = labels.field ? labels.field(k) : k;
        if (x && typeof x === "object" && ("after" in x || "before" in x)) {
          const o = x as { before?: unknown; after?: unknown };
          const before = value(k, o.before);
          const after = value(k, o.after);
          return before === after ? "" : `${name}: ${before} → ${after}`;
        }
        return `${name}: ${value(k, x)}`;
      })
      .filter(Boolean)
      .slice(0, max)
      .join(" · ");
  } catch {
    return "";
  }
}
