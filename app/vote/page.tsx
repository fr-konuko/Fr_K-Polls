import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PollDirectory } from "@/components/PollDirectory";
import { getPublicPolls } from "@/lib/public-polls";
import { pollVoteHref } from "@/lib/poll-links";
import "./vote.css";

export const metadata: Metadata = { title: "Vote" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ poll?: string; candidate?: string }> }) {
  const { poll, candidate } = await searchParams;
  // Keep previously shared voting links and sign-in return links working.
  if (typeof poll === "string" && poll) redirect(pollVoteHref(poll, typeof candidate === "string" ? candidate : undefined));
  const polls = await getPublicPolls(false);
  return (
    <main id="main-content" className="shell page app-page vote-page">
      <header className="ballot-page-heading"><h1>Vote</h1></header>
      <PollDirectory initialPolls={polls} />
      <aside className="ballot-opinion-note" aria-label="About these polls">Participation is voluntary. These are community opinion polls, not official election results.</aside>
    </main>
  );
}
