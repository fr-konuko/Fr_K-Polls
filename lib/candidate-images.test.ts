import { describe, expect, it } from "vitest";
import { candidateImageUrl, isCandidateImageUrl } from "./candidate-images";
import { aspirantCreateSchema } from "./validation";
import { serializeAspirant } from "./serialize";
import type { DocumentSnapshot } from "firebase-admin/firestore";

describe("aspirant photo sources", () => {
  it("keeps hosted photos relative so mobile browsers use the site's own origin", () => {
    const imageUrl = "/aspirants/candidate-123.jpg";
    expect(aspirantCreateSchema.parse({ pollId: "poll", name: "Candidate", position: "MCA", imageUrl }).imageUrl).toBe(imageUrl);
    const document = { id: "candidate-123", data: () => ({ name: "Candidate", imageUrl }) } as unknown as DocumentSnapshot;
    expect(serializeAspirant(document).imageUrl).toBe(imageUrl);
  });

  it("continues to support existing public HTTPS photos", () => {
    expect(candidateImageUrl(" https://example.com/photo.jpg?size=200 ")).toBe("https://example.com/photo.jpg?size=200");
  });

  it.each(["//attacker.example/photo.jpg", "/aspirants/../photo.jpg", "/aspirants/%2e%2e/photo.jpg", "/private/photo.jpg", "/aspirants/photo.svg", "javascript:alert(1)", "http://example.com/photo.jpg", "https://user:password@example.com/photo.jpg"])("rejects unsupported photo sources: %s", (value) => {
    expect(isCandidateImageUrl(value)).toBe(false);
    expect(candidateImageUrl(value)).toBe("");
  });
});
