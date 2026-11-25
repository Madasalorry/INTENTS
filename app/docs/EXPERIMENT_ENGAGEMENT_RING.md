# Experiment: Post-Match Engagement Ring

**Branch:** `experiment/post-match-engagement-ring`
**Status:** Experimental — isolated from main behaviour.

## What it does

After a mutual match only, shows a ring intensity around the other person's
photo. The ring strength combines:

- **Compatibility** (0–100, existing score) × 0.40
- **Depth/frequency** (photos viewed, bio scrolled, return visits, time on profile) × 0.35
- **Intent level** (standard=1, high=3, strong=5, normalised to 0–1) × 0.25

Output is a single 0–1 strength value. Nothing is surfaced before a match.
Discover order and Inbox sort are unchanged.

## Files

| File | Purpose |
|------|---------|
| `src/lib/intents-engagement.ts` | Pure functions: `depthScore`, `engagementRing` |
| `scripts/compare-engagement.mjs` | Comparison script (no DB needed) |

## Run the comparison

```bash
cd app
node scripts/compare-engagement.mjs
```

Outputs:
1. Existing model stats (compatibility, inbox key, level distribution)
2. Experimental ring strengths for high-depth vs low-depth simulated viewers
3. Delta between high and low depth
4. Integrity check (fails if existing behaviour breaks)

## What it does NOT change

- Discover order (compatibility-first, locked)
- Inbox sort (inboxKey = compat + level boost)
- Interest badges (visible in Discover/Inbox as today)
- Token costs (1/3/5) or allowance (10/day)
- Any existing DB table or migration
