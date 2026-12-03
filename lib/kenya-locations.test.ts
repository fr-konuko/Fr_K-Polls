import { describe, expect, it } from "vitest";
import { availableAreas, counties, constituencies, wards, provinces, emptyLocation, emptyPollFilters, filterPolls, locationLabel, readLocation, resolveLocation, selectArea, wardOptionLabel } from "./kenya-locations";
import { pollCreateSchema, pollLocationSchema } from "./validation";
import type { Poll } from "./types";

const wardSelection = { countyCode: "044", constituencyCode: "253", wardCode: "1261" };
const makePoll = (id: string, location: Poll["location"]): Poll => ({ id, name: id, description: "", status: "active", createdAt: null, endsAt: "2099-01-01T00:00:00Z", location });

describe("Kenya electoral geography", () => {
  it("contains all electoral counties, constituencies, and County Assembly Wards with unique codes and valid parents", () => {
    expect([provinces.length, counties.length, constituencies.length, wards.length]).toEqual([8, 47, 290, 1450]);
    const countyCodes = new Set(counties.map((row) => row.code));
    const constituencyCodes = new Set(constituencies.map((row) => row.code));
    expect(countyCodes.size).toBe(47);
    expect(constituencyCodes.size).toBe(290);
    expect(new Set(wards.map((row) => row.code)).size).toBe(1450);
    expect(constituencies.every((row) => countyCodes.has(row.countyCode))).toBe(true);
    expect(wards.every((row) => constituencyCodes.has(row.constituencyCode))).toBe(true);
    expect(wards.every((row) => Object.keys(row).sort().join(",") === "code,constituencyCode,name")).toBe(true);
  });

  it("links North Kamagambo County Assembly Ward to Rongo constituency in Migori county", () => {
    const ward = wards.find((row) => row.code === "1261")!;
    expect(ward.name.toLowerCase()).toBe("north kamagambo");
    expect(ward.constituencyCode).toBe("253");
    expect(constituencies.find((row) => row.code === "253")).toMatchObject({ name: "Rongo", countyCode: "044" });
    expect(counties.find((row) => row.code === "044")).toMatchObject({ name: "Migori", province: "Nyanza" });
  });

  it("shows all wards nationally, regionally, or within a county without requiring a constituency", () => {
    expect(availableAreas(emptyLocation).wards).toHaveLength(1450);
    const nyanza = availableAreas({ ...emptyLocation, province: "Nyanza" });
    expect(nyanza.counties).toHaveLength(6);
    expect(nyanza.constituencies).toHaveLength(42);
    expect(nyanza.wards).toHaveLength(210);
    const migori = availableAreas({ ...emptyLocation, province: "Nyanza", countyCode: "044" });
    expect(migori.constituencies).toHaveLength(8);
    expect(migori.wards).toHaveLength(40);
    expect(migori.wards.some((ward) => ward.code === "1261")).toBe(true);
    const rongo = availableAreas({ ...emptyLocation, province: "Nyanza", countyCode: "044", constituencyCode: "253" });
    expect(rongo.wards.map((ward) => ward.code).sort()).toEqual(["1261", "1262", "1263", "1264"]);
  });

  it("fills in electoral parents when a constituency or ward is chosen directly", () => {
    const north = selectArea(emptyLocation, "wardCode", "1261");
    expect(north).toEqual({ province: "Nyanza", ...wardSelection });
    expect(selectArea(emptyLocation, "constituencyCode", "253")).toEqual({ ...north, wardCode: "" });
    expect(selectArea(north, "constituencyCode", "")).toEqual({ ...north, constituencyCode: "", wardCode: "" });
    expect(selectArea(north, "countyCode", "001")).toEqual({ province: "Coast", countyCode: "001", constituencyCode: "", wardCode: "" });
    expect(selectArea(north, "province", "Western")).toEqual({ ...emptyLocation, province: "Western" });
  });

  it("shows the complete electoral path and identifies wards by their parent when needed", () => {
    expect(locationLabel(resolveLocation(wardSelection))).toBe("Nyanza / Migori / Rongo / North Kamagambo");
    expect(locationLabel(resolveLocation({ ...wardSelection, wardCode: "" }))).toBe("Nyanza / Migori / Rongo");
    expect(wardOptionLabel(wards.find((ward) => ward.code === "1261")!, true)).toBe("North Kamagambo — Rongo, Migori");
  });

  it.each([
    { countyCode: "001", constituencyCode: "253", wardCode: "1261" },
    { countyCode: "044", constituencyCode: "254", wardCode: "1261" },
    { countyCode: "999", constituencyCode: "", wardCode: "" },
    { countyCode: "", constituencyCode: "", wardCode: "1261" },
  ])("rejects forged or mismatched parent relationships: %j", (selection) => {
    expect(resolveLocation(selection)).toBeNull();
    expect(pollLocationSchema("MCA").safeParse(selection).success).toBe(false);
  });

  it("requires the appropriate electoral level for each poll position", () => {
    expect(pollLocationSchema("President").safeParse({}).success).toBe(true);
    expect(pollLocationSchema("President").safeParse(wardSelection).success).toBe(false);
    for (const position of ["Governor", "Senator", "Women Representative"] as const) {
      expect(pollLocationSchema(position).safeParse({ countyCode: "044" }).success).toBe(true);
      expect(pollLocationSchema(position).safeParse(wardSelection).success).toBe(false);
    }
    expect(pollLocationSchema("Member of Parliament").safeParse({ countyCode: "044", constituencyCode: "253" }).success).toBe(true);
    expect(pollLocationSchema("Member of Parliament").safeParse(wardSelection).success).toBe(false);
    expect(pollLocationSchema("MCA").safeParse(wardSelection).success).toBe(true);
    expect(pollLocationSchema("MCA").safeParse({ countyCode: "044", constituencyCode: "253" }).success).toBe(false);
    expect(pollCreateSchema.safeParse({ name: "Unassigned MCA", position: "MCA", endsAt: "2099-01-01T00:00:00Z" }).success).toBe(false);
  });

  it("derives former province from the county and ignores a forged province", () => {
    expect(pollLocationSchema("MCA").parse({ ...wardSelection, province: "Coast" })).toEqual({ ...wardSelection, province: "Nyanza" });
    expect(readLocation(null)).toBeNull();
    expect(readLocation({ ...wardSelection, wardCode: 1261 })).toBeNull();
  });

  it("searches area names and narrows polls by matching electoral codes", () => {
    const north = makePoll("North poll", resolveLocation(wardSelection));
    const east = makePoll("East poll", resolveLocation({ ...wardSelection, wardCode: "1263" }));
    const old = makePoll("Legacy poll", null);
    const national = makePoll("Presidential poll", resolveLocation({ countyCode: "", constituencyCode: "", wardCode: "" }));
    const polls = [north, east, old, national];
    expect(filterPolls(polls, emptyPollFilters)).toHaveLength(4);
    expect(filterPolls(polls, { ...emptyPollFilters, search: "migori rongo" }).map((poll) => poll.id)).toEqual(["North poll", "East poll"]);
    expect(filterPolls(polls, { ...emptyPollFilters, search: "North Kamagambo" }).map((poll) => poll.id)).toEqual(["North poll"]);
    expect(filterPolls(polls, { ...emptyPollFilters, province: "Nyanza", ...wardSelection }).map((poll) => poll.id)).toEqual(["North poll"]);
    expect(filterPolls(polls, { ...emptyPollFilters, countyCode: "001" })).toHaveLength(0);
  });
});
