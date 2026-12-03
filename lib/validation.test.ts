import { describe, expect, it } from "vitest";
import {
  aspirantCreateSchema,
  contactSchema,
  pollCreateSchema,
  voteSchema,
} from "./validation";

describe("request validation", () => {
  it("normalizes poll input", () => {
    expect(
      pollCreateSchema.parse({
        name: "  County poll  ",
        description: "  Public opinion  ",
        position: "Senator",
        endsAt: "2099-12-06T00:00:00+03:00",
        location: { countyCode: "044" },
      }),
    ).toEqual({
      name: "County poll",
      description: "Public opinion",
      position: "Senator",
      status: "draft",
      endsAt: "2099-12-06T00:00:00+03:00",
      location: { province: "Nyanza", countyCode: "044", constituencyCode: "", wardCode: "" },
    });
  });

  it.each([undefined, "", "invalid", "2020-01-01T00:00:00Z", "2099-12-06T00:00"])("requires a future closing time with timezone: %s", (endsAt) => {
    expect(pollCreateSchema.safeParse({ name: "Poll", position: "MCA", endsAt, location: { countyCode: "044", constituencyCode: "253", wardCode: "1261" } }).success).toBe(false);
  });

  it("rejects non-HTTPS candidate images", () => {
    expect(() =>
      aspirantCreateSchema.parse({
        pollId: "poll-1",
        name: "A Candidate",
        position: "Senator",
        imageUrl: "javascript:alert(1)",
      }),
    ).toThrow();
  });

  it("requires both vote identifiers", () => {
    expect(() => voteSchema.parse({ pollId: "", aspirantId: "candidate-1", turnstileToken: "token" })).toThrow();
  });

  it("requires human verification for a valid ballot", () => {
    expect(() => voteSchema.parse({ pollId: "poll-1", aspirantId: "candidate-1" })).toThrow();
    expect(voteSchema.parse({ pollId: "poll-1", aspirantId: "candidate-1", turnstileToken: "token" }).turnstileToken).toBe("token");
  });

  it("normalizes valid contact messages", () => {
    expect(
      contactSchema.parse({
        name: "  Jane Doe  ",
        email: "jane@example.com",
        message: "  I would like to discuss a community poll.  ",
        website: "",
        elapsedMs: 1_000,
      }),
    ).toMatchObject({
      name: "Jane Doe",
      email: "jane@example.com",
      message: "I would like to discuss a community poll.",
    });
  });

  it("rejects invalid contact details", () => {
    expect(() =>
      contactSchema.parse({
        name: "Jane",
        email: "not-an-email",
        message: "Too short",
        website: "",
        elapsedMs: 1_000,
      }),
    ).toThrow();
  });
});
