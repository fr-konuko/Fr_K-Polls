import { describe, expect, it } from "vitest";
import { effectivePoll, isPollOpen, nairobiDeadline, nextClosingPoll, remainingTime } from "./poll-time";
import type { Poll } from "./types";

const end = "2026-12-05T21:00:00.000Z";
const poll: Poll = { id: "one", name: "Poll", description: "", status: "active", endsAt: end, createdAt: null };

describe("poll deadlines", () => {
  it("stops accepting votes at the exact deadline and fails closed without one", () => {
    const now = Date.parse(end);
    expect(isPollOpen(poll, now - 1)).toBe(true);
    expect(isPollOpen(poll, now)).toBe(false);
    expect(isPollOpen({ ...poll, endsAt: null }, now - 1)).toBe(false);
    expect(effectivePoll(poll, now)).toMatchObject({ status: "closed", closedAt: end });
  });

  it("shows only the soonest open poll, including switching after it expires", () => {
    const next = { ...poll, id: "two", endsAt: "2026-12-06T21:00:00.000Z" };
    const closed = { ...poll, id: "closed", status: "closed" as const };
    expect(nextClosingPoll([next, closed, poll], Date.parse(end) - 1)?.id).toBe("one");
    expect(nextClosingPoll([next, poll], Date.parse(end))?.id).toBe("two");
  });

  it("breaks a countdown into days, hours, minutes, seconds and never goes negative", () => {
    expect(remainingTime(end, Date.parse(end) - (86400 + 7200 + 180 + 4) * 1000)).toEqual({ days: 1, hours: 2, minutes: 3, seconds: 4 });
    expect(remainingTime(end, Date.parse(end) + 1000)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  });

  it("interprets Saturday midnight as the end of Saturday in Nairobi", () => {
    expect(new Date(nairobiDeadline("2026-12-06T00:00")).toISOString()).toBe(end);
    expect(nairobiDeadline("invalid")).toBe("");
  });
});
