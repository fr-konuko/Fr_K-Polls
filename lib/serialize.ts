import type { DocumentSnapshot, Timestamp } from "firebase-admin/firestore";
import { POSITIONS, type Aspirant, type Poll, type PollStatus, type Position } from "@/lib/types";
import { readLocation } from "@/lib/kenya-locations";
import { candidateImageUrl } from "@/lib/candidate-images";

function iso(value: unknown): string | null {
  if (value && typeof (value as Timestamp).toDate === "function") {
    return (value as Timestamp).toDate().toISOString();
  }
  return null;
}

export function serializePoll(doc: DocumentSnapshot): Poll {
  const data = doc.data() ?? {};
  const position = POSITIONS.find((candidate) => candidate === data.position);
  return {
    id: doc.id,
    name: String(data.name ?? "Untitled poll"),
    description: String(data.description ?? ""),
    ...(position ? { position } : {}),
    status: (data.status ?? "active") as PollStatus,
    createdAt: iso(data.createdAt),
    endsAt: iso(data.endsAt),
    closedAt: iso(data.closedAt),
    location: readLocation(data.location),
  };
}

export function serializeAspirant(doc: DocumentSnapshot): Aspirant {
  const data = doc.data() ?? {};
  const rawVotes = Number(data.votes ?? 0);
  return {
    id: doc.id,
    pollId: String(data.pollId ?? ""),
    name: String(data.name ?? "Unnamed aspirant"),
    position: data.position as Position,
    imageUrl: candidateImageUrl(data.imageUrl),
    votes: Number.isSafeInteger(rawVotes) && rawVotes >= 0 ? rawVotes : 0,
    createdAt: iso(data.createdAt),
  };
}
