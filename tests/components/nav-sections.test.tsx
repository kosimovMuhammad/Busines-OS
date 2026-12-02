import { describe, expect, it } from "vitest";
import { navEntries, settingsNavGroups, type NavItem } from "@/components/layout/nav-config";
import { filterNavEntries } from "@/components/layout/nav-filter";

const links = (entries = navEntries) =>
  entries.flatMap((e) => (e.kind === "link" ? [e.item] : e.kind === "group" ? e.group.items : [])) as NavItem[];

describe("Nexus OS sidebar", () => {
  it("daily pages on top, a CRM section, then folding groups", () => {
    const shape = navEntries.map((e) => (e.kind === "link" ? e.item.href : e.kind === "group" ? e.group.key : `#${e.titleKey}`));
    expect(shape).toEqual([
      "/dashboard", "/communications", "/tasks", "/calendar", "/calls", "/files",
      "#crmSection", "/contacts", "/companies", "/deals", "/booking",
      "marketing", "ai", "finance", "insights", "team",
    ]);
    // every page has its own item now: no merged tabs
    expect(links().every((i) => !i.tabs?.length)).toBe(true);
  });

  it("automation is under Marketing, not in the Settings column (design E24)", () => {
    const marketing = navEntries.find((e) => e.kind === "group" && e.group.key === "marketing");
    expect(marketing?.kind === "group" && marketing.group.items.some((i) => i.href === "/automation")).toBe(true);
    expect(settingsNavGroups.flatMap((g) => g.items).some((i) => i.href === "/automation")).toBe(false);
  });

  it("drops pages the user may not open, and a section label with nothing under it", () => {
    const keys = new Set(["dashboard.read", "tasks.read"]);
    const visible = filterNavEntries(navEntries, "Owner", (k) => keys.has(k));
    expect(visible.some((e) => e.kind === "section")).toBe(false);
    const insights = visible.find((e) => e.kind === "group" && e.group.key === "insights");
    expect(insights).toBeUndefined();
    // attendance is read with dashboard.read: the Team group stays
    const team = visible.find((e) => e.kind === "group" && e.group.key === "team");
    expect(team?.kind === "group" && team.group.items.map((i) => i.href)).toEqual(["/attendance"]);
  });
});
