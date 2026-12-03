import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VoteClient } from "@/components/VoteClient";
import { getPublicPollResults } from "@/lib/public-polls";
import { HttpError } from "@/lib/http";
import "../vote.css";

export const metadata: Metadata = { title: "Vote in a poll" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ pollId: string }> }) {
  const { pollId } = await params;
  if (!pollId || pollId.length > 128 || /[\/\\]/.test(pollId) || pollId === "." || pollId === "..") notFound();
  const results = await getPublicPollResults(pollId).catch((error: unknown) => {
    if (error instanceof HttpError && error.status === 404) notFound();
    throw error;
  });
  return <main id="main-content" className="shell page app-page vote-page">
    <Link className="ballot-back-link" href="/vote">← Back to polls</Link>
    <header className="ballot-page-heading"><h1>Vote</h1></header>
    <VoteClient key={pollId} pollId={pollId} initialResults={results} />
    <aside className="ballot-opinion-note" aria-label="About these polls">Participation is voluntary. These are community opinion polls, not official election results.</aside>
  </main>;
}
