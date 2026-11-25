# SIM profile pictures: details and mapping (SIM-01)

Pinned 2026-11-25 (owner). Source pack: `dating_profile_thumbnails_20-v2.zip`, 20 PNGs, 512×512, plus `profile_details.md`.
Source: Google Gemini (owner, 2026-11-25). Only the five pictures needed are kept, in `app/public/uploads/sim/` (see its README). The rest of the pack is not used.

**More profiles: on hold (owner decision 2026-11-25).** The 11 other usable images (01, 02, 04, 05, 07, 09, 11, 12, 14, 15, 16) are not added as new profiles. Revisit with beta data. If added later: a seed script (Neon branch first), `is_sample = true`, varied cities, never images 17–20 (duplicates).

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
