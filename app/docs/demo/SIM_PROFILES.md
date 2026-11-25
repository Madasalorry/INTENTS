# SIM profile pictures: details and mapping (SIM-01)

Pinned 2026-11-25 (owner). Source pack: `dating_profile_thumbnails_20-v2.zip`, 20 PNGs, 512×512, plus `profile_details.md`.
**Not in the repo yet.** The images go in `app/public/uploads/sim/` only once their source is recorded (CLAUDE.md demo pictures rule, SIM-01): AI-generated people who don't exist, openly licensed model, with model, prompt and date in `app/public/uploads/sim/README.md`.

## Pack details (from profile_details.md)
| Image | Name | Sex | Age | Location | Usable? |
| :-- | :-- | :-- | :-- | :-- | :-- |
| 01 | Oliver Bennett | Male | 24 | N/A | yes |
| 02 | Hannah Gallagher | Female | 31 | N/A | yes |
| 03 | Kwame Mensah | Male | 28 | N/A | yes |
| 04 | Priya Patel | Female | 37 | N/A | yes |
| 05 | Kenji Takahashi | Male | 42 | N/A | yes |
| 06 | Sofia Morales | Female | 26 | N/A | yes |
| 07 | Graham Mitchell | Male | 51 | N/A | yes |
| 08 | Amara Okafor | Female | 29 | N/A | yes |
| 09 | Tariq Al-Mansoor | Male | 47 | N/A | yes |
| 10 | Claire Dawson | Female | 34 | N/A | yes |
| 11 | Rohan Verma | Male | 22 | N/A | yes |
| 12 | Evelyn Lindqvist | Female | 54 | N/A | yes |
| 13 | Darius Cole | Male | 39 | N/A | yes |
| 14 | Mei-Ling Zhou | Female | 25 | N/A | yes |
| 15 | Nathaniel Brooks | Male | 45 | N/A | yes |
| 16 | Ananya Nair | Female | 33 | N/A | yes |
| 17 | Mateo Delgado | Male | 30 | N/A | **no**: file is a copy of 12 |
| 18 | Simone Laurent | Female | 49 | N/A | **no**: file is a copy of 11 |
| 19 | Liam Callahan | Male | 23 | N/A | **no**: file is a copy of 10 |
| 20 | Sora Watanabe | Female | 41 | N/A | **no**: file is a copy of 09 |

Location is N/A in the pack; the sim profiles keep their city (London) unless the owner says otherwise.

## Proposed mapping to the five sim profiles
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
1. Owner records the source (model, prompt, date) and confirms the people are AI-generated.
2. Copy the five chosen files to `app/public/uploads/sim/` as `sim-NN.png` with the README; PR, CI, merge (static files deploy with the app).
3. On a Neon branch, then production (owner's go), per profile:
   `update profiles set display_name = 'Amara', photos = jsonb_build_array('/uploads/sim/sim-08.png'), photo = '/uploads/sim/sim-08.png', updated_at = now() where user_id = 'sim-20261107-002';`
4. Check Discover: each sim shows its photo with "AI-generated photo" under the ring and gallery.
