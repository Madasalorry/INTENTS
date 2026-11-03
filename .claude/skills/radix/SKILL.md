---
name: radix
description: Rules for using Radix (the radix-ui package) in the INTENTS app. Use when asked to add, swap or change a dialog, sheet, dropdown, switch, tabs or any other Radix part, or when the user runs /radix. Works on exactly one file or screen per run.
argument-hint: "<one file path or one screen name>"
---

# /radix: Radix rules for agents

Target: `$ARGUMENTS`

Everything below applies to any agent or AI working with Radix in this repo. `CLAUDE.md`
and the locked docs in `app/docs/` always win over this file.

## 1. One target per run (check first, before anything else)

`/radix` works on **one file or one screen at a time, never the whole app.**

Before you read or change any code, check the target:

- **Exactly one file** (for example `app/src/components/screens/inbox.tsx`) or **exactly one
  screen** from the table below: go ahead.
- **Empty, or more than one subject** ("inbox and chat", two paths, a folder, a glob,
  "all", "everywhere", "the whole app", "every select"): **stop and ask** which one to do
  first. List the candidates from the table as options, then wait. Change nothing until the
  user picks one.
- **Unclear** (a name that matches no file or screen, or a component name used on several
  screens): stop and ask, with your best guesses as options.
- **One file that several screens share** (`fields.tsx`, `shell.tsx`): say which screens it
  affects and ask the user to confirm before you edit.

| Screen | File(s) | Radix candidates today |
|---|---|---|
| discover | `screens/profile.tsx` (`ProfileCardView`, `LevelChoices`) | Sheet for the level picker |
| inbox | `screens/inbox.tsx` | ConfirmDialog for Block |
| chat | `screens/chat.tsx` | ConfirmDialog for Unmatch |
| you | `screens/you.tsx` (+ `fields.tsx`, shared) | Tabs (Edit / Preview), Select |
| onboarding | `screens/shell.tsx` (`OnboardingView`) (+ `fields.tsx`, shared) | Select |
| shell | `screens/shell.tsx` (`AppShell`) | none: the bottom bar is navigation, not Tabs |
| kit | `components/ui/*`, `playground/preview/kit-screen.tsx` | the kit itself |

Paths are under `app/src/components/`. Never touch `archive/`.

## 2. Read before you change

1. `CLAUDE.md` (fixed rules, pinned items).
2. `app/docs/15_NO_BID_DESIGN_RULES.md` (every UI change).
3. `app/docs/12_COPY_RULES.md` (if any words appear or change).
4. `app/src/components/ui/index.ts` and the wrapper you will use.
5. The target file, in full.

If the change would touch a pinned item in `CLAUDE.md` (for example DISMISS-01, VIEW-01, DISC-01
or anything about Discover or Inbox order), stop and ask.

## 3. Use the kit, not Radix directly

- Screens import from `@/components/ui` only: `Sheet`, `SheetClose`, `ConfirmDialog`,
  `Select`, `Switch`, `Tabs`.
- Only `app/src/components/ui/` and `app/src/components/playground/` may import
  `radix-ui` directly.
- Never add a separate `@radix-ui/react-*` package. `radix-ui` is the one dependency.
- Need a Radix part the kit doesn't have? Stop and propose a new wrapper in `components/ui/`
  as its own step, with a playground Kit preview. Don't inline it in a screen.

| Today | Use |
|---|---|
| Native `<select>` | `Select` (same `value` / `onChange`; `""` for Skip still works) |
| A choice made in a panel from the bottom (interest level) | `Sheet` |
| An action that can't be undone (Block, Unmatch, remove photo) | `ConfirmDialog` |
| An on/off setting that **already exists** | `Switch` |
| Two or more views inside one screen | `Tabs` |
| Moving between screens (bottom bar) | Keep the buttons. Not Tabs. |

## 4. Never use (locked design rules)

- **Slider, Progress or any meter** for interest levels, tokens or compatibility (docs/15 A6, A8).
- **Counts, dots or "new" markers** on tabs, triggers or badges (A1, A3, A5).
- **Countdowns, timers or "waiting"** states in any overlay (A4).
- **Toasts or notices** that tell the other person about a block, report, flag or dismissal (A11).
- **Tooltip or HoverCard** for anything essential: phones have no hover.
- **Costs or balances** anywhere the recipient can see (A1, A10). The sender's sheet may show them.
- **More than one overlay open at once** (one idea per screen).

## 5. Behaviour stays the same

A Radix swap changes how something looks and is operated, never what it does:

- Same server calls, same arguments, same order of steps.
- Costs, the daily cap, the 409 responses, refunds, expiry, matching, Discover and Inbox order:
  untouched.
- Safety actions stay quiet. Adding a ConfirmDialog in front of Block is a UI step only.
- A new setting, a new confirm step that changes the flow, or new wording needs an explicit
  product decision. Stop and ask.

## 6. Wording

- Every label is a prop from `t("key")` in `app/src/lib/copy.ts`. No text inside components.
- New keys may only copy a line from `app/docs/12_COPY_RULES.md` word for word, including
  curly apostrophes.
- If the doc has no line for what you need, don't write one. Stop and ask the owner.
- Playground-only demo text must say it is a sample.

## 7. Layout and access (docs/15 section B)

- Touch targets are at least 44 × 44 px; primary buttons 48 px tall.
- Overlays open from the bottom, clear the home indicator, are at most 85% of the screen
  tall and scroll inside themselves at 700 px tall.
- Only tokens from `app/src/styles.css` and classes from `screens/style.ts`. Text meets WCAG AA.
- Every Sheet has a title. ConfirmDialog keeps focus on Cancel first. Every Select and Switch
  has a label. Focus returns to the opener on close (the kit does this; don't override it).

## 8. Checks before you finish

Run from `app/`:

1. `npm run typecheck`
2. `npm test` with `TEST_DATABASE_URL` set to a throwaway Postgres whose name contains `test`
   (run `npm run db:migrate` against it first). Expect 0 failures and 9 skipped.
3. Open `/playground` and check the changed screen on all four devices: iPhone 15 Pro,
   Galaxy S23 Ultra, Galaxy A51 and the 700 px short screen. Open and close each overlay with
   touch and keyboard.
4. If a live screen changed, run `npm run test:e2e`.

## 9. Report back

One small pull request per target. In your reply give:

- the target, and what changed;
- the docs/15 verdict: **Passes**, **Needs decision** (say what) or **Breaks a locked rule** (don't build it);
- the check results, including anything not run and why;
- the next single target you suggest.
