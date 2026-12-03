"use client";

import { emptyPollFilters, type PollFilters } from "@/lib/kenya-locations";
import { LocationFields } from "@/components/LocationFields";

export function PollAreaFilters({ value, onChange, count, disabled = false }: {
  value: PollFilters; onChange: (value: PollFilters) => void; count: number; disabled?: boolean;
}) {
  return <section className="poll-filters poll-filters-open" aria-label="Find a specific poll">
    <div className="poll-filter-fields">
      <LocationFields value={value} onChange={(location) => onChange({ ...value, ...location })} filter disabled={disabled} />
      <div className="poll-filter-footer">
        <span role="status">{count} {count === 1 ? "poll" : "polls"} found</span>
        {Object.values(value).some(Boolean) && <button type="button" className="button-secondary" disabled={disabled} onClick={() => onChange(emptyPollFilters)}>Clear filters</button>}
        <a href="/blog#location-data">About electoral area data</a>
      </div>
    </div>
  </section>;
}
