import { z } from "zod";
import { POSITIONS } from "./types";
import type { Position } from "./types";
import { locationError, resolveLocation } from "./kenya-locations";
import { isCandidateImageUrl } from "./candidate-images";

const safeText = (maximum: number) => z.string().trim().min(1).max(maximum);
export const pollDeadlineSchema = z.iso.datetime({ offset: true }).refine(
  (value) => Date.parse(value) > Date.now(), "Choose a closing time in the future.",
);

export const locationSelectionSchema = z.object({
  countyCode: z.string().trim().max(3).default(""),
  constituencyCode: z.string().trim().max(3).default(""),
  wardCode: z.string().trim().max(4).default(""),
});

export function pollLocationSchema(position: Position) {
  return locationSelectionSchema.superRefine((value, context) => {
    const message = locationError(position, value);
    if (message) context.addIssue({ code: "custom", message });
  }).transform((value) => resolveLocation(value)!);
}

export const pollCreateSchema = z.object({
  name: safeText(120),
  description: z.string().trim().max(500).default(""),
  position: z.enum(POSITIONS),
  endsAt: pollDeadlineSchema,
  location: locationSelectionSchema.default({ countyCode: "", constituencyCode: "", wardCode: "" }),
  status: z.enum(["draft", "active", "closed"]).default("draft"),
}).superRefine((value, context) => {
  const message = locationError(value.position, value.location);
  if (message) context.addIssue({ code: "custom", path: ["location"], message });
}).transform((value) => ({ ...value, location: resolveLocation(value.location)! }));

export const pollUpdateSchema = z.object({
  status: z.enum(["draft", "active", "closed", "archived"]).optional(),
  endsAt: pollDeadlineSchema.optional(),
  location: locationSelectionSchema.optional(),
}).refine((input) => input.status !== undefined || input.endsAt !== undefined || input.location !== undefined, "Provide a status, closing time, or location.");

export const aspirantCreateSchema = z.object({
  pollId: safeText(128),
  name: safeText(120),
  position: z.enum(POSITIONS),
  imageUrl: z
    .string()
    .trim()
    .max(2_000)
    .refine(
      (value) => value === "" || isCandidateImageUrl(value),
      "Use a public HTTPS photo URL or a hosted /aspirants/ image path.",
    )
    .default(""),
});

export const voteSchema = z.object({
  pollId: safeText(128),
  aspirantId: safeText(128),
  turnstileToken: safeText(2048),
});

export const sessionSchema = z.object({ idToken: safeText(10_000) });

export const contactSchema = z.object({
  name: safeText(100),
  email: z.email().trim().max(254),
  message: safeText(2_000).refine((value) => value.length >= 10, "Message is too short"),
  website: z.string().trim().max(200).default(""),
  elapsedMs: z.number().int().nonnegative(),
});
