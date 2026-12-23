# Private shared trip guide

Separate route `/trip-guide`; existing `/trip-map` is unchanged. The guide uses the existing BLOG_DB binding with six isolated trip_guide_ tables. No live Sheets integration or runtime JSON file.

## Deploy (owner only)
1. Apply `sql/trip-guide/schema.sql` and the private trip seed SQL (provided separately) to local D1 first, then test. The seed uses INSERT OR IGNORE, so repeat imports do not overwrite shared choices, favorites or checklist progress.
2. Set two different high-entropy secrets (minimum 24 chars): `TRIP_GUIDE_ADMIN_KEY` and `TRIP_GUIDE_KEY`. For local dev set them in .dev.vars (never commit); remote use `npx wrangler secret put TRIP_GUIDE_ADMIN_KEY` and `npx wrangler secret put TRIP_GUIDE_KEY`. Never include secrets in public Git history.
3. `npm run typecheck`, `npm run build`, test both roles, then apply schema and private seed with `npx wrangler d1 execute blog-db --remote --file=...` and deploy via `npm run deploy`. Confirm production route and both roles.
4. Share the guest URL `https://YOUR_HOST/trip-guide?key=YOUR_GUEST_KEY` only with intended guest. Open the equivalent admin-key URL yourself. The first visit swaps the secret for an HttpOnly cookie and redirects to the clean URL. No account registration. Both can edit choices, vote, favorite and check off tasks; only admin can add or edit place records. Rotate the keys after the trip or remove the route. Do not expose booking codes, secrets or personal details in the public repo. Anyone with either link gains that role; links are bearer credentials, not identity verification.
5. The map draws OpenStreetMap tiles with attribution, includes only verified coordinates in the seed, and links to Google Maps for places without exact coordinates. Do not treat markers, venue hours, prices or battery stock as real-time guarantees. Photos require HTTPS URLs and source/credit; never mislabel photos.

No new npm packages, no modification to Wrangler configuration, existing D1 tables or other application routes beyond registration and standalone layout. No automatic production deploy workflow was found in this repository.

### Version 2 migration

Back up the database before deployment. Apply the base schema for new installations.
Run `node scripts/migrate-trip-guide-v2.mjs --local` for local D1. The script
checks existing columns before adding each missing column and can be rerun
after interruption. For an authorized production deployment, run
`node scripts/migrate-trip-guide-v2.mjs --remote --confirm-remote`.
This migration only adds columns to the two guide tables. Existing rows,
choices, votes, favorites and checklist progress remain intact. Unknown
duration and travel values remain NULL. Apply the migration before deploying
the application. The v2 breakfast seed has a separate version marker.

The completion action uses `op=complete`, `id` and `value=1|0`.
Skipping retains the selected place and candidates. Slot time modes are
fixed, preferred and flexible. Flexible slots may have empty time strings.
Run `node --import tsx --test tests/trip-guide/backend-v2.test.ts` to check
local SQLite compatibility and permissions.
