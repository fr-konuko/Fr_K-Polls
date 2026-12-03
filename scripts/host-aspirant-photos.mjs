import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import nextEnv from "@next/env";
import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

nextEnv.loadEnvConfig(process.cwd());
const argument = (name) => process.argv.find((value) => value.startsWith(`--${name}=`))?.slice(name.length + 3);
const pollId = argument("poll");
if (!/^[a-z0-9_-]{1,128}$/i.test(pollId ?? "")) throw new Error("Provide --poll=<poll-id>.");
const hash = (value) => createHash("sha256").update(value).digest("hex");
const manifestFile = new URL("../data/aspirant-photo-migration.json", import.meta.url);
const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
const app = getApps()[0] ?? initializeApp({ credential: raw ? cert(JSON.parse(raw)) : applicationDefault(), projectId: process.env.FIREBASE_PROJECT_ID });
const db = getFirestore(app);
try {
  if (process.argv.includes("--apply")) {
    const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
    if (manifest.projectId !== app.options.projectId || manifest.pollId !== pollId) throw new Error("The migration plan does not match this project and poll.");
    const origin = new URL(argument("site") ?? "");
    if (origin.protocol !== "https:" || origin.username || origin.password || origin.pathname !== "/") throw new Error("Provide a public HTTPS --site origin.");
    // Check every deployed file before changing any stored photo URL.
    for (const entry of manifest.photos) {
      if (!/^\/aspirants\/[a-z0-9_-]+\.jpg$/i.test(entry.path)) throw new Error("Invalid hosted photo path.");
      const response = await fetch(new URL(entry.path, origin), { redirect: "error", signal: AbortSignal.timeout(15_000) });
      if (!response.ok || !response.headers.get("content-type")?.startsWith("image/jpeg")) throw new Error(`Hosted photo is not deployed: ${entry.path}`);
      if (hash(Buffer.from(await response.arrayBuffer())) !== entry.sha256) throw new Error(`Hosted photo does not match: ${entry.path}`);
    }
    const changed = await db.runTransaction(async (transaction) => {
      const documents = await Promise.all(manifest.photos.map((entry) => transaction.get(db.collection("aspirants").doc(entry.aspirantId))));
      let count = 0;
      for (let index = 0; index < documents.length; index++) {
        const document = documents[index];
        const entry = manifest.photos[index];
        if (!document.exists || document.get("pollId") !== pollId) throw new Error("An aspirant is no longer in this poll.");
        const current = String(document.get("imageUrl") ?? "");
        if (current === entry.path) continue;
        if (hash(current) !== entry.sourceUrlSha256) throw new Error("An aspirant photo changed after downloading. Review the migration first.");
        transaction.update(document.ref, { imageUrl: entry.path });
        count++;
      }
      return count;
    });
    console.log(`Updated ${changed} aspirant photos to verified, deployed same-origin assets. Names, votes, and ballots were preserved.`);
  } else {
    const snapshot = await db.collection("aspirants").where("pollId", "==", pollId).get();
    const photos = [];
    await mkdir(new URL("../public/aspirants/", import.meta.url), { recursive: true });
    for (const document of snapshot.docs) {
      const imageUrl = String(document.get("imageUrl") ?? "");
      if (!imageUrl || imageUrl.startsWith("/aspirants/")) continue;
      const source = new URL(imageUrl);
      if (source.protocol !== "https:" || !source.hostname.endsWith(".fbcdn.net") || source.username || source.password) throw new Error("This importer only copies saved public Facebook CDN photos.");
      if (!/^[a-z0-9_-]{1,128}$/i.test(document.id)) throw new Error("Invalid asset filename.");
      const response = await fetch(source, { redirect: "error", signal: AbortSignal.timeout(15_000) });
      if (!response.ok || !response.headers.get("content-type")?.startsWith("image/jpeg")) throw new Error(`Photo unavailable for ${document.id}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length > 5_000_000 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new Error("Unexpected photo format or size.");
      const path = `/aspirants/${document.id}.jpg`;
      await writeFile(new URL(`../public${path}`, import.meta.url), bytes);
      photos.push({ aspirantId: document.id, name: String(document.get("name") ?? ""), path, sourceHost: source.hostname, sourceUrlSha256: hash(imageUrl), sha256: hash(bytes) });
    }
    if (photos.length) await writeFile(manifestFile, JSON.stringify({ projectId: app.options.projectId, pollId, photos }, null, 2) + "\n");
    console.log(JSON.stringify({ mode: "download-only", photos: photos.map(({ name, path }) => ({ name, path })) }, null, 2));
    console.log("Deploy the assets and relative image-path support before running --apply --site=https://your-site.example.");
  }
} finally { await db.terminate(); }
