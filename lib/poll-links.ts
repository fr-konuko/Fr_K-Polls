export function pollVoteHref(pollId: string, candidate?: string | null) {
  const href = `/vote/${encodeURIComponent(pollId)}`;
  return candidate ? `${href}?${new URLSearchParams({ candidate })}` : href;
}
