"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Poll } from "@/lib/types";
import { nextClosingPoll } from "@/lib/poll-time";
import { useClock } from "@/lib/use-clock";
import { PollCountdown } from "@/components/PollCountdown";
import { locationLabel } from "@/lib/kenya-locations";
import { pollVoteHref } from "@/lib/poll-links";

export function OpenPolls() {
  const [polls, setPolls] = useState<Poll[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const now = useClock();
  const poll = now === null ? undefined : nextClosingPoll(polls, now);

  useEffect(() => {
    let active = true;
    const load = () => fetch("/api/polls").then(async (response) => {
      if (!response.ok) throw new Error("Polls unavailable");
      const data = await response.json() as { polls: Poll[] };
      if (active) { setPolls(data.polls); setError(false); }
    }).catch(() => { if (active) setError(true); })
      .finally(() => { if (active) setLoading(false); });
    void load();
    const timer = window.setInterval(load, 10_000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  return (
    <section className="open-polls" aria-labelledby="open-polls-title" aria-busy={loading}>
      <div className="panel-heading"><h2 id="open-polls-title">Open for voting</h2>
        {!loading && !error && poll && <span className="next-closing-label">Next to close</span>}
      </div>
      {loading || now === null ? <p className="panel-message" role="status">Loading open polls…</p>
        : error ? <p className="panel-message">Polls could not be loaded. <Link href="/vote">Go to the voting page</Link> to try again.</p>
        : !poll ? <p className="panel-message">There are no open polls at the moment. Published results are still available below.</p>
        : <div className="open-poll-list">
          <article className="open-poll" key={poll.id}>
            <div className="poll-heading-row">
              <div className="poll-heading-copy">
                <span className="eyebrow">{poll.position || "Opinion poll"}</span>
                <h3><Link href={pollVoteHref(poll.id)}>{poll.name}</Link></h3>
              </div>
              <PollCountdown poll={poll} />
            </div>
            {poll.description && <p>{poll.description}</p>}
            {poll.location && <p className="poll-location-label">{locationLabel(poll.location)}</p>}
            <div className="open-poll-actions">
              <Link className="button button-primary" href={pollVoteHref(poll.id)}>Vote in this poll</Link>
              <Link className="text-link" href={"/results?poll=" + encodeURIComponent(poll.id)}>View results</Link>
            </div>
          </article>
        </div>}
      <div className="panel-footer"><Link href="/vote">Browse all open polls</Link><Link href="/results">Published results</Link></div>
    </section>
  );
}
