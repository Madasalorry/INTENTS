# Design playground: shared contract (read this, then only your own files)

A live WYSIWYG playground at `/playground` for the INTENTS display elements. Mock data only.
Run by the dev server already on http://127.0.0.1:8080 (HMR). Do not start another server.

## Decisions (final)
- Changes apply to the playground only, saved in localStorage, with export (`:root` CSS, `@theme`, JSON). Nothing touches the live app until the owner adopts a design on purpose: the owner's 2026-10-31 "midnight" design is now the live design (see `src/lib/live-design.ts`), and the playground's defaults are that design.
- `/playground` is open to anyone with the link (mock data only, no sign-in, no DB, no server functions). The one exception is the owner-only "Save to GitHub" tab: it calls `/api/playground/save`, which is checked on the server (`requireOwner`) and only opens a pull request that adds a JSON file and a CSS file. It never commits to `main` and never changes the live app.
- "INTENT badge" = the "Looking for" label (module `intent`). "Interest badge" = the received interest level pill (module `interestBadge`, shown on Inbox, Open profile).
- Icon sets: Lucide (`lucide-react`, already installed), Emoji, Text glyphs. No new dependencies.
- UX policy: **warn only**. Never block or silently change anything. Each finding may offer a one-click fix.
- Sidebar order is fixed: modules, colours and images, copy and fonts, icons, RGB and size.

## Redesign screens (Discovery, You, Chat, Inbox, Landing, Onboarding)
- Each is a self-contained playground screen with Variation A (default) and B, built from sections. All sections are drag-and-drop in design mode (settings gear, "Drag sections to reorder"); the order is saved in `layout.screens["<screen>:<variation>"]` and exported with the design. New screens should use `SectionStack` from `components/playground/sections.tsx` rather than rendering their parts directly. Navigation chrome stays fixed.

## Architecture
- Real screens: `src/components/screens/*` (props-driven; the live `src/routes/index.tsx` uses them too). **Do not edit** (ask in your report if you need a change).
- State: `src/lib/playground/{types,store,tokens}.ts` (zod schema, one zustand store persisted as `intents.playground.v1`, token registry). **Do not edit.** Read via `usePlayground`, write via its actions.
- The preview scope (`[data-preview-scope]`) carries the CSS variables inline, so the sidebar stays readable. Screens read `var(--token, fallback)` and `type-*` utilities.
- Shared pure helpers: `src/lib/playground/color.ts` (hex/RGB/HSL, `contrastRatio`). No imports; testable with node.
- Wording: screens use `<T k="key" />` or `useT()`. Playground copy edits are an overlay in state (`type.copy`); never write to `src/lib/copy.ts`.

## File ownership (edit ONLY your files; create new files inside your folder/prefix)
| Agent | Owns |
|---|---|
| Layout | `components/playground/panels/layout-panel.tsx`, `lib/playground/layout-logic.ts` (+test) |
| Controls | `components/playground/controls/**`, `panels/sizing-panel.tsx`, `panels/module-options.tsx` |
| Theme | `panels/theme-panel.tsx`, `lib/playground/{palettes,theme-logic}.ts`, `panels/theme/**` |
| Typography | `panels/type-panel.tsx`, `lib/playground/fonts.ts`, `panels/type/**` |
| Icon | `panels/icon-panel.tsx`, `lib/playground/icon-sets.tsx`, `panels/icons/**` |
| UX | `panels/ux-panel.tsx`, `lib/playground/rules.ts` (+ `scripts/playground-rules.test.mjs`) |
| Preview | `components/playground/preview/**`, `components/playground/page.tsx`, `lib/playground/{scope,export}.ts` |

If you need something outside your files (new store action, new token, a screen tweak, a new control from another agent), do not edit it. Work around it, and list it under "Requests" in your report.

## Locked design rules (docs/15_NO_BID_DESIGN_RULES.md) that the playground must respect
Badges are words, never medals: no stars, flames, crowns, trophies, meters, fill bars, gold/silver/bronze on the interest or intent badge. The three badge words are fixed. The badge must not outrank the person: photo, name and bio come before the interest badge. No numbers, percentages or scores for compatibility. No token cost or balance on the recipient side. No countdowns, timers, "seen" or "read". Safety actions are quiet. Touch targets at least 44 px. Text contrast WCAG AA (4.5:1, 3:1 for large text). Check every screen at 393x852, 384x824, 412x914 and a 700 px tall viewport.

## Quality bar
- Code style: match the surrounding code. Prettier: double quotes, semicolons, trailing commas, width 100. TypeScript strict, no `any`.
- Tailwind v4 classes; use the `S` strings in `components/screens/style.ts` as the reference look. Playground chrome (sidebar) uses the app's default tokens (`bg-surface`, `border-line`, `text-muted`) and must stay readable whatever the preview theme is.
- Every control changes the preview on every input event (no Apply button), shows its value, is keyboard operable, has a 44 px target and an accessible name.
- Verify yourself: `cd /home/user/intents/app && npm run typecheck` (other agents are editing at the same time: ignore errors in files you do not own, and re-run once if a file you own looks fine), and drive the page with Playwright (`require("playwright")` works; run scripts from `/tmp` with `NODE_PATH=$(npm root -g)`; Google Fonts requests fail in this sandbox, that is expected). Screenshots go in `/tmp/claude-0/-home-user/25a8b6d5-0883-55d7-b2fb-6e332eb6f628/scratchpad/shots/<agent>-*.png`; look at them.
- Do not run git commit/push. Do not edit `package.json`. Do not touch anything under `src/lib/intents-*`, `src/lib/copy.ts`, `migrations`, `docs/*.md` (the locked docs).
- Final report: under 200 words. What you built, how you verified it, "Requests" (if any), known gaps. No code dumps.

## Update 2026-11-12: owner only, and Publish to demo

- `/playground` is now **owner only**: the page calls `playgroundAccess`, which runs `requireOwner` on the server. Anyone else sees a plain "owner only" message. (The playground code still ships in the app bundle; the lock hides the page and the actions, not the code.)
- Header buttons: **Publish to demo** (stores the current design in `published_design`, validated with the Import rules, 3 MB cap), **Revert to built-in** (adds a null row; history is kept) and **Open demo** (opens `/` in a new tab).
- Publishing changes the live demo, and only when the owner presses **Publish to demo**: the live app reads the newest `published_design` row on page load (`usePublishedDesign`) and applies the tokens, the Low / Medium / High colours and the profile card module order, to every screen through one context. Nothing published, or any error, leaves the built-in design. Layout presets (compact and spacious spacing) are applied too. Icons are applied too: `readPublished` returns the icon set, per-slot choices, size and stroke (null when a part is missing or out of range), and the live route draws them with that set. A bad choice falls back to the set's default; nothing published keeps the built-in `LIVE_ICONS`. Section order is stored but not applied yet. The playground itself stays mock data.

## Update 2026-11-13: section order on live Discover

- A published design's `layout.screens` is read (well-formed keys and ids only). Live **Discover** follows `discovery:A`: the ring, the profile (card and level picker, which move together) and Previous / Next. A part sits where its first playground section sits; Previous / Next always stays last. Nothing saved, or junk, keeps the built-in order.
- Inbox, Chat and You follow in their own PRs; until then their section order is stored but not applied.

## Update 2026-11-13: section order on the live Chat card

- Live **Chat** follows `chat:B`: the match header, the safety actions (with the report form) and the messages move with the saved order. The **message box always stays last**, so a published design cannot make Chat hard to use. Nothing saved, or junk, keeps the built-in order. Block and Unmatch still ask first.
- Inbox has a single playground section, so it has no order to apply. You follows in its own PR.

## Update 2026-11-13: section order on live You

- Live **You** follows `you:B` in two places. At the top, the photo ring and the tabs (the playground's Edit-or-preview and form sections) swap by their saved order. Inside the Edit view, the form and the "Recent intent allocations" graph follow the saved order, and **Save always stays last** (with its note). Preview is unchanged. Nothing saved, or junk, keeps the built-in order.
- The Intent strength section is one field inside the form, so it moves with the form, not on its own.

## Update 2026-11-16: ring segment colours and positions are locked

Ring segment colours and positions (Distance green 12 o'clock, Age blue 3 o'clock, Intent purple 6
o'clock, Active red 9 o'clock) are locked (owner reference images, "Perfect Discovery" / "Perfect
You (Preview)"). The four real score parts (docs/14) keep their own labels — the reference images'
category names (Compatibility / Lifestyle / Interests / Values) were not adopted, since they are
not what the segments actually measure; only the four fixed pastel colours and positions came from
the reference. Shared geometry and colours live in `src/lib/ring-visual.ts`, used by the live,
animated Discover ring (`motion`, Discover only, docs/16) and by `StaticProfileRing`
(`screens/profile-ring.tsx`), a non-animated version of the same look for the Inbox opened-profile
view. Not touched: You (Preview/Edit), Landing and Onboarding keep their own decorative, dataless
rings (no other person's score exists on those screens); Chat's header has no ring (would need new
server-side scoring work for matched pairs, left for a separate decision).
## Update 2026-11-13: swipe to browse (playground demo only, PR 1 of 2)

- `SwipeBrowse` (`components/screens/swipe-browse.tsx`) exists and is demoed **only** on the playground's original Discover screen (`MockDiscover`), with `BrowseNav variant="icons"` as the keyboard, screen-reader and no-swipe alternative. Swipe only browses (left next, right previous); it never sends, passes, dismisses or spends.
- Live Discover still uses the visible text Previous / Next buttons until PR 2, which needs the owner's approval of this demo.

## Update 2026-11-17: photo drags on the swipe-to-browse demo

A drag starting on the profile photo only scrolls that photo strip (Task B, owner decision); it never
hands off to browsing people, at either end of the strip or with a single photo. Only a drag starting
outside the photo browses to the next or previous person.
