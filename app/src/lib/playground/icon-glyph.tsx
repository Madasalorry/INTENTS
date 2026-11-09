import type { CSSProperties } from "react";
import type { LucideIcon } from "lucide-react";
import type { IconStyle } from "./icon-sets";

export type ChoiceDef = {
  id: string;
  label: string;
  lucide: LucideIcon;
  emoji: string;
  text: string;
};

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

/** One icon choice drawn in the given set. */
export function IconGlyph({
  def,
  setId,
  style,
}: {
  def: ChoiceDef;
  setId: string;
  style: IconStyle;
}) {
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
