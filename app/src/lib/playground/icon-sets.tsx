import type { CSSProperties, ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleDot,
  CircleUser,
  Compass,
  CornerUpRight,
  Diamond,
  EyeOff,
  Flag,
  Globe,
  Hand,
  Hash,
  Heart,
  House,
  Inbox,
  Locate,
  Mail,
  MailOpen,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  MessageSquare,
  MessagesSquare,
  Minus,
  Navigation,
  Plus,
  Search,
  Send,
  Shield,
  Smile,
  Square,
  Tag,
  ThumbsUp,
  Undo2,
  User,
  UserRound,
  Dot,
  type LucideIcon,
} from "lucide-react";
import { ICON_SLOTS, type IconSlotId } from "@/components/screens";

export type IconSetId = "none" | "lucide" | "emoji" | "text";

/** One curated icon for one slot, drawn in whichever set is active. */
export type IconChoice = {
  id: string;
  label: string;
  /** Draws this choice in the given set (default: the active-set-independent Lucide drawing). */
  render: (setId?: string, style?: IconStyle) => ReactNode;
};

/** How big icons are (a multiple of the text) and how thick Lucide strokes are. */
export type IconStyle = { size: number; strokeWidth: number };
export const DEFAULT_ICON_STYLE: IconStyle = { size: 1, strokeWidth: 2 };

export type IconSet = {
  id: string;
  name: string;
  /** The icon for a slot (an override choice id wins over the set default), or null for none. */
  render: (slot: IconSlotId, iconId?: string, style?: IconStyle) => ReactNode;
};

/** Human labels for the slots, for the panel. */
export const SLOT_LABELS: Record<IconSlotId, string> = {
  "tab.discover": "Discover tab",
  "tab.inbox": "Inbox tab",
  "tab.chat": "Chat tab",
  "tab.you": "You tab",
  bullet: "Details bullet",
  location: "Location line",
  intent: "Intent badge (Looking for)",
  interest: "Interest badge",
  like: "Interest buttons",
  back: "Back",
  send: "Send",
  safety: "Safety actions",
};

/**
 * LOCKED RULE A6 (docs/15_NO_BID_DESIGN_RULES.md): badges are words, never medals. On the
 * "interest" and "intent" slots, and beside the level words ("like"), no icon may read as a
 * score: no stars, flames, crowns, trophies, medals, gauges, bars or meters, hearts used as a
 * score, and no gold, silver or bronze. Those slots offer calm neutral shapes only (dot,
 * circle, tag, compass). Ids listed here are filtered out of the choices even if added to the
 * tables below by mistake, and a stored override that is now forbidden falls back to the default.
 */
export const BADGE_FORBIDDEN_ICONS: string[] = [
  "star",
  "stars",
  "sparkle",
  "sparkles",
  "flame",
  "fire",
  "crown",
  "trophy",
  "medal",
  "award",
  "gem",
  "gauge",
  "meter",
  "bar-chart",
  "bars",
  "signal",
  "battery",
  "thermometer",
  "zap",
  "rocket",
  "heart",
  "gold",
  "silver",
  "bronze",
];

/** Slots the rule applies to. "like" may show one plain heart or thumb: it is the same on every level. */
function isAllowed(slot: IconSlotId, id: string): boolean {
  if (slot === "like") return id === "heart" || !BADGE_FORBIDDEN_ICONS.includes(id);
  if (slot === "interest" || slot === "intent") return !BADGE_FORBIDDEN_ICONS.includes(id);
  return true;
}

type ChoiceDef = { id: string; label: string; lucide: LucideIcon; emoji: string; text: string };

const c = (
  id: string,
  label: string,
  lucide: LucideIcon,
  emoji: string,
  text: string,
): ChoiceDef => ({
  id,
  label,
  lucide,
  emoji,
  text,
});

/** The first choice of each slot is the set default. */
const DEFS: Record<IconSlotId, ChoiceDef[]> = {
  "tab.discover": [
    c("home", "Home", House, "🏠", "⌂"),
    c("compass", "Compass", Compass, "🧭", "◎"),
    c("search", "Search", Search, "🔍", "⌕"),
    c("map", "Map", MapIcon, "🗺️", "▤"),
  ],
  "tab.inbox": [
    c("inbox", "Inbox tray", Inbox, "📥", "⊡"),
    c("mail", "Envelope", Mail, "✉️", "✉"),
    c("mail-open", "Open envelope", MailOpen, "📨", "◫"),
  ],
  "tab.chat": [
    c("message-circle", "Speech bubble", MessageCircle, "💬", "“"),
    c("message-square", "Square bubble", MessageSquare, "🗨️", "▣"),
    c("messages-square", "Two bubbles", MessagesSquare, "💭", "”"),
  ],
  "tab.you": [
    c("user", "Person", User, "👤", "☺"),
    c("user-round", "Round person", UserRound, "🙂", "☻"),
    c("circle-user", "Person in circle", CircleUser, "😊", "◉"),
  ],
  bullet: [
    c("dot", "Dot", Dot, "▪️", "•"),
    c("chevron", "Chevron", ChevronRight, "▶️", "›"),
    c("minus", "Dash", Minus, "➖", "–"),
    c("check", "Tick", Check, "✅", "✓"),
    c("circle", "Ring", Circle, "⚪", "◦"),
    c("square", "Square", Square, "◼️", "▪"),
    c("diamond", "Diamond", Diamond, "🔹", "◆"),
  ],
  location: [
    c("map-pin", "Map pin", MapPin, "📍", "⌖"),
    c("navigation", "Arrow", Navigation, "🧭", "➤"),
    c("globe", "Globe", Globe, "🌍", "◍"),
    c("locate", "Target", Locate, "📌", "⊕"),
  ],
  intent: [
    c("tag", "Tag", Tag, "🏷️", "#"),
    c("compass", "Compass", Compass, "🧭", "◇"),
    c("circle", "Circle", Circle, "⚪", "○"),
    c("dot", "Dot", Dot, "🔹", "•"),
    c("hash", "Hash", Hash, "#️⃣", "№"),
  ],
  interest: [
    c("dot", "Dot", Dot, "🔹", "•"),
    c("circle", "Circle", Circle, "⚪", "○"),
    c("circle-dot", "Ring with dot", CircleDot, "🔘", "◉"),
    c("tag", "Tag", Tag, "🏷️", "#"),
  ],
  like: [
    c("heart", "Heart", Heart, "🤍", "♡"),
    c("thumbs-up", "Thumb", ThumbsUp, "👍", "☝"),
    c("plus", "Plus", Plus, "➕", "+"),
    c("check", "Tick", Check, "✔️", "✓"),
    c("smile", "Smile", Smile, "🙂", "☺"),
  ],
  back: [
    c("arrow-left", "Arrow", ArrowLeft, "⬅️", "←"),
    c("chevron-left", "Chevron", ChevronLeft, "◀️", "‹"),
    c("undo", "Turn back", Undo2, "↩️", "↩"),
  ],
  send: [
    c("send", "Paper plane", Send, "✈️", "➤"),
    c("arrow-right", "Arrow", ArrowRight, "➡️", "→"),
    c("corner-up-right", "Bent arrow", CornerUpRight, "↗️", "↗"),
    c("chevron-right", "Chevron", ChevronRight, "▶️", "›"),
  ],
  safety: [
    c("shield", "Shield", Shield, "🛡️", "⛉"),
    c("flag", "Flag", Flag, "🏳️", "⚑"),
    c("ban", "No entry", Ban, "🚫", "⊘"),
    c("eye-off", "Hidden", EyeOff, "🙈", "◌"),
    c("hand", "Hand", Hand, "✋", "✋︎"),
  ],
};

function defsFor(slot: IconSlotId): ChoiceDef[] {
  return DEFS[slot].filter((def) => isAllowed(slot, def.id));
}

/**
 * Pulls the glyph down a little so it sits on the text line when the host is plain inline text
 * (tabs, send, safety), and adds a gap so it never touches the word. In centred flex rows the
 * negative bottom margin changes the centre by under 1 px.
 */
const BOX: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "1em",
  height: "1em",
  marginBottom: "-0.125em",
  marginInlineEnd: "0.4em",
  fontSize: "1em",
  lineHeight: 1,
};

function glyph(def: ChoiceDef, setId: string, style: IconStyle = DEFAULT_ICON_STYLE): ReactNode {
  const { size, strokeWidth } = style;
  if (setId === "lucide") {
    const Icon = def.lucide;
    return (
      <span style={{ ...BOX, fontSize: `${size}em` }}>
        <Icon
          size="1em"
          strokeWidth={strokeWidth}
          absoluteStrokeWidth={false}
          aria-hidden="true"
          style={{ display: "block" }}
        />
      </span>
    );
  }
  const char = setId === "emoji" ? def.emoji : def.text;
  const font: CSSProperties =
    setId === "text"
      ? {
          fontFamily: "system-ui, 'Segoe UI Symbol', 'Noto Sans Symbols 2', sans-serif",
          fontVariantEmoji: "text",
        }
      : { fontFamily: "'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif" };
  return <span style={{ ...BOX, ...font, fontSize: `${0.95 * size}em` }}>{char}</span>;
}

/** Curated alternatives for one slot (the first is the default). Interest, intent and like follow rule A6. */
export function iconChoicesFor(slot: IconSlotId): IconChoice[] {
  return defsFor(slot).map((def) => ({
    id: def.id,
    label: def.label,
    render: (setId = "lucide", style) => glyph(def, setId, style),
  }));
}

function makeSet(id: IconSetId, name: string): IconSet {
  return {
    id,
    name,
    render: (slot, iconId, style) => {
      const defs = defsFor(slot);
      const def = defs.find((d) => d.id === iconId) ?? defs[0];
      return glyph(def, id, style);
    },
  };
}

/** "none" is the live app and stays first. Every set maps every slot in ICON_SLOTS. */
export const ICON_SETS: IconSet[] = [
  { id: "none", name: "None (live)", render: () => null },
  makeSet("lucide", "Lucide"),
  makeSet("emoji", "Emoji"),
  makeSet("text", "Text"),
];

export function getIconSet(id: string): IconSet {
  return ICON_SETS.find((set) => set.id === id) ?? ICON_SETS[0];
}

export { ICON_SLOTS };
