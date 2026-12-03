import data from "@/data/kenya-locations.json";
import type { Poll, PollLocation, Position } from "@/lib/types";

export const counties = data.counties;
export const constituencies = data.constituencies;
export const wards = data.wards;
export const provinces = [...new Set(counties.map((county) => county.province))].sort();
const countyIndex = new Map(counties.map((county) => [county.code, county]));
const constituencyIndex = new Map(constituencies.map((constituency) => [constituency.code, constituency]));
const wardIndex = new Map(wards.map((ward) => [ward.code, ward]));
export type LocationSelection = Pick<PollLocation, "countyCode" | "constituencyCode" | "wardCode">;
export const emptyLocation: PollLocation = { province: "", countyCode: "", constituencyCode: "", wardCode: "" };

export function availableAreas(value: PollLocation) {
  const availableCounties = counties.filter((county) => !value.province || county.province === value.province);
  const countyCodes = new Set(availableCounties.map((county) => county.code));
  const availableConstituencies = constituencies.filter((row) => value.countyCode
    ? row.countyCode === value.countyCode : countyCodes.has(row.countyCode));
  const constituencyCodes = new Set(availableConstituencies.map((row) => row.code));
  const availableWards = wards.filter((row) => value.constituencyCode
    ? row.constituencyCode === value.constituencyCode : constituencyCodes.has(row.constituencyCode));
  return { counties: availableCounties, constituencies: availableConstituencies, wards: availableWards };
}

export function selectArea(value: PollLocation, field: keyof PollLocation, code: string): PollLocation {
  if (field === "province") return { ...emptyLocation, province: code };
  if (field === "countyCode") {
    const county = countyIndex.get(code);
    return { ...emptyLocation, province: county?.province ?? value.province, countyCode: county?.code ?? "" };
  }
  const ward = field === "wardCode" ? wardIndex.get(code) : undefined;
  const constituency = constituencyIndex.get(ward?.constituencyCode ?? (field === "constituencyCode" ? code : ""));
  if (!code) return field === "wardCode" ? { ...value, wardCode: "" } : { ...value, constituencyCode: "", wardCode: "" };
  if (!constituency || (field === "wardCode" && !ward)) return value;
  const county = countyIndex.get(constituency.countyCode)!;
  return { province: county.province, countyCode: county.code, constituencyCode: constituency.code, wardCode: ward?.code ?? "" };
}

export function areaDisplayName(name: string) {
  return name.replace(/(^|[\s/-])([a-z])/g, (_match, prefix: string, letter: string) => prefix + letter.toUpperCase());
}

export function wardOptionLabel(ward: typeof wards[number], includeParent: boolean) {
  const constituency = constituencyIndex.get(ward.constituencyCode)!;
  return areaDisplayName(ward.name) + (includeParent ? ` — ${areaDisplayName(constituency.name)}, ${countyIndex.get(constituency.countyCode)!.name}` : "");
}

export function positionLevel(position: Position) {
  return position === "President" ? "national" : position === "MCA" ? "ward" : position === "Member of Parliament" ? "constituency" : "county";
}

export function resolveLocation(selection: LocationSelection): PollLocation | null {
  const county = countyIndex.get(selection.countyCode);
  const constituency = constituencyIndex.get(selection.constituencyCode);
  const ward = wardIndex.get(selection.wardCode);
  if (selection.countyCode && !county) return null;
  if (selection.constituencyCode && (!constituency || constituency.countyCode !== county?.code)) return null;
  if (selection.wardCode && (!ward || ward.constituencyCode !== constituency?.code)) return null;
  return { ...selection, province: county?.province ?? "" };
}

export function locationError(position: Position, selection: LocationSelection) {
  if (!resolveLocation(selection)) return "Select a valid county, constituency, and ward belonging to one another.";
  const level = positionLevel(position);
  if (level === "national") return selection.countyCode || selection.constituencyCode || selection.wardCode ? "Presidential polls cover all of Kenya." : null;
  if (!selection.countyCode) return "Select a county for this poll.";
  if (level === "county") return selection.constituencyCode || selection.wardCode ? "This position covers a whole county." : null;
  if (!selection.constituencyCode) return "Select a constituency for this poll.";
  if (level === "constituency") return selection.wardCode ? "MP polls cover a whole constituency." : null;
  return !selection.wardCode ? "Select a ward for this MCA poll." : null;
}

export function readLocation(value: unknown): PollLocation | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (!["countyCode", "constituencyCode", "wardCode"].every((key) => typeof record[key] === "string")) return null;
  return resolveLocation({ countyCode: record.countyCode as string, constituencyCode: record.constituencyCode as string, wardCode: record.wardCode as string });
}

export function locationNames(location: PollLocation | null | undefined) {
  return location ? {
    province: location.province,
    county: countyIndex.get(location.countyCode)?.name ?? "",
    constituency: areaDisplayName(constituencyIndex.get(location.constituencyCode)?.name ?? ""),
    ward: areaDisplayName(wardIndex.get(location.wardCode)?.name ?? ""),
  } : null;
}

export function locationLabel(location: PollLocation | null | undefined) {
  const names = locationNames(location);
  return !names ? "Electoral area not set" : [names.province, names.county, names.constituency, names.ward].filter(Boolean).join(" / ") || "Nationwide · Kenya";
}

export interface PollFilters extends PollLocation { search: string }
export const emptyPollFilters: PollFilters = { ...emptyLocation, search: "" };
const searchable = (value: string) => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function filterPolls(polls: Poll[], filters: PollFilters) {
  const words = searchable(filters.search).trim().split(/\s+/).filter(Boolean);
  return polls.filter((poll) => {
    const location = poll.location;
    if (filters.province && location?.province !== filters.province) return false;
    if (filters.countyCode && location?.countyCode !== filters.countyCode) return false;
    if (filters.constituencyCode && location?.constituencyCode !== filters.constituencyCode) return false;
    if (filters.wardCode && location?.wardCode !== filters.wardCode) return false;
    const names = locationNames(location);
    const text = searchable([poll.name, poll.description, poll.position, ...Object.values(names ?? {})].join(" "));
    return words.every((word) => text.includes(word));
  });
}

export function locationFormInput(form: FormData) {
  return { countyCode: String(form.get("countyCode") ?? ""), constituencyCode: String(form.get("constituencyCode") ?? ""), wardCode: String(form.get("wardCode") ?? "") };
}
