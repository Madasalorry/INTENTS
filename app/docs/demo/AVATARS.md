# INTENTS: Demo profile pictures (AVATARS)

Status: **built 2026-11-02.** One picture per demo profile (`demo-1` to `demo-40`), shown in the app and in a Playground sidebar pane.

## What they are

**Illustrated portraits, not photographs.** They are drawn in code (plain SVG, 480 x 600, 4:5, a few KB each) in a simple passport style: plain backdrop, head and shoulders, front on, neutral expression. No image model was used and no real person is depicted. They look like avatars on purpose, so testers can tell they are sample profiles.

Each profile's picture follows its `gender` in `seed/demo.config.json`:

- **Hair style by gender.** Women: long straight, long wavy, long side-parted, bob, pixie, bun, full curly. Men: short crop, side part, buzz, short curly, medium, quiff, bald. Non-binary: a mix of the short and mid styles, plus bob and long. Only men get beards or stubble.
- **Random per profile, fixed for that profile:** hair colour (black to platinum; grey is likely from 52), hair length and style, eye colour (brown, dark brown, hazel, green, blue, grey), face shape (oval, round, square, long, heart), skin tone (7), backdrop, clothes colour, and occasionally glasses.

The randomness is seeded by the profile number, so the same profile always gets the same picture and re-running changes nothing.

## Where things are

| What | Where |
|---|---|
| Generator | `scripts/generate-avatars.mjs`, run with `npm run avatars:demo` |
| Pictures | `public/uploads/demo-<n>.svg`, served at `/uploads/demo-<n>.svg` |
| List for the preview pane | `src/lib/demo-avatars.json` (written by the generator: name, gender, hair, eyes, face shape, skin) |
| Link to profiles | `photoPattern` in `seed/demo.config.json` (`/uploads/demo-{n}.svg`); a profile may set its own `photo`; `seed-demo-lib.mjs` `photoFor` picks it. `npm run seed:demo` writes it to `profiles.photos` |
| Preview pane | Playground sidebar, section "6. Sample profile photos" (`src/components/playground/panels/photos-panel.tsx`): a grid with a Men / Women / Non-binary filter; tap a picture for its details |
| Tests | `scripts/avatars.test.mjs` |

`/uploads/<name>.svg` is already a path the app accepts for a profile photo (`cleanPhotos`), so no schema or validation changed. With `DEMO_MODE=true`, `/photos/*` needs sign-in, but `/uploads/*` are public static files, as `sample.svg` always was; the pictures are fictional.

## To change them

- Add or edit a profile in the config, then `npm run avatars:demo` and `npm run seed:demo`.
- Commit the regenerated files. The test fails if the committed files differ from what the generator makes, so they cannot drift.
- To change the look of a profile, change its number-seeded draw (edit the generator) or give that profile its own `photo`.

## Limits

- Illustrations, not photos: a real photo set would need a person or an image-generation tool outside this repo. If you add one, drop files in `public/uploads/` (lowercase, digits and `-` only, `.jpg`, `.png`, `.webp` or `.svg`) and set `photo` per profile.
- The pane previews the files; it does not edit them.
- Real testers' own photos are unaffected: they still go to Postgres `photo_files`.
- The pictures use no real people's likeness. Before a public deployment, glance at them with the rest of `REVIEW-PUBLIC-01` item 5 (wording and presentation of sample profiles).
