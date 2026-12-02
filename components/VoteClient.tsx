"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useVoterAuth } from "@/components/VoterAuth";
import { CandidatePhoto } from "@/components/CandidatePhoto";
import { BallotCandidate } from "@/components/BallotCandidate";
import { PollVoteLink } from "@/components/PollVoteLink";
import { CheckIcon } from "@/components/Icons";
import { StatusMessage } from "@/components/StatusMessage";
import { VoteVerification } from "@/components/VoteVerification";
import type { Aspirant, Poll, PollResults } from "@/lib/types";
import { POSITIONS } from "@/lib/types";

class RequestError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

interface VoteStatus { votedPositions: string[]; votedAspirants: Record<string, string> }

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const body = await response.json();
  if (!response.ok) throw new RequestError(body.error ?? "Request failed.", response.status);
  return body as T;
}

export function VoteClient() {
  const { user, loading: authLoading, busy: authBusy, refresh } = useVoterAuth();
  const uid = user?.uid;
  const router = useRouter();
  const [polls, setPolls] = useState<Poll[]>([]);
  const [pollId, setPollId] = useState("");
  const [data, setData] = useState<PollResults | null>(null);
  const [votedPositions, setVotedPositions] = useState<string[]>([]);
  const [votedAspirants, setVotedAspirants] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState<"error" | "success" | "info">("info");
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [pendingCandidate, setPendingCandidate] = useState<Aspirant | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const confirmation = useRef<HTMLDialogElement>(null);
  const requestGeneration = useRef(0);
  const [statusIdentity, setStatusIdentity] = useState<string | null>(null);
  const statusCurrent = statusIdentity === (uid ?? "guest") && data?.poll.id === pollId;

  useEffect(() => {
    getJson<{ polls: Poll[] }>("/api/polls")
      .then(({ polls: nextPolls }) => {
        setPolls(nextPolls);
        const requested = new URLSearchParams(window.location.search).get("poll");
        if (requested && !nextPolls.some((poll) => poll.id === requested)) {
          setMessage("The linked poll is not open for voting or is no longer available. Choose an active poll to continue.");
          setTone("error");
          setLoading(false);
          return;
        }
        setPollId(requested || nextPolls[0]?.id || "");
        if (!nextPolls.length) setLoading(false);
      })
      .catch((error: Error) => {
        setMessage(error.message);
        setTone("error");
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    ++requestGeneration.current;
    if (!pollId || authLoading) return;
    let active = true;
    Promise.all([
      getJson<PollResults>("/api/results/" + encodeURIComponent(pollId)),
      getJson<VoteStatus>(
        "/api/votes/status?pollId=" + encodeURIComponent(pollId),
      ),
    ])
      .then(([results, status]) => {
        if (!active) return;
        setData(results);
        setVotedPositions(status.votedPositions);
        setVotedAspirants(status.votedAspirants);
        setStatusIdentity(uid ?? "guest");
        const url = new URL(window.location.href);
        const requestedCandidate = url.searchParams.get("candidate");
        if (uid && requestedCandidate) {
          url.searchParams.delete("candidate");
          window.history.replaceState(null, "", url);
          const candidate = results.aspirants.find((item) => item.id === requestedCandidate);
          if (candidate && !status.votedPositions.includes(candidate.position)) {
            setTurnstileToken("");
            setPendingCandidate(candidate);
            confirmation.current?.showModal();
          } else if (!candidate) {
            setMessage("Your selected candidate is no longer available. Please review the ballot.");
            setTone("info");
          }
        }
      })
      .catch((error: Error) => {
        if (!active) return;
        setMessage(error.message);
        setTone("error");
      })
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [pollId, uid, authLoading]);

  const groups = useMemo(() => {
    const grouped = new Map<string, Aspirant[]>();
    const aspirants = [...(data?.aspirants ?? [])].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }) || a.id.localeCompare(b.id));
    for (const aspirant of aspirants) {
      grouped.set(aspirant.position, [...(grouped.get(aspirant.position) ?? []), aspirant]);
    }
    return new Map([...grouped].sort(([a], [b]) => {
      const first = POSITIONS.findIndex((position) => position === a);
      const second = POSITIONS.findIndex((position) => position === b);
      return (first < 0 ? POSITIONS.length : first) - (second < 0 ? POSITIONS.length : second);
    }));
  }, [data]);

  const completedCount = statusCurrent ? [...groups.keys()].filter((position) => votedPositions.includes(position)).length : 0;
  const aspirantCount = data?.aspirants.length ?? 0;

  async function vote(aspirant: Aspirant, token: string) {
    const generation = requestGeneration.current;
    setBusy(aspirant.id);
    setMessage("");
    try {
      await getJson("/api/votes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ pollId, aspirantId: aspirant.id, turnstileToken: token }),
      });
      if (generation !== requestGeneration.current) return;
      setVotedPositions((positions) => [...new Set([...positions, aspirant.position])]);
      setVotedAspirants((current) => ({ ...current, [aspirant.position]: aspirant.id }));
      setMessage("Your vote for " + aspirant.name + " as " + aspirant.position + " was recorded.");
      setTone("success");
      const results = await getJson<PollResults>("/api/results/" + encodeURIComponent(pollId)).catch(() => null);
      if (results && generation === requestGeneration.current) setData(results);
    } catch (error) {
      if (generation !== requestGeneration.current) return;
      if (error instanceof RequestError && error.status === 401) {
        await refresh();
        router.push(`/login?poll=${encodeURIComponent(pollId)}&candidate=${encodeURIComponent(aspirant.id)}`);
      }
      if (error instanceof RequestError && error.status === 409) {
        const status = await getJson<VoteStatus>("/api/votes/status?pollId=" + encodeURIComponent(pollId)).catch(() => null);
        if (status && generation === requestGeneration.current) {
          setVotedPositions(status.votedPositions); setVotedAspirants(status.votedAspirants);
        }
      }
      setMessage(error instanceof Error ? error.message : "Vote could not be recorded.");
      setTone("error");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="poll-workspace ballot-workspace" aria-label="Voting ballot">
      <div className={`ballot-poll-control${polls.length === 1 && pollId ? " is-single-poll" : ""}`}>
        <div>
          <span className="ballot-open-label"><span aria-hidden="true" />{pollId ? "Voting is open" : "Public opinion poll"}</span>
          <h2>{data?.poll.name ?? (loading ? "Loading open polls…" : "Choose a poll")}</h2>
          {data?.poll.description && <p>{data.poll.description}</p>}
          {data && <p className="ballot-poll-meta">{aspirantCount} {aspirantCount === 1 ? "aspirant" : "aspirants"}</p>}
        </div>
        {(polls.length > 1 || !pollId) && <label className="select-field" htmlFor="poll">
          <span>Choose your poll</span>
          <select
            id="poll"
            value={pollId}
            disabled={Boolean(busy)}
            onChange={(event) => {
              setData(null);
              setLoading(true);
              setMessage("");
              setVotedPositions([]);
              setVotedAspirants({});
              setPollId(event.target.value);
              const url = new URL(window.location.href);
              url.searchParams.set("poll", event.target.value);
              url.searchParams.delete("candidate");
              window.history.replaceState(null, "", url);
            }}
          >
            {!polls.length && <option value="">No active polls</option>}
            {polls.length > 0 && !pollId && <option value="" disabled>Select an active poll</option>}
            {polls.map((poll) => <option value={poll.id} key={poll.id}>{poll.name}</option>)}
          </select>
        </label>}
      </div>
      <StatusMessage message={message} tone={tone} />
      {loading && <div className="ballot-loading" role="status"><strong>Preparing your ballot…</strong><p>Loading aspirants and checking your voting status.</p></div>}
      {!loading && !polls.length && (
        <div className="empty-panel">
          <strong>No open polls right now</strong>
          <p>There are no active polls right now. Check back shortly.</p>
        </div>
      )}
      {data && groups.size > 0 && !loading && (
          <div className="ballot-main">
            {[...groups.entries()].map(([position, aspirants], positionIndex) => {
              const voted = statusCurrent && votedPositions.includes(position);
              const votedAspirantId = statusCurrent ? votedAspirants[position] : undefined;
              return (
                <section className="ballot-position" id={`ballot-position-${positionIndex}`} aria-labelledby={`ballot-position-title-${positionIndex}`} key={position}>
                  <header className="ballot-position-heading">
                    <div><h2 id={`ballot-position-title-${positionIndex}`}>{position}</h2><p>Aspirants · A–Z</p></div>
                    {voted && <span className="ballot-recorded-label"><CheckIcon /> Vote recorded</span>}
                  </header>
                  <ul className="ballot-candidate-list" aria-labelledby={`ballot-position-title-${positionIndex}`}>
                    {aspirants.map((aspirant) => <li key={aspirant.id}><BallotCandidate aspirant={aspirant} completed={voted} selected={votedAspirantId === aspirant.id}
                      disabled={Boolean(busy) || authLoading || authBusy || !statusCurrent} busy={busy === aspirant.id}
                      onSelect={() => {
                        if (!user) {
                          router.push(`/login?poll=${encodeURIComponent(pollId)}&candidate=${encodeURIComponent(aspirant.id)}`);
                          return;
                        }
                        setTurnstileToken("");
                        setPendingCandidate(aspirant);
                        confirmation.current?.showModal();
                      }} /></li>)}
                  </ul>
                </section>
              );
            })}
          </div>
      )}
      {completedCount > 0 && <Link className="ballot-results-link" href={`/results?poll=${encodeURIComponent(pollId)}`}>View poll results</Link>}
      {data && !loading && groups.size === 0 && <div className="empty-panel"><strong>No candidates are listed</strong><p>Please check back later or choose another open poll.</p></div>}
      {pollId && <PollVoteLink key={pollId} pollId={pollId} pollName={polls.find((poll) => poll.id === pollId)?.name} />}
      <dialog ref={confirmation} className="poll-share-dialog confirm-vote-dialog" aria-labelledby="confirm-vote-title" onClose={() => setPendingCandidate(null)}>
        <p className="eyebrow">Review your selection</p>
        <h2 id="confirm-vote-title">Confirm your vote</h2>
        {pendingCandidate && <>
          <p className="muted">{data?.poll.name}</p>
          {user && <p className="muted">Voting as {user.name}</p>}
          <div className="confirmation-candidate"><CandidatePhoto name={pendingCandidate.name} url={pendingCandidate.imageUrl} /><div><strong>{pendingCandidate.name}</strong><span>{pendingCandidate.position}</span></div></div>
          <p className="confirmation-note">Your choice will be recorded for this position. You cannot change it after confirming.</p>
          {user && <VoteVerification key={`${pollId}:${user.uid}:${pendingCandidate.id}`} onToken={setTurnstileToken} />}
          <div className="dialog-actions"><button type="button" className="button-secondary" onClick={() => confirmation.current?.close()}>Go back</button><button type="button" className="button-primary" disabled={!user || authBusy || !statusCurrent || Boolean(busy) || !turnstileToken} onClick={() => { const candidate = pendingCandidate; const token = turnstileToken; setTurnstileToken(""); confirmation.current?.close(); void vote(candidate, token); }}>Confirm vote</button></div>
        </>}
      </dialog>
    </section>
  );
}
