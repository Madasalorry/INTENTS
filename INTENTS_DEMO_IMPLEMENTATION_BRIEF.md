INTENTS — Web-Based MVP Demo Extension
Claude Code Implementation Brief
PROJECT CONTEXT
INTENTS is an existing dating-app MVP.
The project has migrated from Grok Build following completion of EPIC 1 and EPIC 2.
Claude Code is the primary development environment.
There is already a working browser-based MVP and an existing GitHub repository.
The objective is to extend the existing application into a remotely accessible, authenticated web demo for controlled testing.
Do not rebuild the application from scratch.
Treat the existing repository, working implementation and established mechanics as the source of truth.
1. FIRST TASK: INSPECT THE EXISTING APPLICATION
Before making changes:

1. Inspect the repository structure.
2. Identify the existing framework, frontend, backend, database and authentication implementation.
3. Identify the current application routes and user journeys.
4. Identify the existing INTENTS mechanics and how they are implemented.
5. Identify the existing profile data structure, relationship categories, preferences and compatibility/search logic.
6. Identify which sign-up/sign-in functionality has been removed, disabled or bypassed.
7. Identify existing analytics, logging and testing functionality.
8. Identify the existing deployment configuration.

Produce a short technical assessment covering:

* What already works.
* What can be reused.
* What needs restoring.
* What needs adding.
* Any architectural or technical limitations.

Do not modify working functionality simply to replace it with a different implementation.
If important decisions cannot be established from the repository, flag them rather than inventing answers.
After the assessment, proceed with implementation in logical stages. Stop and request approval before any major architectural replacement or change to existing product mechanics.
2. OBJECTIVE: WEB-BASED DEMO
Create a browser-accessible version of INTENTS that can be hosted on a free or no-cost development platform.
The demo must:

* Work on desktop browsers.
* Have a responsive mobile layout.
* Use the existing application and mechanics.
* Support the core profile browsing and INTENTS allocation journeys.
* Use generated fictional profiles.
* Support authenticated access.
* Record meaningful test activity and metrics.
* Be accessible through a shareable web URL.

This is a controlled development demo, not a public commercial launch.
3. GENERATED TEST PROFILES
Create a seeded population of at least 20 fictional profiles.
Minimum population

* 10 male profiles.
* 10 female profiles.

Use the application's existing gender, identity and preference fields wherever possible.
Do not change the existing user/profile data model unnecessarily.
Profile attributes
Each profile should have plausible, randomly assigned:

* Name.
* Age.
* Gender.
* Profile photograph or suitable generated avatar.
* Location.
* Relationship preference / looking for.
* Interests.
* Short biography.
* Other attributes required by the existing application.

All profiles must be fictional and use generated or appropriately licensed imagery.
Do not use real people's personal information or photographs without permission.
Age distribution
Use a varied age distribution appropriate to the existing application's supported age range.
Avoid assigning every profile a similar age.
Locations
All generated profiles must be located within 100 km of a configurable demo centre.
Requirements:

* Use real, recognisable geographical locations.
* Generate plausible variation in distance and direction.
* Ensure coordinates and displayed location names are consistent.
* Avoid duplicate locations where possible.
* Make the demo centre configurable through seed configuration.
* Do not assume a particular city without checking the existing project configuration.

Include sufficient geographical variation to test the existing location and distance behaviour.
Relationship preference distribution
The default test population should be heavily weighted towards FWB (Friends With Benefits) categories.
Use the existing relationship preference taxonomy.
Target approximately 70% of the generated population towards FWB-related preferences, where supported by the existing category structure.
Distribute the remaining profiles across other existing relationship categories to preserve variety and test filtering.
Do not invent new relationship categories simply to satisfy the distribution.
Interests and profile variation
Create realistic combinations of interests.
Avoid making profiles appear artificially identical.
Use combinations that allow the existing compatibility and matching mechanics to produce varied results.
Seed management
Create a repeatable seed mechanism.
Requirements:

* Seed profiles should be identifiable as demo/test data.
* Re-running the seed process should not create uncontrolled duplicates.
* Provide a way to reset and regenerate the test population.
* Preserve the authenticated owner's account.
* Never delete or modify real user data during a seed reset.

4. SEARCH CRITERIA AND DISCOVERABILITY
Configure the initial demo population and search preferences to maximise discoverability using the application's existing mechanics.
The purpose is to make the initial testing experience productive, with a sufficient number of visible potential matches.
Inspect the existing:

* Age preferences.
* Gender preferences.
* Relationship preferences.
* Location radius.
* Compatibility thresholds.
* Exclusion rules.
* Profile visibility rules.
* Any existing filtering or ranking behaviour.

Use broad but logically valid default preferences within the existing mechanics.
Do not bypass hard eligibility, safety or exclusion rules merely to increase profile counts.
Ensure the demo owner can discover a useful proportion of the generated population.
IMPORTANT — DISCOVERABILITY PARKING LOT
Do not redesign, rebalance or introduce new discoverability mechanics during this task.
Record discoverability as a separate future investigation.
Create an entry in the project backlog:
DISC-01 — Explore and optimise profile discoverability.
Include:

* Current discoverability behaviour.
* Existing filtering and ranking rules.
* Potential causes of low profile visibility.
* Suggested experiments.
* Metrics needed to assess improvements.

Do not implement these proposed changes without separate approval.
5. AUTHENTICATION — DEV MODE ONLY
Restore the application's sign-up and sign-in experience.
However, this demo must only be accessible using the owner's personal account.
Required behaviour

* Restore the sign-in screen.
* Restore the sign-up/account creation flow where supported by the existing authentication system.
* Restrict actual demo access to the owner's explicitly configured personal login.
* Other users must not be able to access the demo by creating accounts.
* Keep the demo visibly marked as DEV MODE.
* Display a persistent development/demo indicator after authentication.

Access control
Implement an explicit development access-control mechanism.
Requirements:

1. Use an environment variable to define the authorised personal account email.
2. Enforce the restriction on the server/backend, not just through frontend navigation.
3. Unauthorised accounts must not gain access by calling application APIs directly.
4. Disable public self-registration or restrict account creation to an invitation/authorised flow.
5. Ensure that only the authorised account can access the demo's protected data and analytics.
6. Provide a clear unauthorised-access message.
7. Keep authentication secrets and credentials out of source control.

Suggested configuration:

* APP_ENV=development
* DEMO_MODE=true
* DEMO_ALLOWED_EMAIL=[owner@example.com](mailto:owner@example.com)

Use a placeholder in documentation. Never invent or hardcode the owner's email address.
If the existing authentication system supports it, provision the owner's account through a secure invitation or account creation process.
Do not introduce a new authentication provider unless the existing implementation cannot reasonably support the requirement.
Important distinction
The application may be publicly reachable at its web URL.
Its protected functionality must not be publicly accessible.
Do not confuse deployment visibility with user access permissions.
6. TEST DATA AND METRICS
Implement a lightweight analytics system to record meaningful interactions with the demo.
The purpose is to understand how the existing INTENTS mechanics behave during testing.
Avoid unnecessary tracking or collecting sensitive personal information.
Events to capture
Use the existing application terminology and event architecture wherever possible.
At a minimum, capture:
Access and navigation

* Successful sign-in.
* Failed sign-in.
* Session start.
* Session end.
* Profile viewed.

Discovery

* Profiles displayed.
* Profiles filtered out.
* Search criteria changed.
* Profile interaction or selection.

INTENTS mechanics

* Intent level selected.
* Intent allocation confirmed.
* Intent allocation cancelled.
* Allowance before allocation.
* Allowance after allocation.
* Remaining allowance.
* Allocation expiry or refund, if supported by the existing implementation.

Matching

* Match generated.
* Match accepted.
* Match declined or dismissed.
* Conversation initiated, if supported.

Event data
Where appropriate, capture:

* Event ID.
* Timestamp.
* Event type.
* Authenticated demo user ID.
* Demo profile ID.
* Relevant intent level.
* Relevant allowance values.
* Relevant search/filter configuration.
* Session ID.

Do not record:

* Passwords.
* Authentication tokens.
* Unnecessary personal information.
* Private message contents.
* Sensitive profile information in analytics events.

Use pseudonymous IDs where practical.
Analytics dashboard
Provide a simple owner-only dashboard showing:

1. Total profiles available.
2. Profiles viewed.
3. Profile-to-intent allocation conversion.
4. Distribution of INTENTS levels selected.
5. Total allocations.
6. Allowance consumption.
7. Match outcomes.
8. Allocation cancellations and expiry/refund outcomes, where implemented.
9. Search/filter activity.
10. Session activity.

Use simple charts and summary figures.
Provide CSV export of the underlying event data.
Data integrity

* Record events reliably.
* Avoid duplicate events caused by page refreshes or repeated rendering.
* Distinguish test seed data from real application data.
* Make demo data resettable without deleting the owner's account.
* Document event definitions and calculations.

If an analytics feature cannot be implemented reliably using the existing architecture, explain the limitation and propose the smallest suitable alternative.
7. FREE HOSTING AND DEPLOYMENT
Prepare the application for deployment to a free hosting platform.
First inspect the existing stack and recommend the least disruptive option.
Potential options include:

* Vercel Hobby for compatible web applications.
* Cloudflare Pages for suitable frontend/static or supported full-stack deployments.
* Supabase Free for compatible authentication and database requirements.

Do not migrate the application simply because another platform is available.
Assess:

* Framework compatibility.
* Existing database requirements.
* Authentication support.
* Server-side functionality.
* Environment variable handling.
* Analytics storage.
* Deployment complexity.
* Free-tier limitations.
* Whether the provider's free plan permits the intended use.

Deployment requirements
Prepare:

* Production-style build configuration for the demo.
* Environment variable documentation.
* Database setup/migration instructions.
* Seed data instructions.
* Deployment configuration.
* HTTPS.
* Authentication callback configuration.
* A documented rollback procedure.

The target is a no-cost development demo, not a promise of permanently free commercial hosting.
Do not enable paid services, billing or external subscriptions without approval.
Do not deploy until the owner has reviewed the access-control configuration and environment requirements.
8. SECURITY AND DATA PROTECTION
Treat this as a private development environment even though the web URL is publicly reachable.
Requirements:

* No publicly accessible demo profiles through unauthenticated API requests.
* No public analytics endpoint exposing user activity.
* No secrets committed to GitHub.
* Server-side access checks.
* Appropriate session handling.
* Protection against unauthorised data modification.
* Clear distinction between generated test data and real user data.
* No real payment processing.
* No real user notifications or external messages.
* No production deployment or public registration.

9. TESTING AND ACCEPTANCE
Create tests for:
Authentication

* Owner can sign in.
* Unauthorised account is rejected.
* Public registration cannot bypass the allowlist.
* Protected routes reject unauthenticated requests.
* Protected API endpoints reject unauthorised requests.

Profiles

* At least 20 profiles are generated.
* At least 10 male and 10 female profiles exist.
* All generated locations are within 100 km of the configured centre.
* Approximately 70% use existing FWB-related categories.
* Profile attributes are sufficiently varied.
* Seed operations do not create uncontrolled duplicates.

Existing mechanics

* Existing browsing behaviour still works.
* Existing INTENTS allocation behaviour still works.
* Existing allowance rules remain intact.
* Existing compatibility and filtering behaviour remain intact.
* No unintended changes to existing mechanics.

Analytics

* Required events are captured.
* Event values are consistent with actual application actions.
* Duplicate events are controlled.
* Dashboard calculations match the underlying event records.
* CSV export works.

Responsive design

* Desktop browser.
* Mobile browser.
* Tablet where supported.

10. DELIVERABLES
Produce the following within the existing repository:

1. Working browser-based demo.
2. Authentication and Dev Mode access restrictions.
3. Generated test profile seed data.
4. Configurable demo location and profile distribution.
5. Analytics event collection.
6. Owner-only analytics dashboard.
7. CSV export.
8. Automated tests.
9. Hosting and deployment instructions.
10. Environment variable example file.
11. Updated README.
12. Technical implementation summary.
13. Open issues and limitations.
14. DISC-01 discoverability investigation backlog entry.

Keep the implementation modular and maintainable.
11. IMPLEMENTATION PROCESS
Work in clearly identifiable stages.
Stage A — Repository assessment
Inspect the current application and produce the technical assessment.
Stage B — Implementation plan
Identify the smallest changes needed and report any decisions requiring owner approval.
Stage C — Demo profiles and authentication
Implement seeded profiles and restricted Dev Mode access.
Stage D — Analytics
Implement event collection, dashboard and CSV export.
Stage E — Deployment preparation
Prepare the free hosting route and document configuration.
Stage F — Testing and handover
Run tests, report results and prepare deployment instructions.
At the end of each stage:

* Summarise what changed.
* List files changed.
* Report tests run and results.
* Identify outstanding issues.
* State whether the next stage can proceed safely.

Do not silently change existing INTENTS mechanics.
Do not delete existing functionality.
Do not deploy publicly or enable billing without explicit owner approval.
FINAL SUCCESS CRITERION
The result should be an authenticated, browser-accessible INTENTS demo with a varied fictional test population, working existing mechanics, useful activity metrics and a documented route to free hosting.
It must be possible to share the URL while ensuring that only the owner's personal login can access the application.

---

## Conflicts with current repo

*Added on 30 Oct 2026 by checking this brief against `CLAUDE.md` only. It records conflicts and open decisions; it adds no requirements. Labels: **Specified** (already decided in the repo), **Proposed** (a suggested way to reconcile), **Needs approval** (an owner decision).*

1. **DISC-01 vs the pinned "DMech" item.**
   - **Specified:** `CLAUDE.md` already pins "Discoverability mechanics (DMech)" for the start of Epic 3, Sprint 2, with the same scope: current state, alternatives, and how discovery and compatibility interact. Locked score and order rules need an explicit product decision before any change.
   - **Proposed:** treat DISC-01 and DMech as one item. Use the DMech pin as the backlog entry, and add the brief's extra headings (potential causes of low visibility, suggested experiments, metrics).
   - **Needs approval:** which name to keep, DISC-01 or DMech.

2. **Sign-up/sign-in vs `npm run dev` dev-user mode and the pinned email sign-in item.**
   - **Specified:** `npm run dev` deliberately runs with sign-in off as a single built-in Dev User, because the Grok, Google and X sign-in broker fails outside Grok's platform. `npm run dev:auth` keeps sign-in on. Email and password sign-in is pinned and still to be decided.
   - **Proposed:** the brief's restored sign-in maps onto the pinned item: switch on `emailAndPasswordEnabled`, add the `/login` form, and hide the Grok buttons unless the broker is configured. This uses the existing auth library, so no new provider is needed. Add the `DEMO_ALLOWED_EMAIL` allowlist in the server's auth middleware. Keep dev-user mode for quick local looks.
   - **Needs approval:** whether `npm run dev` stays in dev-user mode or switches to sign-in with the allowlist. Note that dev-user mode refuses to start when `DATABASE_URL` is set, so any hosted demo must run with sign-in on.

3. **FWB-heavy seed profiles vs casual mode.**
   - **Specified:**
     - The existing taxonomy has one FWB-related category: intent `nsa` ("Short-term or FWB").
     - Casual mode is an opt-in wording layer only for `nsa`, with six styles (`fun`, `fwb`, `consistent`, `exploring`, `chat_first`, `dtf`).
     - `dtf` is for testing only and pinned for review before deployment.
     - The casual style is shown only when both people are casual.
     - Updates that set `intent` must reset `copy_mode` and `casual_style` in the same statement.
   - **Proposed:** "about 70% FWB-related" means about 70% of seeded profiles have intent `nsa`, with the rest spread across the other five intents. The brief says not to invent new categories.
   - **Needs approval:**
     - whether seeded `nsa` profiles use casual mode, and which styles, including whether any seed uses `dtf`;
     - whether "FWB-related" means only `nsa`, or should also count the casual style `fwb`.

4. **Discovery defaults vs locked score and filter rules.**
   - **Specified:**
     - Discover sorts by compatibility only, and the Inbox boost is +0 / +5 / +7.
     - Intent scoring is fixed (same +20, one step +14, two steps +7, `not_sure` +10, farther 0).
     - A deal-breaker is off by default.
     - Block, report and flag rules and the one-match-per-pair rule are fixed.
     - Compatibility scores are never shown.
   - **Proposed:** set "broad but valid" defaults only through each seeded or owner profile's own preference values (age range, distance, no deal-breaker). Don't change scoring, ordering or hard filters, consistent with the brief's own parking-lot rule.
   - **Needs approval:** none, as long as the defaults stay within those rules. Any change to the rules goes to DMech/DISC-01.

5. **Other `CLAUDE.md` items the brief touches.**
   - **Specified:**
     - On-screen wording lives in `src/lib/copy.ts`, so new demo text such as "DEV MODE" and the unauthorised-access message belongs there.
     - Migrations go through `scripts/migrate.mjs` as new numbered files only.
     - Photos are stored in Postgres (`photo_files`), not on disk.
     - Expiry runs daily via `/api/cron/expire` and needs `CRON_SECRET`.
     - The DTF review is pinned for before any deployment.
   - **Proposed:** Stage E (deployment) should include the existing README "Before deployment" checklist and `app/docs/ROLLBACK.md`.
   - **Needs approval:** the DTF keep-or-replace decision before any hosted demo.
