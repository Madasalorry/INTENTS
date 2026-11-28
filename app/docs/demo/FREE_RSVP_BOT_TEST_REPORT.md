# free-rsvp vs Main_01: INTENTS bot-test comparison (text version for review)

> Report only. This is not a product rule and changes no rule, score, cost or copy. Counts only; no emails, names or message text.

**Status: provisional.** Main_01 (the `main` arm under the same script) has not been loaded. The comparator here is the earlier reference run **Ref_Nov26** (older code, no messaging, unrecorded settings). One run per arm, so there is no run-to-run noise estimate. Bots decide by a fixed hash (33% interest back, 33% dismiss, 34% silence): this data shows plumbing, not human preference.

## Data and method
- free-rsvp: branch `Free_RSVP` @ f774237, 30 virtual days, 12 simulated testers, seed 20261107, 615 samples reduced to end-of-day values (day 0 to 30).
- Ref_Nov26: 30 daily samples; sample k plotted at day k+1; one stray production event removed.
- Rates are per interest sent. 'Received', messages and time-to-match are not compared (counted differently / simulator constants / whole-day resolution).
- Intervals: ratios = Katz log (95%); proportions = Wilson (95%); count bands = exact Poisson (Garwood), an interpretive aid; difference band = normal approximation, SE = sqrt(a+b).

## Final values at day 30

| Measure | Ref_Nov26 | free-rsvp |
|---|---|---|
| Interests sent | 146 | 265 |
|   standard | 67 | 94 |
|   high | 37 | 82 |
|   strong | 42 | 89 |
| Answers (= matches) | 4 | 22 |
| Dismissals | 5 | 20 |
| Tokens spent | 388 | 785 |
| Profile views | 917 | 893 |

Tokens spent by recipients: 0 in both runs. Answers equal matches on every day in both runs.

## Rate ratios, free-rsvp / Ref_Nov26 (per interest sent)

| Outcome | free-rsvp | Ref_Nov26 | Ratio [95% CI] |
|---|---|---|---|
| Answers = matches | 22/265 = 8.3% | 4/146 = 2.7% | 3.03 [1.06, 8.62] |
| Dismissals | 20/265 = 7.5% | 5/146 = 3.4% | 2.20 [0.84, 5.75] |
| Standard share of sends | 94/265 = 35.5% | 67/146 = 45.9% | 0.77 [0.61, 0.98] |
| High share of sends | 82/265 = 30.9% | 37/146 = 25.3% | 1.22 [0.88, 1.70] |
| Strong share of sends | 89/265 = 33.6% | 42/146 = 28.8% | 1.17 [0.86, 1.59] |

Tokens per interest: 2.96 vs 2.66. Profile views per interest: 3.37 vs 6.28 (no interval; not binomial).

## Where 100 interests sent end up

| Run | Answered | Dismissed | Neither by day 30 |
|---|---|---|---|
| free-rsvp | 8.3 | 7.5 | 84.2 |
| Ref_Nov26 | 2.7 | 3.4 | 93.8 |

## Events per 5-virtual-day period (free-rsvp | Ref_Nov26)

| Days | Sent | Matches | Dismissed | Tokens | Views |
|---|---|---|---|---|---|
| 1-5 | 52 \| 24 | 3 \| 2 | 5 \| 0 | 142 \| 64 | 177 \| 140 |
| 6-10 | 50 \| 32 | 3 \| 1 | 5 \| 1 | 150 \| 82 | 138 \| 149 |
| 11-15 | 47 \| 26 | 4 \| 1 | 6 \| 1 | 125 \| 84 | 153 \| 165 |
| 16-20 | 48 \| 20 | 7 \| 0 | 1 \| 1 | 154 \| 42 | 152 \| 155 |
| 21-25 | 38 \| 23 | 4 \| 0 | 1 \| 1 | 130 \| 57 | 150 \| 159 |
| 26-30 | 30 \| 21 | 1 \| 0 | 2 \| 1 | 84 \| 59 | 123 \| 149 |

## Key findings (computed)
- 22 matches from 265 interests sent (8.3%), against 4 from 146 (2.7%).
- The previous run gains nothing after day 11; free-rsvp adds 5 matches in days 21 to 30.
- Answers and matches per interest sent: 22/265 against 4/146.
- Dismissals per interest sent: ratio 2.20 [0.84, 5.75]; the interval includes 1.
- Answered: 8.3 against 2.7 per 100 sent. Dismissed: 7.5 against 3.4.
- Neither answered nor dismissed: 84.2 against 93.8 per 100 sent, so most interests get no response in both runs.
- free-rsvp is larger on: Interests sent, Matches, Matches per 100 sent, Dismissals per 100 sent, High + Strong share (%).
- The previous run is larger on: Profile views (917 against 893 views).
- Matches difference by period: +1, +2, +3, +7, +4, +1.
- Interests sent difference by period: +28, +18, +21, +28, +15, +9.

## Hypotheses (untested)
- H1: free accept removes the bot's cost check (a bot used to skip a reply it could not afford). Fits 22 vs 4 answers. Test: count skipped replies in a Main_01 run, or raise the bots' allowance on main.
- H2: the runs differ in setup (messaging, volume, seed handling, settings). Test: Main_01 with the same script and flags.
- H3: the candidate pool shrinks (one match per pair; matched, pending or dismissed pairs hidden), explaining the late fall in sends. Test: log Discover pool size per tester per day.
- H4: most sends go to profiles that never answer (only bots answer). Test: split sends by recipient type.
- H5: bot decisions are fixed hashes, so acceptance cannot show a human preference change.

## Limitations
- Comparator is a stand-in, not Main_01; the stand-in has only 4 matches so its interval is wide.
- Intervals assume independent events; interests from the same tester are clustered, so true uncertainty is larger.
- No product rule, score or cost was changed or tuned from this data (CLAUDE.md: do not optimise on early beta analytics).

## Daily cumulative series (day, then free-rsvp | Ref_Nov26)

| Day | Sent | Matches | Dismissed | Tokens | Views |
|---|---|---|---|---|---|
| 0 | 0 \| 0 | 0 \| 0 | 0 \| 0 | 0 \| 0 | 0 \| 0 |
| 1 | 12 \| 6 | 1 \| 1 | 3 \| 0 | 38 \| 14 | 54 \| 24 |
| 2 | 23 \| 10 | 1 \| 1 | 5 \| 0 | 63 \| 26 | 88 \| 45 |
| 3 | 31 \| 14 | 2 \| 2 | 5 \| 0 | 77 \| 40 | 118 \| 74 |
| 4 | 42 \| 19 | 3 \| 2 | 5 \| 0 | 105 \| 51 | 148 \| 107 |
| 5 | 52 \| 24 | 3 \| 2 | 5 \| 0 | 142 \| 64 | 177 \| 140 |
| 6 | 62 \| 31 | 3 \| 2 | 6 \| 0 | 172 \| 83 | 203 \| 168 |
| 7 | 74 \| 37 | 3 \| 2 | 8 \| 0 | 208 \| 99 | 232 \| 199 |
| 8 | 82 \| 41 | 4 \| 2 | 10 \| 1 | 232 \| 111 | 253 \| 226 |
| 9 | 91 \| 51 | 5 \| 3 | 10 \| 1 | 257 \| 137 | 290 \| 260 |
| 10 | 102 \| 56 | 6 \| 3 | 10 \| 1 | 292 \| 146 | 315 \| 289 |
| 11 | 115 \| 65 | 7 \| 4 | 11 \| 1 | 331 \| 185 | 342 \| 321 |
| 12 | 125 \| 68 | 8 \| 4 | 15 \| 2 | 349 \| 196 | 380 \| 349 |
| 13 | 134 \| 74 | 8 \| 4 | 15 \| 2 | 372 \| 208 | 413 \| 384 |
| 14 | 142 \| 77 | 10 \| 4 | 16 \| 2 | 396 \| 215 | 443 \| 418 |
| 15 | 149 \| 82 | 10 \| 4 | 16 \| 2 | 417 \| 230 | 468 \| 454 |
| 16 | 157 \| 85 | 12 \| 4 | 16 \| 2 | 447 \| 235 | 503 \| 481 |
| 17 | 167 \| 87 | 12 \| 4 | 16 \| 2 | 467 \| 239 | 542 \| 514 |
| 18 | 177 \| 91 | 13 \| 4 | 17 \| 2 | 501 \| 249 | 564 \| 545 |
| 19 | 185 \| 95 | 15 \| 4 | 17 \| 3 | 525 \| 255 | 590 \| 579 |
| 20 | 197 \| 102 | 17 \| 4 | 17 \| 3 | 571 \| 272 | 620 \| 609 |
| 21 | 205 \| 106 | 17 \| 4 | 17 \| 3 | 601 \| 280 | 651 \| 638 |
| 22 | 214 \| 112 | 19 \| 4 | 18 \| 3 | 632 \| 300 | 685 \| 672 |
| 23 | 221 \| 113 | 19 \| 4 | 18 \| 3 | 655 \| 303 | 712 \| 705 |
| 24 | 229 \| 118 | 19 \| 4 | 18 \| 3 | 681 \| 316 | 744 \| 739 |
| 25 | 235 \| 125 | 21 \| 4 | 18 \| 4 | 701 \| 329 | 770 \| 768 |
| 26 | 242 \| 131 | 21 \| 4 | 19 \| 4 | 718 \| 351 | 807 \| 800 |
| 27 | 249 \| 138 | 21 \| 4 | 19 \| 5 | 737 \| 372 | 836 \| 828 |
| 28 | 258 \| 141 | 21 \| 4 | 20 \| 5 | 762 \| 383 | 866 \| 855 |
| 29 | 265 \| 142 | 22 \| 4 | 20 \| 5 | 785 \| 384 | 893 \| 888 |
| 30 | 265 \| 146 | 22 \| 4 | 20 \| 5 | 785 \| 388 | 893 \| 917 |

