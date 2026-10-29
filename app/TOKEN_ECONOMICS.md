# Token economics

Locked. Do not change without a new Gate.

- Daily grant is 10. Unused tokens do not roll over.
- Daily spend is capped at 10 even when a refund leaves the balance above 10.
- A Strong refund can leave the balance as high as 15. The next day still grants 10 and resets `daily_spend`.
- Costs: Interested 1, Highly interested 3, Strong interest 5.
- One interest per person while it is pending. No upgrade. The next profile is shown after a choice.
- A second send on that pair returns 409 `active_interest_exists` and does not spend.
- After a quiet 7-day expiry, the original cost is refunded once and a new interest is allowed.
- Ignored, matched, blocked, reported, and unmatched interests do not refund.
- The other person never sees the cost.
