import type {
  ChatMatchView,
  ChatMessageView,
  InboxItemView,
  OnboardingForm,
  PublicProfileProps,
  YouPrefs,
  YouRest,
} from "@/components/screens";
import { refundNote } from "@/lib/intents-notices";

/** A soft gradient "photo" with a simple figure. Inline SVG, so nothing is fetched. */
function photo(hue: number, tilt = 0): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800" viewBox="0 0 600 800">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="hsl(${hue} 55% 72%)"/><stop offset="1" stop-color="hsl(${(hue + 40 + tilt) % 360} 50% 42%)"/>
</linearGradient></defs>
<rect width="600" height="800" fill="url(#g)"/>
<circle cx="300" cy="330" r="110" fill="hsl(${hue} 35% 88%)" opacity=".85"/>
<path d="M110 800c0-170 80-270 190-270s190 100 190 270z" fill="hsl(${hue} 35% 88%)" opacity=".85"/>
</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export type MockPerson = Omit<PublicProfileProps, "modules" | "badge"> & {
  id: string;
  badge: string;
};

export const MOCK_PEOPLE: MockPerson[] = [
  {
    id: "mock-1",
    name: "Maya",
    age: 31,
    city: "Hackney",
    line: "3 km",
    photos: [photo(14), photo(24, 20)],
    bio: "Pottery on Sundays, long walks on Saturdays. Looking for someone who answers questions with stories.",
    intent: "dating",
    heightCm: 168,
    kids: "not sure",
    smoking: "no",
    drinking: "sometimes",
    prompts: [
      { question: "A perfect weekend", answer: "Market, a long lunch, and a film neither of us picked." },
      { question: "Two truths and a lie", answer: "I’ve cycled to Paris. I hate olives. I can juggle." },
    ],
    interests: ["Pottery", "Cycling", "Film", "Cooking"],
    badge: "Interested",
  },
  {
    id: "mock-2",
    name: "Daniel",
    age: 34,
    city: "Islington",
    line: "5 km",
    photos: [photo(200), photo(215, 30)],
    bio: "Chef by trade, climber by weekend. Happy to cook if you bring the playlist.",
    intent: "relationship",
    heightCm: 182,
    kids: "wants kids",
    smoking: "no",
    drinking: "no",
    prompts: [{ question: "Best meal I ever had", answer: "A fish stew on a harbour wall in Lisbon." }],
    interests: ["Climbing", "Cooking", "Jazz"],
    badge: "Highly interested",
  },
  {
    id: "mock-3",
    name: "Priya",
    age: 29,
    city: "Camden",
    line: "4 km",
    photos: [photo(300)],
    bio: "Nurse, dog person, bad at small talk and good at long ones.",
    intent: "not_sure",
    heightCm: null,
    kids: "",
    smoking: "",
    drinking: "sometimes",
    prompts: [],
    interests: ["Dogs", "Hiking"],
    badge: "Strong interest",
  },
];

export const MOCK_INBOX: (InboxItemView & { person: MockPerson })[] = MOCK_PEOPLE.map((person) => ({
  interest_id: `int-${person.id}`,
  badge: person.badge,
  level: "standard" as const,
  sender: {
    profile_id: person.id,
    display_name: person.name,
    age: person.age ?? 30,
    city: person.city ?? "",
  },
  person,
}));

export const MOCK_MATCH: ChatMatchView = {
  id: "match-1",
  other_id: "mock-1",
  display_name: "Maya",
  my_tier: "medium",
};

export const MOCK_MESSAGES: ChatMessageView[] = [
  { id: "m1", sender_id: "mock-1", body: "Hi. Your pottery photo made me smile." },
  { id: "m2", sender_id: "me", body: "Thank you. It was my third attempt at a mug." },
  { id: "m3", sender_id: "mock-1", body: "Third attempt is when the handles start to behave." },
];

export const MOCK_ONBOARDING: OnboardingForm = {
  displayName: "Alex",
  age: 29,
  city: "London",
  intent: "dating",
  ageMin: 25,
  ageMax: 40,
  maxDistanceKm: 50,
  gender: "",
};

export const MOCK_YOU = {
  name: "Alex",
  age: 29 as number | null,
  city: "London",
  bio: "Runner, reader, terrible at karaoke and proud of it.",
  photos: [photo(150)],
  rest: {
    heightCm: 175,
    kids: "not sure",
    smoking: "no",
    drinking: "sometimes",
    prompts: [{ question: "Sunday plans", answer: "Coffee, a long run, then a book." }],
    gender: "",
    interests: ["Running", "Reading", "Coffee"],
  } satisfies YouRest,
  prefs: {
    ageMin: 25,
    ageMax: 40,
    maxDistanceKm: 50,
    intent: "dating",
    intentDealbreaker: "",
    showMe: "everyone",
  } satisfies YouPrefs,
  interestsText: "Running, Reading, Coffee",
};

export const MOCK_BALANCE = 7;
export const MOCK_NOTES = [{ id: "n1", text: refundNote("Sam", 3) }];

/** Sample tokens per day for the You graph preview (last 7 days, today last). */
export const MOCK_ALLOCATIONS = { tokens: [2, 5, 0, 7, 3, 6, 4], max: 10 };
