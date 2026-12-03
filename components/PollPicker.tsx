"use client";

import { useState } from "react";
import type { Poll } from "@/lib/types";
import { emptyPollFilters, filterPolls, type PollFilters } from "@/lib/kenya-locations";
import { PollAreaFilters } from "@/components/PollAreaFilters";

export function PollPicker({ polls, value, onChange, id, label = "Choose poll", disabled = false }: {
  polls: Poll[]; value: string; onChange: (id: string) => void; id: string; label?: string; disabled?: boolean;
}) {
  const [filters, setFilters] = useState<PollFilters>(emptyPollFilters);
  const matches = filterPolls(polls, filters);
  function changeFilters(next: PollFilters) {
    setFilters(next);
    const nextMatches = filterPolls(polls, next);
    if (!nextMatches.some((poll) => poll.id === value)) onChange(nextMatches[0]?.id ?? "");
  }
  return <div className="poll-picker">
    <PollAreaFilters value={filters} onChange={changeFilters} count={matches.length} disabled={disabled} />
    <label className="select-field" htmlFor={id}><span>{label}</span>
      <select id={id} value={value} disabled={disabled || matches.length === 0} onChange={(event) => onChange(event.target.value)}>
        {!matches.length && <option value="">{polls.length ? "No polls match these filters" : "No polls available"}</option>}
        {matches.length > 0 && !value && <option value="" disabled>Select a poll</option>}
        {matches.map((poll) => <option value={poll.id} key={poll.id}>{poll.name}{poll.status === "closed" ? " · Closed" : ""}</option>)}
      </select>
    </label>
  </div>;
}
