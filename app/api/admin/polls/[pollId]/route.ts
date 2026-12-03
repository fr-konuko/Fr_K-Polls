import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/auth";
import { getAdminDb } from "@/lib/firebase/admin";
import { apiError, enforceSameOrigin, HttpError } from "@/lib/http";
import { pollLocationSchema, pollUpdateSchema } from "@/lib/validation";
import { POSITIONS } from "@/lib/types";
import { invalidatePublicPolls } from "@/lib/public-polls";

export const runtime = "nodejs";

export async function PATCH(request: NextRequest, context: { params: Promise<{ pollId: string }> }) {
  try {
    enforceSameOrigin(request);
    if (!(await requireAdminApi())) throw new HttpError(401, "Authentication required.");
    const { pollId } = await context.params;
    const { status, endsAt, location: selection } = pollUpdateSchema.parse(await request.json());
    const db = getAdminDb();
    const reference = db.collection("polls").doc(pollId);
    const poll = await reference.get();
    if (!poll.exists) throw new HttpError(404, "Poll not found.");
    const position = POSITIONS.find((item) => item === poll.get("position"));
    if (selection && !position) throw new HttpError(400, "Set the poll position before its location.");
    if (selection && poll.get("status") === "archived") throw new HttpError(400, "Archived polls cannot be edited.");
    const location = selection && position ? pollLocationSchema(position).parse(selection) : undefined;
    const deadline = endsAt ? Timestamp.fromDate(new Date(endsAt)) : poll.get("endsAt");
    if (status === "active" && (!deadline || typeof deadline.toMillis !== "function" || deadline.toMillis() <= Date.now())) {
      throw new HttpError(400, "Set a future closing time before publishing or reopening this poll.");
    }
    if (endsAt && poll.get("status") === "archived") throw new HttpError(400, "Archived polls cannot be edited.");
    if (status === "active" && poll.get("status") === "draft") {
      if (!poll.get("position")) throw new HttpError(400, "Add a position before publishing this poll.");
      const aspirants = await db.collection("aspirants").where("pollId", "==", pollId).limit(1).get();
      if (aspirants.empty) throw new HttpError(400, "Add at least one aspirant before publishing this poll.");
    }
    const expired = poll.get("status") === "active" && (!poll.get("endsAt") || poll.get("endsAt").toMillis() <= Date.now());
    await reference.update({
      ...(location ? { location } : {}),
      ...(endsAt ? { endsAt: deadline } : {}),
      ...(status ? {
        status,
        closedAt: status === "closed" ? FieldValue.serverTimestamp() : null,
        archivedAt: status === "archived" ? FieldValue.serverTimestamp() : null,
      } : expired ? { status: "closed", closedAt: poll.get("endsAt") ?? FieldValue.serverTimestamp() } : {}),
    });
    invalidatePublicPolls(pollId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
