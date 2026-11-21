import { describe, expect, it } from "vitest";
import { navEntries, navItemMatches, settingsNavGroups, type NavItem } from "@/components/layout/nav-config";
import { filterNavEntries } from "@/components/layout/nav-filter";

const links = (entries = navEntries) =>
  entries.flatMap((e) => (e.kind === "link" ? [e.item] : e.group.items)) as NavItem[];

describe("compact sidebar", () => {
  it("merges related pages into one item with tabs and drops one-item groups", () => {
    const hrefs = navEntries.map((e) => (e.kind === "link" ? e.item.href : e.group.key));
    expect(hrefs).toEqual(["/dashboard", "/communications", "/ai", "/contacts", "/deals", "/tasks", "/invoices", "marketing", "insights"]);

    const clients = links().find((i) => i.href === "/contacts")!;
    expect(clients.titleKey).toBe("clients");
    expect(clients.tabs!.map((t) => t.href)).toEqual(["/contacts", "/companies"]);
    expect(navItemMatches(clients, "/companies/42")).toBe(true);
    expect(links().find((i) => i.href === "/tasks")!.tabs!.map((t) => t.href)).toEqual(["/tasks", "/calendar"]);
  });

  it("automation moved to Settings", () => {
    expect(links().some((i) => i.href === "/automation")).toBe(false);
    expect(settingsNavGroups.flatMap((g) => g.items).some((i) => i.href === "/automation")).toBe(true);
  });

  it("a merged item keeps only the tabs the user may open and points at the first one", () => {
    // no analytics.read: Reports and Client analytics go, Attendance (dashboard.read) stays under Analytics
    const keys = new Set(["dashboard.read", "contacts.read", "tasks.read"]);
    const insights = filterNavEntries(navEntries, "Owner", (k) => keys.has(k)).find(
      (e) => e.kind === "group" && e.group.key === "insights"
    );
    expect(insights?.kind === "group" && insights.group.href).toBe("/insights");
    expect(insights?.kind === "group" && insights.group.items.map((i) => i.href)).toEqual(["/attendance"]);

    // no calendar.read: Tasks without the Meetings tab
    const tasks = links(filterNavEntries(navEntries, "Owner", (k) => keys.has(k))).find((i) => i.href === "/tasks")!;
    expect(tasks.tabs!.map((t) => t.href)).toEqual(["/tasks"]);
  });
});
