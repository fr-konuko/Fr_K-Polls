import { mkdir, writeFile } from "node:fs/promises";

// Fetch data only. Nothing downloaded is evaluated or installed.
const repository = "davidamunga/kenya-locations";
const headers = { "User-Agent": "FrK-Polls-location-import", Accept: "application/vnd.github+json" };
async function json(url) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`);
  return response.json();
}
const commits = await json(`https://api.github.com/repos/${repository}/commits?path=data&per_page=1`);
const revision = commits[0]?.sha;
if (!/^[a-f0-9]{40}$/.test(revision ?? "")) throw new Error("Could not pin the dataset revision.");
const base = `https://raw.githubusercontent.com/${repository}/${revision}/data`;
const [countyData, constituencyData, wardData, metadata] = await Promise.all([
  json(`${base}/counties.json`), json(`${base}/constituencies.json`), json(`${base}/wards.json`), json(`${base}/meta.json`),
]);
if (metadata.license !== "CC-BY-4.0") throw new Error("Dataset license changed; review before importing.");
const counties = countyData.map(({ code, name, region }) => ({ code, name, province: region }));
const constituencies = constituencyData.map(({ code, name, county_code }) => ({ code, name, countyCode: county_code }));
const wards = wardData.map(({ code, name, constituency_code }) => ({ code, name, constituencyCode: constituency_code }));
const countyCodes = new Set(counties.map((row) => row.code));
const constituencyCodes = new Set(constituencies.map((row) => row.code));
if (counties.length !== 47 || constituencies.length !== 290 || wards.length !== 1450
  || countyCodes.size !== 47 || constituencyCodes.size !== 290 || new Set(wards.map((row) => row.code)).size !== 1450
  || constituencies.some((row) => !countyCodes.has(row.countyCode))
  || wards.some((row) => !constituencyCodes.has(row.constituencyCode))
  || new Set(counties.map((row) => row.province)).size !== 8) throw new Error("Dataset hierarchy/count validation failed.");
await mkdir("data", { recursive: true });
await writeFile("data/kenya-locations.json", JSON.stringify({ counties, constituencies, wards }, null, 2) + "\n");
await writeFile("data/kenya-locations-source.json", JSON.stringify({
  repository: `https://github.com/${repository}`, revision, retrievedAt: new Date().toISOString(),
  license: metadata.license, licenseUrl: metadata.license_url, attribution: metadata.attribution,
  boundarySet: metadata.boundary_set,
  adaptations: "Retained only names, electoral codes, parent links, and county former-province mappings. Excluded administrative sub-county and demographic data.",
}, null, 2) + "\n");
console.log(`Imported ${counties.length} counties, ${constituencies.length} constituencies, ${wards.length} wards, and 8 former provinces at ${revision}.`);
