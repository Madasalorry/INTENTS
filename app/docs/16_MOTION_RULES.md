# 16 — Motion rules for agents (APPROVED)

**Status:** Approved by the product owner 2026-11-03. Change only by an explicit owner decision.
**Applies to:** every agent or AI (Claude Code, its subagents including `motion-reviewer`, and any other tool) that adds, changes, reviews or answers questions about animation in `app/`.
**Builds on:** `15_NO_BID_DESIGN_RULES.md` (design, locked), `12_COPY_RULES.md` (copy), root `CLAUDE.md`.
**Tools covered:** the `/motion` skill (`.claude/skills/motion/`), the `motion-reviewer` agent (`.claude/agents/`) and the `motion` MCP server (`.mcp.json`).

This doc adds no product rules. Where animation touches a product rule, section 5 points to the locked doc.

## 1. One subject at a time

1. Each `/motion` use and each `motion-reviewer` run targets **one file or one screen**, never the whole app or a whole folder.
2. A screen is one file in `src/components/screens/` or `src/routes/`. Components it imports directly are in scope only when the change needs them.
3. **If a request names or implies more than one subject** (for example "animate the app", "Inbox and Chat", "everything in `components/`"), **stop and ask the user which one first.** Don't pick one yourself, and don't split the work into several runs or parallel agents without asking.
4. Finish, check and report one subject before starting the next.

## 2. Motion questions go through the MCP server

1. **Always use the `search-motion-docs` MCP tool** for any Motion question: API, options, examples, Motion UI, upgrades. Open the pages it links to with the MCP resource read, not a browser.
2. **Never fetch web pages for Motion answers.** No WebFetch, WebSearch, curl or browser to motion.dev, framer.com or anywhere else, and don't rely on memory for API details.
3. Use the `insert-motion-component` MCP tool for Motion UI components, not code copied from a website.
4. If the `motion` MCP server is unavailable, say so and stop. You may still read the local skill files in `.claude/skills/motion/`, which aren't web pages. Don't fall back to the web.

## 3. Motion+ is not set up

1. Only the free `motion` MCP server is configured. The `motion-plus` server was removed on purpose (2026-11-03).
2. Don't add the `motion-plus` server, install the `motion-plus` package or ask for a Motion+ token.
3. When a result is marked Motion+ (paid), say so once and offer a free alternative from the docs or `best-practices/`.
4. MotionScore performance audits (the skill's `performance-audit` and the `motion-reviewer` agent) are a Motion+ capability and are expected to be refused. Report the refusal plainly and don't work around it.

## 4. Dependencies and code

1. The `motion` package isn't installed. **Ask before adding it.** Use `motion` / `motion/react`, never `framer-motion`.
2. Prefer CSS (Tailwind, `tw-animate-css`, the skill's CSS spring `linear()` output) when it does the job. Use `motion/react` only for what CSS can't do: exit animations, layout animations or gestures. Follow the skill's `best-practices/css-or-motion.md`.
3. Every new animation respects `prefers-reduced-motion` (Tailwind `motion-safe:` / `motion-reduce:`, or Motion's reduced-motion support).
4. No on-screen wording in animation code. Wording goes through `src/lib/copy.ts` (`t("key")`) and `12_COPY_RULES.md`.

## 5. Design guardrails (from `15_NO_BID_DESIGN_RULES.md`, locked)

Each animation must pass the no-bid checklist. The ones animation most often breaks:

- **A1:** no animated numbers, counters or balances on the recipient's side.
- **A4:** no pulsing, ticking, countdown or "waiting" motion on pending interests.
- **A6:** badge levels may differ in tone (weight or tint) but never in motion that reads as a medal or score. No sparkles, glows, fills, meters or a bigger effect for Strong interest.
- **A7:** motion must not make the badge more prominent than the person's photos, name or bio.
- **A8 and A9:** no animated compatibility indicator, and nothing that highlights or explains list order or the Inbox boost.
- **A10:** the sender's confirm sheet stays calm. No motion that nudges towards a higher level.
- **Section B:** empty states stay calm. Primary actions stay in thumb reach with 44 × 44 px targets, and layouts still work at 700 px height.

For anything not covered here, give the docs/15 section C verdict: **Passes**, **Needs decision** or **Breaks a locked rule**. A celebration on a new match is **Needs decision**. Don't build it without the owner.

## 6. Checks before reporting

1. From `app/`: `npm run typecheck` and `npm test` (see root `CLAUDE.md`, Checks).
2. Check the changed screen on the reference devices in `/devices.html`, with reduced motion on and off.
3. Report per subject: what moves, why, the docs/15 verdict and any Motion+ result skipped.

## 7. Keeping token use low

- Keep each request to one subject (section 1).
- Quote only the parts of MCP results you use. Don't paste whole doc pages into chat.
- Run `motion-reviewer` only when the user asks. It starts cold and costs more.
