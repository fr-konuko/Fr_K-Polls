import nextEnv from "@next/env";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

nextEnv.loadEnvConfig(process.cwd());

const deadlineArgument = process.argv.find((value) => value.startsWith("--deadline="));
const date = new Date(deadlineArgument?.slice("--deadline=".length) ?? "");
if (!Number.isFinite(date.getTime()) || date.getTime() <= Date.now()) {
  throw new Error("Provide a future ISO deadline with timezone: --deadline=2026-12-06T00:00:00+03:00");
}
const apply = process.argv.includes("--apply");
const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
const app = getApps()[0] ?? initializeApp({
  credential: raw ? cert(JSON.parse(raw)) : applicationDefault(),
  projectId: process.env.FIREBASE_PROJECT_ID,
});
const db = getFirestore(app);
try {
  const snapshot = await db.collection("polls").get();
  const current = snapshot.docs.filter((doc) => ["active", "draft"].includes(doc.get("status")) && !doc.get("endsAt"));
  console.log(JSON.stringify({ project: app.options.projectId, mode: apply ? "apply" : "preview", deadline: date.toISOString(), polls: current.map((doc) => ({ id: doc.id, name: doc.get("name"), status: doc.get("status") })) }, null, 2));
  if (apply) {
    let updated = 0;
    for (const document of current) {
      const changed = await db.runTransaction(async (transaction) => {
        const latest = await transaction.get(document.ref);
        if (latest.exists && ["active", "draft"].includes(latest.get("status")) && !latest.get("endsAt")) {
          transaction.update(document.ref, { endsAt: Timestamp.fromDate(date) });
          return true;
        }
        return false;
      });
      if (changed) updated++;
    }
    console.log(`Set closing time on ${updated} current polls. Existing deadlines and vote totals were preserved.`);
  }
} finally {
  await db.terminate();
}
