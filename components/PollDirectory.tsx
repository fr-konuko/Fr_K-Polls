"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Poll } from "@/lib/types";
import { emptyPollFilters, filterPolls, type PollFilters } from "@/lib/kenya-locations";
import { isPollOpen } from "@/lib/poll-time";
import { pollVoteHref } from "@/lib/poll-links";
import { useClock } from "@/lib/use-clock";
import { PollAreaFilters } from "@/components/PollAreaFilters";
import { PollCountdown } from "@/components/PollCountdown";
import { StatusMessage } from "@/components/StatusMessage";

export function PollDirectory({ initialPolls }: { initialPolls: Poll[] }) {
  const [polls, setPolls] = useState(initialPolls);
  const [filters, setFilters] = useState<PollFilters>(emptyPollFilters);
  const [error, setError] = useState("");
  const now = useClock();
  const openPolls = now === null ? polls : polls.filter((poll) => isPollOpen(poll, now));
  const matches = filterPolls(openPolls, filters);

  useEffect(() => {
    let active = true;
    const load = () => fetch("/api/polls", { cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error("Open polls could not be refreshed. Please try again.");
      const data = await response.json() as { polls: Poll[] };
      if (active) { setPolls(data.polls); setError(""); }
    }).catch((reason: unknown) => {
      if (active) setError(reason instanceof Error ? reason.message : "Polls could not be refreshed.");
    });
    const timer = window.setInterval(load, 10_000);
    window.addEventListener("focus", load);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", load); };
  }, []);

  return <section className="poll-directory" aria-label="Find an open poll">
    <PollAreaFilters value={filters} onChange={setFilters} count={matches.length} />
    <StatusMessage message={error} />
    {matches.length ? <div className="poll-directory-results">
      <div className="poll-directory-column-headings" aria-hidden="true"><span>Poll name</span><span>Short description</span><span>Ends</span><span>Vote</span></div>
      <ul className="poll-directory-list" aria-label="Matching polls">
      {matches.map((poll) => <li key={poll.id}>
        <article className="poll-directory-card">
          <h2 title={poll.name}>{poll.name}</h2>
          <p className="poll-directory-description" title={poll.description || undefined}>{poll.description || "—"}</p>
          <PollCountdown poll={poll} />
          <Link className="button button-primary" href={pollVoteHref(poll.id)} prefetch={false} aria-label={`Vote in poll: ${poll.name}`}>Vote <span aria-hidden="true">→</span></Link>
        </article>
      </li>)}
      </ul>
    </div> : <div className="empty-panel">
      <strong>{Object.values(filters).some(Boolean) ? "No polls match your filters" : "No open polls right now"}</strong>
      <p>{Object.values(filters).some(Boolean) ? "Try another area or clear the filters to see all open polls." : "Check back for new polls, or browse published results."}</p>
      {!Object.values(filters).some(Boolean) && <Link href="/results">View results</Link>}
    </div>}
  </section>;
}
