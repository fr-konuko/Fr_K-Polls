import type { Poll } from "@/lib/types";

export function isPollOpen(poll: Pick<Poll, "status" | "endsAt">, now = Date.now()) {
  return poll.status === "active" && !!poll.endsAt && Date.parse(poll.endsAt) > now;
}

export function effectivePoll(poll: Poll, now = Date.now()): Poll {
  return poll.status === "active" && !isPollOpen(poll, now)
    ? { ...poll, status: "closed", closedAt: poll.closedAt ?? poll.endsAt }
    : poll;
}

export function nextClosingPoll(polls: Poll[], now = Date.now()) {
  return polls.filter((poll) => isPollOpen(poll, now)).sort((a, b) =>
    Date.parse(a.endsAt!) - Date.parse(b.endsAt!) || a.id.localeCompare(b.id),
  )[0];
}

export function remainingTime(endsAt: string, now: number) {
  const total = Math.max(0, Math.ceil((Date.parse(endsAt) - now) / 1000) || 0);
  return { days: Math.floor(total / 86400), hours: Math.floor(total / 3600) % 24, minutes: Math.floor(total / 60) % 60, seconds: total % 60 };
}

// Admin datetime-local fields always use Nairobi time, regardless of browser timezone.
export function nairobiDeadline(value: FormDataEntryValue | null) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) ? `${value}:00+03:00` : "";
}

export function nairobiInputValue(value: string | null) {
  return value ? new Date(Date.parse(value) + 3 * 3600_000).toISOString().slice(0, 16) : "";
}
