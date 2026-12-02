import type { Metadata } from "next";
import { VoteClient } from "@/components/VoteClient";
import "./vote.css";

export const metadata: Metadata = { title: "Vote" };

export default function Page() {
  return (
    <main id="main-content" className="shell page app-page vote-page">
      <header className="ballot-page-heading"><h1>Vote</h1></header>
      <VoteClient />
      <aside className="ballot-opinion-note" aria-label="About these polls">Participation is voluntary. These are community opinion polls, not official election results.</aside>
    </main>
  );
}
