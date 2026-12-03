"use client";

import type { Poll } from "@/lib/types";
import { isPollOpen, remainingTime } from "@/lib/poll-time";
import { useClock } from "@/lib/use-clock";

export function PollCountdown({ poll }: { poll: Poll }) {
  const now = useClock();
  const open = poll.status === "active" && (now === null || isPollOpen(poll, now));
  const remaining = poll.endsAt && now !== null ? remainingTime(poll.endsAt, now) : null;
  const deadline = poll.endsAt ? new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(poll.endsAt)) : null;

  return <div className="poll-countdown" title={deadline ? `Voting deadline: ${deadline} EAT` : undefined}>
    {open ? <>
      <span className="poll-countdown-caption">This poll will end in:</span>
      <span className="poll-countdown-timer">
        <span className="poll-live-dot" aria-hidden="true" />
        <span className="poll-countdown-value" role="timer" aria-live="off" aria-label={remaining
          ? `Voting ends in ${remaining.days} days, ${remaining.hours} hours, ${remaining.minutes} minutes, ${remaining.seconds} seconds`
          : "Loading time remaining to vote"}>
          {remaining ? `${remaining.days}d ${remaining.hours}h ${remaining.minutes}m ${remaining.seconds}s` : "--d --h --m --s"}
        </span>
      </span>
    </> : <strong className="poll-countdown-status">{poll.status === "draft" ? "Draft" : poll.status === "archived" ? "Archived" : "Voting closed"}</strong>}
  </div>;
}
