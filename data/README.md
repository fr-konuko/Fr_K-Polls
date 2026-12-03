# Kenya poll locations

`kenya-locations.json` is adapted from [kenya-locations](https://github.com/davidamunga/kenya-locations), credited to its contributors, IEBC, and KNBS, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The pinned revision, retrieval time, attribution, and adaptations are recorded in `kenya-locations-source.json`. The dataset follows the IEBC 2012 electoral boundary set: 47 counties, 290 constituencies, and 1,450 wards. Counties include their former province for optional regional grouping. Constituencies are electoral units and are not treated as administrative sub-counties.

We keep only names, electoral codes, parent links, and former-province mappings. Administrative sub-county fields and demographics are excluded. Names can repeat, so poll records use codes. This is a bundled snapshot, not a live IEBC service.

Re-import explicitly with `node scripts/import-kenya-locations.mjs`. Review source changes before committing refreshed data. The importer pins a revision and validates counts and parent references. Public attribution is available on `/blog#location-data`.
