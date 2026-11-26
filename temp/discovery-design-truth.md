# discovery-design-truth.md

## Design Truth
Visual reference is the attached Discovery screen (and any images linked below).  
All layout, order, colours, inverted graph, and the 15 px hard boundary override prior conflicting rules.

## Visual references (this session)
- Design truth screenshot: the image attached in the Grok session that produced this file (Fiona, 44 / Exploring / Croydon · 62 km / segmented ring / Recent activity).
- Session context: Grok conversation that defined the inverted graph (oldest left, today rightmost outline-only) and the ≥ 15 px safe-inset rule.

## Vertical order (fixed)
1. Segmented ring + centered circular photo (max-width, proportional)
2. Name + age (large)
3. Intent badge (Exploring pill)
4. Location (pin + distance)
5. “Recent activity” graph

## Ring
- Four segments only: Distance (green, top), Active (pink, left), Age (blue, right), Intent (purple, bottom).
- Use existing DiscoverRing code, colours, labels, and geometry.
- Scale ring + photo toward maximum screen width while preserving ring-to-air proportions and vertical stack.

## Graph (inverted scale — locked)
- Exactly 7 bars.
- Oldest day leftmost (index 0), filled.
- Today rightmost (index 6), always outline-only / unfilled.
- Day-of-week labels under every bar; today’s label under the rightmost bar.
- Rolling last 7 × 24 h, synced to current UTC day.
- Linear 0–10 scale (same as You graph). No numbers on bars, no totals.
- Equal bar width and gaps, common baseline.

## Hard viewport & safe-inset rule
- All Discovery graphics (especially the activity graph, bars, and axis labels) must stay 100 % inside the device screen boundaries.
- Minimum 15 px horizontal padding / inset on both sides on any mobile viewport.
- Zero clipping of bars or labels.
- Prefer scalable / responsive layout math so proportions hold across device widths.
- Container max-width: 100 % of viewport (minus the 15 px insets).
- Ring-to-viewport ratio: maximise while keeping clean proportions.
- Activity graph: width = viewport − 30 px (15 px each side); bar width and gap calculated to fit 7 bars + labels without overflow.

## Layout tokens
- `--discover-safe-inset`: 15px
- `--ring-max-width`: calc(100vw - 30px)
- `--graph-width`: calc(100vw - 30px)
- `--graph-bar-count`: 7
- Proportional type and element scaling relative to ring / viewport.

## Conflict resolution
Any prior Discovery rule that conflicts with this visual Design Truth or the ≥ 15 px hard boundary is overridden.  
Non-conflicting existing specifications (swipe behaviour, modules, locked product rules, ring segments) are preserved.

## Approach
Slow and steady. One logical change at a time. Compact after each major piece. Prefer Haiku 4.5 or low-effort Sonnet. Stop when the screen matches this file.
