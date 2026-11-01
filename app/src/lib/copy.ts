/**
 * All user-facing wording for the app's screens, in one place.
 *
 * Standard = the locked copy (docs/12_COPY_RULES.md). Change wording here, not in
 * components, and only with a product decision. Casual mode wording will be added
 * as a second set (see docs/explore/12_COPY_RULES_CASUAL.md on claude/explore-casual).
 *
 * Not here on purpose: stored data values that happen to be readable (kids /
 * smoking / drinking options, report reasons, tab ids) and the "Looking for" labels
 * in intents-profile.ts. Changing those changes saved data or matching.
 */

export const COPY = {
  standard: {
    // Brand and landing (signed out)
    appName: "INTENTS",
    landingTitle: "A quieter kind of interest.",
    landingBody: "You get 10 tokens each day. Choose once. They only see a badge. No one is owed a reply.",
    landingChecking: "Checking your session…",
    landingStart: "Start",

    // Login
    loginTitle: "Intent is a signal.",
    loginBody: "Ten tokens a day. One interest per person. They see a badge, never the number.",
    loginContinueWith: "Continue with {provider}",
    loginDisabled: "Sign-in is disabled.",
    // Email sign-in (demo Stage C3)
    loginEmail: "Email",
    loginPassword: "Password (8 or more characters)",
    loginName: "Your name",
    loginSignIn: "Sign in",
    loginCreate: "Create account",
    loginSwitchToCreate: "First time? Create an account",
    loginSwitchToSignIn: "Already set up? Sign in",
    loginFailed: "That email and password don’t match.",
    loginNotAllowed: "This preview is private.",
    // Email verification and password reset
    loginNotVerified: "Confirm your email first. We’ve sent you a new link.",
    loginCheckEmail: "Check your email for a link to confirm your address, then sign in.",
    loginForgot: "Forgot your password?",
    forgotTitle: "Reset your password",
    forgotBody: "Enter your email. If it can sign in here, we’ll send a reset link.",
    forgotSend: "Send reset link",
    forgotSent: "If that email can sign in here, a reset link is on its way.",
    resetTitle: "Choose a new password",
    resetNewPassword: "New password (8 or more characters)",
    resetSave: "Save password",
    resetDone: "Password changed. You can sign in now.",
    resetInvalid: "This link has expired or already been used. Ask for a new one.",
    backToSignIn: "Back to sign in",
    notAllowed: "This preview is private. Sign out to switch account.",
    devModeLabel: "DEV MODE",
    devModeBody: "Private test. Everyone here is a sample profile.",

    // App shell
    loadingAllowance: "Loading your allowance…",
    tokensToday: "{n} tokens today",
    ok: "Okay",

    // Onboarding
    onboardingTitle: "How interest works",
    onboardingBody:
      "You get 10 tokens each day. Choose how strongly you want to express interest. They only see a simple badge — never the number. No one is owed a reply.",
    onboardingError: "Add a name, a city, and an age of 18 or older.",
    fieldName: "Name",
    fieldAge: "Age",
    fieldCity: "City",
    fieldIntent: "Intent",
    onboardingSubmit: "Start browsing",

    // Profile card
    galleryInitialFallback: "I",
    heightCm: "{n} cm",
    smokingLine: "Smoking: {value}",
    drinkingLine: "Drinking: {value}",
    distanceKm: "{n} km",

    // Someone else's profile
    loadingProfile: "Loading profile…",
    profileUnavailable: "This profile is not available.",
    back: "Back",
    openChat: "Open chat",
    interestSent: "Interest sent",
    interestSentNote: "Interest sent.",
    tokensLeftToday: "{n} tokens left today.",
    notEnoughToday: "Not enough for today.",
    alreadySent: "You already sent interest. One signal until it expires.",
    didNotSend: "That didn’t send.",
    notForMe: "Not for me",

    // Interest levels (sender's choices) and costs
    levelStandard: "Interested",
    levelHigh: "Highly interested",
    levelStrong: "Strong interest",
    costStandard: "1 token",
    costHigh: "3 tokens",
    costStrong: "5 tokens",

    // You (own profile)
    youFallbackName: "You",
    previewNote: "This is what they see. Filters stay off this screen. Save on Edit first.",
    editTitle: "Edit your profile",
    editIntro: "{name}. Your filters stay private. Nothing here is locked behind tokens.",
    photosHint: "Photos. One is enough. Up to six.",
    addPhoto: "Add photo",
    photoTooLarge: "That photo is too large.",
    photoNotSaved: "That photo didn’t save.",
    photoSaved: "Photo saved.",
    removeLastPhoto: "Remove last",
    fieldBio: "Bio",
    fieldYourIntent: "Your intent. Others see this.",
    fieldHeight: "Height, cm. Optional.",
    fieldKids: "Kids",
    fieldSmoking: "Smoking",
    fieldDrinking: "Drinking",
    selectSkip: "Skip",
    fieldPrompt: "Prompt {n}",
    fieldAnswer: "Answer",
    whoYouSeeTitle: "Who you see",
    whoYouSeeBody: "Private. A deal-breaker hides people both ways. It does not change what you pay.",
    fieldAgeFrom: "Age from",
    fieldAgeTo: "Age to",
    fieldDistance: "Distance, km",
    fieldDealbreaker: "Intent deal-breaker",
    dealbreakerNone: "None",
    dealbreakerOnly: "{intent} only",
    save: "Save",
    saved: "Saved.",
    promptIncomplete: "Finish a prompt, or leave it blank.",
    checkPreferences: "Check the age range and distance.",

    // Gender, "Show me" and interests (demo Stage C1; labels owner-approved F-16)
    fieldGender: "Gender",
    genderMan: "Man",
    genderWoman: "Woman",
    genderNonBinary: "Non-binary",
    genderPreferNot: "Prefer not to say",
    fieldShowMe: "Show me",
    showMeEveryone: "Everyone",
    showMeMen: "Men",
    showMeWomen: "Women",
    showMeNonBinary: "Non-binary people",
    fieldInterests: "Interests. Up to 8, separated by commas.",
    interestsLine: "Interests: {list}",
    interestsInvalid: "Up to 8 interests, 30 characters each.",

    // Owner analytics (demo Stage D2)
    dashTitle: "Demo analytics",
    dashIntro: "Owner only. Counts come from the event log. Nothing here is shown to anyone else.",
    dashLoading: "Loading figures…",
    dashForbidden: "This page is for the demo owner only.",
    dashCsv: "Download events (CSV)",
    dashAccess: "Access",
    dashSignIns: "Sign-ins",
    dashSignInsFailed: "Failed sign-ins",
    dashSessions: "Sessions",
    dashAvgSession: "Average session, minutes",
    dashSyntheticLeftOut: "Test-data events left out",
    dashProfiles: "Profiles",
    dashTotalProfiles: "Profiles available",
    dashViews: "Profile views",
    dashUniqueViewed: "Profiles viewed",
    dashConversion: "Viewed, then sent interest",
    dashDiscovery: "Discovery",
    dashListsShown: "Discover lists shown",
    dashCriteriaChanges: "Search changes",
    dashFilteredTitle: "Hidden from Discover, by reason",
    dashReasonPhoto: "No photo",
    dashReasonAge: "Age",
    dashReasonDistance: "Distance",
    dashReasonIntent: "Intent",
    dashReasonGender: "Show me",
    dashReasonOther: "Already seen or hidden",
    dashAllocations: "Interest",
    dashAllocTotal: "Interests sent",
    dashSheetsOpened: "Choice opened",
    dashCancelled: "Opened, not sent",
    dashLevelsTitle: "Interest levels sent",
    dashAllowance: "Allowance",
    dashSpent: "Tokens spent",
    dashRefunded: "Tokens refunded",
    dashAvgPerDay: "Average spent per active day",
    dashCapHits: "Daily limit reached",
    dashExpired: "Expired",
    dashMatches: "Matches",
    dashMatchCreated: "Matches",
    dashReciprocated: "Expressed interest back",
    dashDismissed: "Not for me",
    dashUnmatched: "Unmatched",
    dashConversations: "Chats started",
    dashSafety: "Blocked or reported",
    dashPercent: "{n}%",
    dashBarTitle: "{label}: {n}",

    // Discover
    discoverNeedsPhoto: "Add a photo on You before you browse. One is enough.",
    discoverEmpty: "No one new right now.",
    discoverBrowse: "Browse profiles",
    discoverPrevious: "Previous",
    discoverNext: "Next",
    discoverPosition: "{n} of {total}",

    // Inbox
    inboxEmpty: "Your inbox is quiet.",
    openProfile: "Open profile",
    expressInterestBack: "Express interest back",
    block: "Block",
    report: "Report",

    // Report form
    reportDone: "Thanks. We’ll review this.",
    reportTitle: "Report {name}",
    reportPlaceholder: "What happened? (optional)",
    reportSubmit: "Submit report",

    // Chat
    chatEmpty: "A match opens chat. Either of you can write first.",
    matchTitle: "It’s a match",
    matchSub: "You both expressed interest.",
    youBadgeLine: "You · {badge}",
    unmatch: "Unmatch",
    chatRemoved: "Chat removed.",
    flagged: "Flagged",
    flag: "Flag",
    flaggedNote: "Flagged. They are not told.",
    messagePlaceholder: "Say something specific.",
    sayHello: "Say hello",
  },
} as const;

export type CopyKey = keyof typeof COPY.standard;

/** The wording for `key`, with `{name}`-style placeholders filled from `vars`. */
export function t(key: CopyKey, vars?: Record<string, string | number>): string {
  const text: string = COPY.standard[key];
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match));
}
