import { describe, expect, it } from "vitest";
import { describeContactChange, describeDealChange, parseDiff } from "@/lib/deals/activity";

// The deal feed turns audit JSON into sentences and drops bookkeeping-only changes.

describe("deal activity", () => {
  it("reads a value change and ignores UpdatedAt / RowVersion", () => {
    const diff = parseDiff(
      '{"Value":{"after":7401.25,"before":12000},"UpdatedAt":{"after":"2026-11-18","before":"2026-11-13"},"RowVersion":{"after":"a","before":"b"}}'
    )!;
    expect(describeDealChange(diff)).toEqual([{ kind: "value", from: 12000, to: 7401.25 }]);
  });

  it("an entry that only touched bookkeeping fields says nothing", () => {
    expect(describeDealChange(parseDiff('{"UpdatedAt":{"after":"x","before":"y"}}')!)).toEqual([]);
  });

  it("leaves stage moves (and the probability they reset) to the stage history", () => {
    const diff = parseDiff('{"StageId":{"after":"s2","before":"s1"},"Stage":{"after":2,"before":1},"Probability":{"after":50,"before":10}}')!;
    expect(describeDealChange(diff)).toEqual([]);
  });

  it("knows a newly created deal and owner changes", () => {
    expect(describeDealChange(parseDiff('{"Title":{"after":"Warehouse","before":null},"Value":{"after":5,"before":null}}')!)).toEqual([
      { kind: "created", title: "Warehouse" },
    ]);
    expect(describeDealChange(parseDiff('{"OwnerId":{"after":"u1","before":null}}')!)).toEqual([{ kind: "owner", userId: "u1" }]);
  });

  it("names the client fields that changed, once each", () => {
    expect(describeContactChange(parseDiff('{"FirstName":{"after":"Ali","before":"Aly"},"LastName":{"after":"V","before":"W"},"Phone":{"after":"1","before":"2"}}')!)).toEqual([
      { kind: "contactFields", fields: ["name", "phone"] },
    ]);
  });

  it("plain text is not a diff", () => {
    expect(parseDiff("Called the client")).toBeNull();
    expect(parseDiff('["a"]')).toBeNull();
  });
});
