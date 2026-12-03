import { readFile } from "node:fs/promises";
import nextEnv from "@next/env";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

nextEnv.loadEnvConfig(process.cwd());
const data = JSON.parse(await readFile(new URL("../data/kenya-locations.json", import.meta.url), "utf8"));
const apply = process.argv.includes("--apply");
// Exact known poll titles and positions, not guesses from partial name matches.
const assignments = [
  { name: "Rongo Constituency", position: "Member of Parliament", countyCode: "044", constituencyCode: "253", wardCode: "" },
  { name: "North Kamagambo MCA 2027", position: "MCA", countyCode: "044", constituencyCode: "253", wardCode: "1261" },
];
for (const assignment of assignments) {
  const county = data.counties.find((row) => row.code === assignment.countyCode);
  const constituency = data.constituencies.find((row) => row.code === assignment.constituencyCode);
  const ward = data.wards.find((row) => row.code === assignment.wardCode);
  if (county?.name !== "Migori" || constituency?.name !== "Rongo" || constituency.countyCode !== county.code
    || (assignment.wardCode && (ward?.name.toLowerCase() !== "north kamagambo" || ward.constituencyCode !== constituency.code))) throw new Error("Electoral area cross-check failed.");
}
const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
const app = getApps()[0] ?? initializeApp({ credential: raw ? cert(JSON.parse(raw)) : applicationDefault(), projectId: process.env.FIREBASE_PROJECT_ID });
const db = getFirestore(app);
try {
  const snapshot = await db.collection("polls").get();
  const candidates = snapshot.docs.flatMap((doc) => {
    const assignment = assignments.find((row) => doc.get("name") === row.name && doc.get("position") === row.position);
    return assignment && !doc.get("location") && doc.get("status") !== "archived" ? [{ doc, assignment }] : [];
  });
  console.log(JSON.stringify({ project: app.options.projectId, mode: apply ? "apply" : "preview", polls: candidates.map(({ doc, assignment }) => ({ id: doc.id, ...assignment })) }, null, 2));
  if (apply) {
    let changed = 0;
    for (const { doc, assignment } of candidates) {
      const saved = await db.runTransaction(async (transaction) => {
        const current = await transaction.get(doc.ref);
        if (!current.exists || current.get("location") || current.get("status") === "archived" || current.get("name") !== assignment.name || current.get("position") !== assignment.position) return false;
        const county = data.counties.find((row) => row.code === assignment.countyCode);
        transaction.update(doc.ref, { location: { province: county.province, countyCode: assignment.countyCode, constituencyCode: assignment.constituencyCode, wardCode: assignment.wardCode } });
        return true;
      });
      if (saved) changed++;
    }
    console.log(`Assigned electoral areas to ${changed} polls. Votes, candidates, and deadlines were preserved.`);
  }
} finally { await db.terminate(); }
