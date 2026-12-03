# JR Africa

A TypeScript polling application built with Next.js 16, React 19, and Firebase.

## What changed in version 2

- Public pages, poll results, and reports can be viewed without signing in.
- Administration moved to the unlinked, protected `/admin` route.
- Admins authenticate with Firebase Authentication and a server-verified `admin`
  custom claim; no passcode is shipped to the browser.
- Browsers do not access Firestore directly. Next.js route handlers and Server
  Actions validate and authorize all database operations.
- Voting rechecks poll status and aspirant membership inside a Firestore
  transaction.
- Voting requires a server-verified Google session and permits one vote per
  Firebase account for each position in each poll, across browsers and devices.
- Voter and administrator sessions use separate cookies and client auth apps.
- Administrator accounts cannot sign in as voters or submit votes. Vote requests
  check current Firebase admin claims, including promotions after voter sign-in.
- React rendering, schema validation, security headers, and deny-by-default
  Firestore rules address the injection and authorization issues in the legacy app.

The original static files remain in the repository as migration reference only.
They are not served by Next.js and should not be copied into a deployment's public
directory.

## Requirements

- Node.js 20.9 or newer
- A Firebase project with Authentication and Firestore enabled
- Firebase Admin credentials locally, or Application Default Credentials in
  managed hosting

## Local setup

1. Copy `.env.example` to `.env.local`.
2. Fill in the Firebase web values and `FIREBASE_PROJECT_ID`.
3. Enable Google sign-in in Firebase Authentication and choose a support email.
4. Configure `RESEND_API_KEY`, `CONTACT_FROM_EMAIL`, and `CONTACT_TO_EMAIL` for
   server-side contact-form delivery. The sender must use a domain verified by
   Resend.
5. For local development, set `FIREBASE_SERVICE_ACCOUNT_KEY` to a one-line
   service-account JSON value. Do not commit it.
6. Administrators can use Google sign-in or Email/Password (enable it for password
   accounts). In Authentication settings, add `localhost` and your production domain to Authorized domains. Voters use
   Google; email/password login does not grant voter access.
7. Install and start the app:

   ```powershell
   npm install
   npm run dev
   ```

Open http://localhost:3000 for the public site.

## Voter sign-in

`/vote` lists every matching open poll beneath the electoral-area filters. Each
**View poll** link opens `/vote/[pollId]`, where that poll's candidates, countdown,
verification, and voting controls appear. Shared links and sign-in returns use
the individual poll page. Older `/vote?poll=...` links redirect there and preserve
an optional candidate selection. Opening a poll never submits a vote.

The public `/login` page uses Firebase Google sign-in. After the Google popup
returns, the browser sends its ID token to `/api/voter/session`. The server checks
the token signature, revocation, provider, verified email, and recent sign-in,
then issues an HTTP-only `jr_voter_session` cookie valid for five days. Client
Firebase tokens are kept only in memory and cleared after creating the session.

Selecting a candidate while signed out preserves the poll and candidate in the
login URL. After sign-in the voter returns to review the selection; login never
submits a vote automatically. Sign-out clears only the voter cookie.

`POST /api/votes` verifies the voter session itself and derives the ballot ID
from the verified Firebase UID, poll, and position. Client-supplied identity is
ignored. The duplicate check and vote increment run in one Firestore transaction.
`GET /api/votes/status` reads only the signed-in account's ballots, with no-store
responses. Names and emails are not included in vote documents or public results.

## Human verification before voting

Voting requires both a verified Google voter session and a Cloudflare Turnstile
check in the vote confirmation dialog. Each vote sends a fresh token to
`POST /api/votes`; the server verifies it with Cloudflare before accessing the
database. Expired, invalid, and already-redeemed tokens fail verification. The
existing account-based duplicate-vote transaction remains in place.

For production, create a **Managed** Turnstile widget in your Cloudflare dashboard,
add the website's hostnames, and configure:

```dotenv
NEXT_PUBLIC_TURNSTILE_SITE_KEY=your-public-site-key
TURNSTILE_SECRET_KEY=your-server-only-secret-key
TURNSTILE_ALLOWED_HOSTNAMES=your-domain.example,www.your-domain.example
```

Rebuild/redeploy after changing the public site key. The server checks the `vote`
action and requires the verified hostname to match both the request hostname and
the configured allowlist. Missing configuration, test secrets in production, and
Cloudflare outages block vote submission. Never expose the secret using a
`NEXT_PUBLIC_` variable.

During `npm run dev`, leaving the keys unset uses Cloudflare's documented
interactive test site key and passing test secret. This previews the interface
and server verification flow; it does **not** provide real bot protection. Dummy
responses use `example.com` and omit the action; these exceptions apply only to
test keys in development. To test real protection locally, configure real keys,
add `localhost` to a separate development widget, and set
`TURNSTILE_ALLOWED_HOSTNAMES=localhost`. Production should use a separate widget
without local hostnames.

Official setup: https://developers.cloudflare.com/turnstile/get-started/

## Aspirant photos

Aspirant photos can use public HTTPS URLs or hosted paths such as
`/aspirants/candidate-id.jpg`. Hosted paths are served from the website's own
origin, so they work without contacting an external social-media image server.
Only image filenames within `/aspirants/` with JPG, JPEG, PNG, or WebP extensions
are accepted. Missing or failed images display the candidate's initials.

To copy existing Facebook CDN photos for one poll into the project:

```powershell
node scripts/host-aspirant-photos.mjs --poll=POLL_ID
```

This downloads JPEGs and records a migration plan in
`data/aspirant-photo-migration.json`; it does not change the poll. Deploy the
assets and hosted-path support first, then switch the saved URLs:

```powershell
node scripts/host-aspirant-photos.mjs --poll=POLL_ID --apply --site=https://your-site.example
```

The migration verifies the deployed file hashes and rechecks the existing photo
URLs inside a transaction. It changes only photo URLs, preserving votes and
candidate identities.

## Poll closing times

Every new poll requires a future closing time. Admin date/time fields use Nairobi
time (EAT, UTC+3); the database stores a Firestore `endsAt` timestamp. Administrators
can update the deadline from the selected poll. An expired poll stays closed when
its deadline is extended until the administrator explicitly reopens it.

Vote transactions reject submissions at or after the deadline, even if the browser
has an older ballot open. Public APIs and admin views treat expired active polls as
closed without requiring a scheduled job. Published results remain available.

The homepage shows only the open poll with the nearest closing time. Its list
refreshes every 10 seconds; the countdown ticks locally every second and switches
to the next known poll when a deadline passes. Live countdowns also appear on the
voting, results, reports, and selected admin poll views.

To backfill missing deadlines on existing active/draft polls, first preview:

```powershell
node scripts/set-poll-deadlines.mjs --deadline=2026-12-06T00:00:00+03:00
```

Add `--apply` to save the listed changes. This example is midnight at the end of
Saturday, 5 December 2026 in Nairobi. The script preserves existing deadlines,
closed/archived polls, candidates, and votes. It requires Firebase Admin credentials
from `.env.local` or Application Default Credentials.

## Electoral areas and finding polls

New polls select the appropriate electoral area: President is nationwide; Governor,
Senator, and Women Representative use a county; MP uses a constituency; MCA uses a
County Assembly Ward. These are electoral wards, not administrative locations or
sub-locations. Former provinces are optional regional groupings.

The server validates codes and parent relationships and derives the former
province from the county. Changing a parent dropdown clears its children. Polls
save electoral codes so identically named wards remain distinct. Dropdowns show
every area within the narrowest selected parent: no constituency selection is
needed to browse all wards in a county or region. Selecting a constituency or
ward directly fills in its parent areas. Existing polls
can be assigned an area through **Edit electoral area** in admin.

Vote, Results, and Reports include **Find a specific poll**, with Region, County,
Constituency, and Ward dropdown filters. The Region label groups counties by
former province. They narrow the existing public API list (currently the latest 100 poll
documents); they do not add Firestore reads or restrict who may vote. More-specific
filters match polls tagged to that electoral level. Nationwide or unassigned
legacy polls are available when filters are cleared.

The bundled snapshot contains 47 counties, 290 constituencies, 1,450 County Assembly
Wards, and eight former-province groupings. Provenance and CC BY 4.0 attribution are
in `data/README.md` and `data/kenya-locations-source.json`. Public attribution is on
`/blog#location-data`. Refresh with `node scripts/import-kenya-locations.mjs` and
review the changes before publishing; this is not a live IEBC service.

`node scripts/set-current-poll-areas.mjs` previews explicit assignments for the
known Rongo and North Kamagambo polls. Add `--apply` to save missing area fields
when the exact title and position still match; votes and deadlines are preserved.

## Create an administrator

Have the user sign in with Google, or create an Email/Password user in Firebase
Authentication. Copy their UID, then run
the following with Firebase Admin credentials available. The command loads
`.env.local`, including `FIREBASE_SERVICE_ACCOUNT_KEY`, automatically:

```powershell
npm run grant-admin -- FIREBASE_USER_UID
```

The user can then sign in at `/admin-login` with their Google account or their
existing email/password credentials. Google sign-in alone does not grant admin
access; the server requires the `admin` claim. Neither the login URL nor the
dashboard is linked from the public interface. Route secrecy is not treated as
authorization; every admin page and mutation verifies the server session.

For a Google-only account, enter its email on `/admin-login` and choose
**Set or reset your password**. Use the emailed Firebase link to set a password,
then sign in with that email and password. This does not change admin permissions.

## Public data caching

Public poll lists and results use Next.js Data Cache with a 10-second revalidation
interval. This shares reads across requests and Vercel instances in the function
region, rather than storing one copy per browser. Results are keyed by Firebase
project and poll ID. Concurrent cold requests within an instance are collapsed.
Cold starts or simultaneous requests from separate instances/regions can still
cause extra reads; this is not a guarantee of exactly one global fetch.

Refresh is demand-driven with stale-while-revalidate semantics, not a timer:
the first request after expiry can receive the previous copy while Firebase is
queried. Results pages poll every 10 seconds, so a refreshed total may appear on
the following poll. Successful admin changes immediately expire the affected
public cache. Vote submissions do not invalidate it on every vote.

Login, account profiles, personal ballot status, admin data, and vote transactions
are outside this cache. Browser/API responses use `no-store` so a second client
or CDN cache does not add another delay. Votes still recheck live poll status,
eligibility, and duplicate ballots before committing.

The implementation uses `unstable_cache`, supported by the current Next.js Data
Cache without enabling Cache Components across the application.

## Firestore rules

Deploy the committed deny-by-default rules:

```powershell
firebase deploy --only firestore:rules
```

The Admin SDK bypasses Firestore Security Rules after the server has performed
authorization and validation. Never restore the legacy `allow read, write: if
true` rules.

## Verification

```powershell
npm run typecheck
npm run lint
npm test
npm run build
```

## Voting identity and existing polls

The limit is one vote per account, not one vote per person: a person may hold
multiple Google accounts. This is opinion polling, not verified election voting.
An operator with account access may associate account-based ballot identifiers
with users; public results do not expose this association.

Existing anonymous vote records and candidate totals remain unchanged. New
account ballots use a separate `firebase:` identity namespace and are tagged with
`identityVersion: firebase-v1`. Earlier browser votes cannot reliably be linked
to Google users; existing polls can therefore contain both kinds of participation.
Start a new poll when a clean account-only baseline is required. The legacy
`VOTER_COOKIE_SECRET` is no longer required for current voting endpoints.

## Legacy data

Existing polls and aspirants can be read by the new app if their schema matches.
The old value `Senetor` should be migrated to `Senator`, and existing result
counters should be reconciled against vote records before launch.

## Project documentation

- [Architecture](ARCHITECTURE.md)
- [Deployment and rollback](docs/DEPLOYMENT.md)
- [Security policy](SECURITY.md)
- [Contribution guide](CONTRIBUTING.md)
- [Continuous integration](.github/workflows/ci.yml)

## License

JR Africa is available under the [MIT License](LICENSE).
