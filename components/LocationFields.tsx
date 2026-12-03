"use client";

import { useId, useState } from "react";
import { areaDisplayName, availableAreas, emptyLocation, positionLevel, provinces, selectArea, wardOptionLabel } from "@/lib/kenya-locations";
import { POSITIONS, type PollLocation, type Position } from "@/lib/types";

export function LocationFields({ value, onChange, level = "ward", filter = false, disabled = false }: {
  value: PollLocation;
  onChange: (value: PollLocation) => void;
  level?: "county" | "constituency" | "ward";
  filter?: boolean;
  disabled?: boolean;
}) {
  const id = useId();
  const { counties: availableCounties, constituencies: availableConstituencies, wards: availableWards } = availableAreas(value);
  const ordered = <T extends { name: string }>(items: T[]) => [...items].sort((a, b) => a.name.localeCompare(b.name));
  return <div className="location-fields">
    <label htmlFor={`${id}-province`}>Region
      <select id={`${id}-province`} value={value.province} disabled={disabled} onChange={(event) => onChange(selectArea(value, "province", event.target.value))}>
        <option value="">Select region</option>
        {provinces.map((province) => <option key={province}>{province}</option>)}
      </select>
    </label>
    <label htmlFor={`${id}-county`}>County
      <select id={`${id}-county`} name={filter ? undefined : "countyCode"} value={value.countyCode} required={!filter} disabled={disabled} onChange={(event) => onChange(selectArea(value, "countyCode", event.target.value))}>
        <option value="">Select county</option>
        {ordered(availableCounties).map((county) => <option value={county.code} key={county.code}>{county.name}</option>)}
      </select>
    </label>
    {level !== "county" && <label htmlFor={`${id}-constituency`}>Constituency
      <select id={`${id}-constituency`} name={filter ? undefined : "constituencyCode"} value={value.constituencyCode} required={!filter} disabled={disabled} onChange={(event) => onChange(selectArea(value, "constituencyCode", event.target.value))}>
        <option value="">Select constituency</option>
        {ordered(availableConstituencies).map((row) => <option value={row.code} key={row.code}>{areaDisplayName(row.name)}</option>)}
      </select>
    </label>}
    {level === "ward" && <label htmlFor={`${id}-ward`}>Ward
      <select id={`${id}-ward`} name={filter ? undefined : "wardCode"} value={value.wardCode} required={!filter} disabled={disabled} onChange={(event) => onChange(selectArea(value, "wardCode", event.target.value))}>
        <option value="">Select ward</option>
        {ordered(availableWards).map((row) => <option value={row.code} key={row.code}>{wardOptionLabel(row, !value.constituencyCode)}</option>)}
      </select>
    </label>}
  </div>;
}

export function PollLocationFields({ position: fixedPosition, initialLocation }: { position?: Position; initialLocation?: PollLocation | null }) {
  const id = useId();
  const [position, setPosition] = useState<Position | "">(fixedPosition ?? "");
  const [location, setLocation] = useState<PollLocation>(initialLocation ?? emptyLocation);
  const level = position ? positionLevel(position) : null;
  return <>
    {!fixedPosition && <label htmlFor={`${id}-position`}>Position
      <select id={`${id}-position`} name="position" required value={position} onChange={(event) => { setPosition(event.target.value as Position); setLocation(emptyLocation); }}>
        <option value="" disabled>Select a position</option>
        {POSITIONS.map((item) => <option key={item}>{item}</option>)}
      </select>
    </label>}
    <fieldset className="poll-location-fields"><legend>Electoral area</legend>
      {!level ? <p className="field-hint">Choose a position to select the area this poll covers.</p>
        : level === "national" ? <p className="field-hint">Presidential polls cover all of Kenya.</p>
        : <LocationFields value={location} onChange={setLocation} level={level} />}
      <a className="location-data-link" href="/blog#location-data">About electoral area data</a>
    </fieldset>
  </>;
}
