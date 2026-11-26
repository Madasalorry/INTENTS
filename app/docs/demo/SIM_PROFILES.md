# SIM profile pictures: details and mapping (SIM-01)

Pinned 2026-11-25 (owner). Source pack: `dating_profile_thumbnails_20-v2.zip`, 20 PNGs, 512×512, plus `profile_details.md`.
Source: Google Gemini (owner, 2026-11-25). Only the five pictures needed are kept, in `app/public/uploads/sim/` (see its README). The rest of the pack is not used.

**More profiles: done (owner decision 2026-11-25, replaces the earlier hold).** Images 01–16 are all used: 5 sims plus the 11 below.

## Mapping to the five sim profiles
Sim sex and age come from `scripts/monthly-sim.mjs` (Sim Tester N: index N-1, even index = man, odd = woman) and production Discover (2026-11-25). Match on sex, then nearest age.

| Profile id | Now | Sex | Age | → Image | New name | File |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| sim-20261107-002 | Sim Tester 2 | Woman | 28 | 08 | Amara Okafor (29) | `/uploads/sim/sim-08.png` |
| sim-20261107-003 | Sim Tester 3 | Man | 35 | 13 | Darius Cole (39) | `/uploads/sim/sim-13.png` |
| sim-20261107-007 | Sim Tester 7 | Man | 28 | 03 | Kwame Mensah (28) | `/uploads/sim/sim-03.png` |
| sim-20261107-008 | Sim Tester 8 | Woman | 35 | 10 | Claire Dawson (34) | `/uploads/sim/sim-10.png` |
| sim-20261107-012 | Sim Tester 12 | Woman | 28 | 06 | Sofia Morales (26) | `/uploads/sim/sim-06.png` |

Check each sim's `gender` and `age` on a Neon branch before applying (`select user_id, display_name, gender, age from profiles where user_id like 'sim-2026%'`). Display names use first names only, like other profiles; ages stay as stored unless the owner says otherwise.

## Steps to replace the illustrations
1. Done: source recorded (Gemini) and the five files added to `app/public/uploads/sim/`. PR, CI, merge (static files deploy with the app).
2. On a Neon branch, then production (owner's go), per profile:
   `update profiles set display_name = 'Amara', photos = jsonb_build_array('/uploads/sim/sim-08.png'), photo = '/uploads/sim/sim-08.png', updated_at = now() where user_id = 'sim-20261107-002';`
3. Check Discover: each sim shows its photo with "AI-generated photo" under the ring and gallery.

## Round 2 (2026-11-25): 4 sample + 7 demo profiles, production only
Owner decision: production data only. `seed/demo.config.json`, migrations and tests are **not** changed (they are the test fixture).

| Profile | Was | → Picture | New name, sex, age |
| :-- | :-- | :-- | :-- |
| sample-jordan | Jordan 31 | sim-02.png | Hannah, woman, 31 |
| sample-morgan | Morgan 33 | sim-16.png | Ananya, woman, 33 |
| sample-casey | Casey 27 | sim-01.png | Oliver, man, 24 |
| sample-sam | Sam 28 | sim-14.png | Mei-Ling, woman, 25 |
| demo-7 | Ollie m21 | sim-11.png | Rohan, man, 22 |
| demo-9 | Dan m45 | sim-15.png | Nathaniel, man, 45 |
| demo-15 | Ryan m52 | sim-07.png | Graham, man, 51 |
| demo-31 | Aaron m44 | sim-09.png | Tariq, man, 47 |
| demo-39 | Theo m42 | sim-05.png | Kenji, man, 42 |
| demo-16 | Grace w36 | sim-04.png | Priya, woman, 37 |
| demo-22 | Lucy w58 | sim-12.png | Evelyn, woman, 54 |

**Removed from production:** the other 33 `demo-*` profiles (still on illustrations), via `npm run account:delete` (open interests to them are expired with the usual refund).

**Spare profiles kept for later:** all 40 demo profiles stay in `seed/demo.config.json` with their `public/uploads/demo-N.svg` pictures. To bring any back: generate a Gemini picture, add it here and to `public/uploads/sim/`, then re-create that one profile (ask Claude; don't run a full `seed:demo` on production, which would restore all 40 with illustrations and undo the renames above).

## Round 3: 12 new profiles (scripts/sim-import.mjs)
Source: Google Gemini (owner). Pack table kept as `docs/demo/sim-packs/round-3-profile_details.md`; SQL in `docs/demo/sim-packs/round-3.sql`. New profiles, `is_sample = true`, towns spread around London, intents rotated (owner decisions 2026-11-25). Renamed in docs: Ewan MacGregor → Ewan Fraser.

| Profile | Picture | Name, sex, age | Town | Intent |
| :-- | :-- | :-- | :-- | :-- |
| sim-g17 | sim-17.png | Callum (Callum Reid), man, 27 | Watford | relationship |
| sim-g18 | sim-18.png | Zara (Zara Mensah-Boateng), woman, 35 | St Albans | dating |
| sim-g19 | sim-19.png | Vikram (Vikram Kapoor), man, 48 | Guildford | drinks |
| sim-g20 | sim-20.png | Hana (Hana Kobayashi), woman, 21 | Reading | not_sure |
| sim-g21 | sim-21.png | Fiona (Fiona MacLeod), woman, 44 | Croydon | explore |
| sim-g22 | sim-22.png | Malik (Malik Adeyemi), man, 32 | Kingston | nsa |
| sim-g23 | sim-23.png | Camila (Camila Reyes), woman, 29 | Slough | relationship |
| sim-g24 | sim-24.png | Alistair (Alistair Vance), man, 53 | Harlow | dating |
| sim-g25 | sim-25.png | Layla (Layla Haddad), woman, 36 | Enfield | drinks |
| sim-g26 | sim-26.png | Diego (Diego Navarro), man, 25 | Bromley | not_sure |
| sim-g27 | sim-27.png | Mei-Hua (Mei-Hua Chen), woman, 50 | Woking | explore |
| sim-g28 | sim-28.png | Ewan (Ewan Fraser), man, 31 | Dartford | nsa |

## Simulating activity across the photo profiles (option A)
`scripts/monthly-sim.mjs --keep-profiles` runs the 30-day simulation against a **disposable copy** of production without touching its profiles: only its own testers (`sim-run-<seed>-NNN`) are reset, and the demo population is not reseeded. From `app/` on your computer:
1. Neon console: create branch `sim-run` from `production`; copy its connection string.
2. `export TEST_DATABASE_URL='<sim-run connection string>'` and `export SIM_FORCE=1` (the branch database is called `neondb`, so the "test" name check must be overridden). **Never point this at production.**
3. `npm run sim:monthly -- --keep-profiles --days=30 --users=12 | tee sim-run.txt`
4. Share `sim-run.txt` for a summary; then delete the `sim-run` branch and `unset TEST_DATABASE_URL SIM_FORCE`.
Covers browsing, interest allocations (real rules), demo autopilot replies, expiry and refunds. Not covered: chat messages (AUTOPILOT-01, not built).

## Clean-up and autopilot go-live (2026-11-26, production)
- Production had **12** `sim-20261107-*` profiles, not 5: the other 7 (`-001`, `-004`, `-005`, `-006`, `-009`, `-010`, `-011`, "Sim Tester N", `photo = 'has'`) were hidden from the QA Bot's Discover by its filters. Their autopilot was cleared, then they were deleted with `npm run account:delete` (owner decision).
- The round 2 rename had not applied to the 4 `sample-*` profiles; it was re-run (11 rows) and they now show Hannah, Ananya, Oliver and Mei-Ling with Gemini pictures.
- `autopilot-photo-profiles.sql` applied and `DEMO_AUTOPILOT=on` set in Vercel. Check after: 0 illustrated `sim-*` / `sample-*` / `demo-*` profiles and 28 bots (5 sims, 12 `sim-g*`, 4 samples, 7 demo). The QA Bot then received 3 bot interests (Claire, Sofia, Camila; badge only), the 3-per-tester cap.
- Lesson: check with a database query, not only the QA Bot's Discover; Discover hides people by filters and past interactions.
