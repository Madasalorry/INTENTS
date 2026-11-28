import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { PhotoViewer, Sheet, SheetClose, useReducedMotion } from "@/components/ui";
import { intentLabel } from "@/lib/intents-profile";
import { isAiPhoto } from "@/lib/intents-photos";
import { decidePage, lockAxis, rubberBand } from "@/lib/photo-swipe";
import { S, lookClass } from "./style";
import { T } from "./copy-context";
import { useT } from "./copy-hooks";
import { IconSlot } from "./icon-slot";
import { useDesignModules } from "./design-context";
import { type ModuleConfig } from "./modules";

export function Gallery({
  photos,
  name,
  onPhotoTap,
}: {
  photos: string[];
  name: string;
  /** Opens the full-screen viewer at this photo. Omit to keep the gallery non-interactive
   * (the You screen's Edit tab, where tapping a photo must not do this). */
  onPhotoTap?: (index: number) => void;
}) {
  const t = useT();
  if (!photos.length) {
    return (
      <div className="flex h-[calc(var(--photo-height,18rem)*0.78)] items-end bg-ink p-6 text-bg">
        <p className="font-display type-5xl">{name.slice(0, 1) || t("galleryInitialFallback")}</p>
      </div>
    );
  }
  return (
    <>
      <div
        data-swipe-scroll
        className="flex h-[var(--photo-height,18rem)] snap-x snap-mandatory overflow-x-auto bg-ink"
      >
        {photos.map((src, index) =>
          onPhotoTap ? (
            <button
              key={index}
              type="button"
              onClick={() => onPhotoTap(index)}
              aria-label={t("photoViewerOpen", { name, n: index + 1, total: photos.length })}
              className="h-[var(--photo-height,18rem)] w-full shrink-0 snap-center"
            >
              <img src={src} alt="" className="size-full object-cover" />
            </button>
          ) : (
            <img
              key={index}
              src={src}
              alt=""
              className="h-[var(--photo-height,18rem)] w-full shrink-0 snap-center object-cover"
            />
          ),
        )}
      </div>
      {photos.some(isAiPhoto) && (
        <p className="px-4 pt-1 text-xs text-muted">{t("aiPhotoLabel")}</p>
      )}
    </>
  );
}

export type PublicProfileProps = {
  name: string;
  age?: number;
  city?: string;
  photos: string[];
  bio: string;
  intent: string;
  heightCm: number | null;
  kids: string;
  smoking: string;
  drinking: string;
  prompts: { question: string; answer: string }[];
  interests?: string[];
  line?: string;
  /** Module order and visibility. Omit for the live layout. */
  modules?: ModuleConfig[];
  /** The interest level word (Interested, ...). Shown only by the interestBadge module. */
  badge?: string;
  /** Opens the full-screen photo viewer at this index. Omit to keep photos non-interactive. */
  onPhotoTap?: (index: number) => void;
};

function moduleStyle(config: ModuleConfig): CSSProperties | undefined {
  const style: CSSProperties = {};
  if (config.spaceBefore != null) style.marginTop = `${config.spaceBefore}rem`;
  if (config.scale != null && config.scale !== 1) {
    // Plain text scales through the inherited font size; type-* classes read --m-scale.
    style.fontSize = `${config.scale}em`;
    (style as Record<string, string | number>)["--m-scale"] = config.scale;
  }
  if (config.align) {
    // A column that aligns its children, so lines that are flex rows or shrink-wrapped pills move
    // too (text-align alone leaves those on the left).
    style.display = "flex";
    style.flexDirection = "column";
    style.alignItems =
      config.align === "start" ? "flex-start" : config.align === "end" ? "flex-end" : "center";
    style.textAlign = config.align;
  }
  return Object.keys(style).length ? style : undefined;
}

/** A person's card. Each part is a module that can be reordered or hidden. */
export function PublicProfile(props: PublicProfileProps) {
  const {
    name,
    age,
    city,
    photos,
    bio,
    intent,
    heightCm,
    kids,
    smoking,
    drinking,
    prompts,
    interests = [],
    line,
    onPhotoTap,
  } = props;
  const designModules = useDesignModules();
  const modules = props.modules ?? designModules;
  const visible = modules.filter((config) => config.visible);
  const photoOn = visible.some((config) => config.id === "photo");
  const isOverlay = (config: ModuleConfig) =>
    photoOn &&
    (config.id === "nameAge" || config.id === "location") &&
    (config.placement ?? "overlay") === "overlay";

  function renderModule(config: ModuleConfig, overlay: boolean): ReactNode {
    switch (config.id) {
      case "nameAge":
        return (
          <h2 className={`font-display type-3xl ${overlay ? "" : "text-ink"}`}>
            {name}
            {age ? `, ${age}` : ""}
          </h2>
        );
      case "location": {
        const text = [city, line].filter(Boolean).join(" · ");
        if (!text) return null;
        return (
          <p className={`flex items-center gap-1 ${overlay ? "text-bg/80" : "text-muted"}`}>
            <IconSlot slot="location" />
            {text}
          </p>
        );
      }
      case "intent":
        if (!intent) return null;
        return (
          <p className={`${lookClass(config.look, "text")} w-fit`}>
            <IconSlot slot="intent" />
            {intentLabel(intent)}
          </p>
        );
      case "bio":
        return bio ? <p>{bio}</p> : null;
      case "interestBadge":
        if (!props.badge) return null;
        return (
          <p className={`${lookClass(config.look, "pill")} w-fit`}>
            <IconSlot slot="interest" />
            {props.badge}
          </p>
        );
      case "interests":
        if (!interests.length) return null;
        return (
          <p className={`${lookClass(config.look, "text")} w-fit`}>
            <T k="interestsLine" vars={{ list: interests.join(" · ") }} />
          </p>
        );
      case "details": {
        const rows: ReactNode[] = [];
        if (heightCm != null) rows.push(<T key="h" k="heightCm" vars={{ n: heightCm }} />);
        if (kids) rows.push(kids);
        if (smoking) rows.push(<T key="s" k="smokingLine" vars={{ value: smoking }} />);
        if (drinking) rows.push(<T key="d" k="drinkingLine" vars={{ value: drinking }} />);
        if (!rows.length) return null;
        return (
          <ul className="type-sm text-muted">
            {rows.map((row, index) => (
              <li key={index} className="flex items-center gap-1">
                <IconSlot slot="bullet" />
                {row}
              </li>
            ))}
          </ul>
        );
      }
      case "prompts": {
        const shown = prompts.filter((prompt) => prompt.question && prompt.answer);
        if (!shown.length) return null;
        return (
          <div className="flex flex-col gap-[var(--module-gap,0.75rem)]">
            {shown.map((prompt) => (
              <p key={prompt.question}>
                <span className="block type-sm text-muted">{prompt.question}</span>
                {prompt.answer}
              </p>
            ))}
          </div>
        );
      }
      default:
        return null;
    }
  }

  // Walk the visible modules in order: the photo is full width, runs of other modules are padded.
  const blocks: ReactNode[] = [];
  let run: ReactNode[] = [];
  const flush = () => {
    if (run.length)
      blocks.push(
        <div key={`run-${blocks.length}`} className={S.body}>
          {run}
        </div>,
      );
    run = [];
  };
  for (const config of visible) {
    if (config.id === "photo") {
      flush();
      if (!photos.length) continue;
      const overlays = visible.filter(isOverlay);
      blocks.push(
        <div
          key="photo"
          data-module="photo"
          className="relative bg-ink text-bg"
          style={moduleStyle(config)}
        >
          <Gallery photos={photos} name={name} onPhotoTap={onPhotoTap} />
          {overlays.length > 0 && (
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/80 p-[var(--space-lg,1.5rem)]">
              {overlays.map((overlay) => (
                <div key={overlay.id} data-module={overlay.id} style={moduleStyle(overlay)}>
                  {renderModule(overlay, true)}
                </div>
              ))}
            </div>
          )}
        </div>,
      );
      continue;
    }
    if (isOverlay(config)) continue;
    const content = renderModule(config, false);
    if (!content) continue;
    run.push(
      <div key={config.id} data-module={config.id} style={moduleStyle(config)}>
        {content}
      </div>,
    );
  }
  flush();

  return <article className={S.card}>{blocks}</article>;
}

export type Level = "standard" | "high" | "strong";
export type LevelChoose = (level: Level) => void;

/**
 * The sender's way to express interest (docs/12 "Express interest sheet"): a button that opens a
 * sheet with what's left today, the three levels and their costs. Pick one, then Send interest;
 * Not now closes without sending. `onChoose` runs once, with the picked level, as before.
 * Costs are shown here only: this is the sender's own view (docs/15 A10).
 */
export function ExpressInterest({
  title,
  balance,
  onChoose,
}: {
  /** `t("expressInterest")` on a profile, `t("expressInterestBack")` in the inbox. */
  title: string;
  balance: number;
  onChoose: LevelChoose;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState<Level | null>(null);
  const levels: { id: Level; label: string; cost: string }[] = [
    { id: "standard", label: t("levelStandard"), cost: t("costStandard") },
    { id: "high", label: t("levelHigh"), cost: t("costHigh") },
    { id: "strong", label: t("levelStrong"), cost: t("costStrong") },
  ];
  return (
    <>
      <button
        type="button"
        className={S.primary}
        onClick={() => {
          setLevel(null);
          setOpen(true);
        }}
      >
        {title}
      </button>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title={title}
        description={t("tokensLeftToday", { n: balance })}
      >
        <div className="grid gap-[var(--space-sm,0.5rem)]">
          {levels.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={level === item.id}
              onClick={() => setLevel(item.id)}
              className={`${S.choice} w-full text-left aria-pressed:border-accent aria-pressed:bg-bg`}
            >
              <span className="inline-flex items-center gap-2">
                <IconSlot slot="like" />
                {item.label}
              </span>
              <span className="text-muted">{item.cost}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={!level}
          className={`${S.primary} disabled:opacity-50`}
          onClick={() => {
            if (!level) return;
            setOpen(false);
            onChoose(level);
          }}
        >
          {t("sendInterest")}
        </button>
        <SheetClose>
          <button type="button" className={S.secondary}>
            {t("notNow")}
          </button>
        </SheetClose>
      </Sheet>
    </>
  );
}

/** Someone else's profile with the interest actions below it. */
export function ProfileCardView({
  card,
  badge,
  matchId,
  interestSent,
  balance,
  note,
  onBack,
  onChoose,
  onAccept,
  onOpenChat,
  onPass,
}: {
  card: Omit<PublicProfileProps, "badge">;
  badge?: string;
  matchId?: string | null;
  interestSent?: boolean;
  balance: number;
  note?: string;
  onBack?: () => void;
  onChoose: LevelChoose;
  /** FREE_RSVP: set for an incoming interest; shows a free Accept instead of the paid picker. */
  onAccept?: () => void;
  onOpenChat: () => void;
  onPass: () => void;
}) {
  const t = useT();
  const designModules = useDesignModules();
  const modules = card.modules ?? designModules;
  const hasBadgeModule = modules.some((config) => config.id === "interestBadge");
  // The full-screen photo viewer (components/ui/photo-viewer.tsx). `null` is closed.
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  // Edge-swipe back, when this profile was opened from somewhere with a Back (Inbox), e.g. the
  // Inbox avatar. Same plain-Pointer-Events approach as PhotoViewer (docs/16 confines `motion` to
  // the Discover ring): a thin strip at the left edge, axis-locked, rubber-banded the other way,
  // committing to onBack on a far-enough drag or a quick flick (lib/photo-swipe.ts, reused with
  // "previous" standing for "back"). A ref moves the card every frame; no React state mid-drag.
  const reduce = useReducedMotion();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const edgeGesture = useRef<{
    id: number;
    x: number;
    y: number;
    axis: "x" | "y" | undefined;
    last: [number, number][];
  } | null>(null);
  const [edgeDragging, setEdgeDragging] = useState(false);
  const setCardDx = (px: number) => cardRef.current?.style.setProperty("--card-dx", `${px}px`);

  useEffect(() => {
    if (!onBack) return;
    const reset = () => {
      edgeGesture.current = null;
      setEdgeDragging(false);
      setCardDx(0);
    };
    window.addEventListener("pagehide", reset);
    return () => window.removeEventListener("pagehide", reset);
  }, [onBack]);

  function onEdgePointerDown(event: React.PointerEvent) {
    if (!onBack || (event.pointerType === "mouse" && event.button !== 0)) return;
    edgeGesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY, axis: undefined, last: [] };
  }
  function onEdgePointerMove(event: React.PointerEvent) {
    const g = edgeGesture.current;
    if (!g || event.pointerId !== g.id) return;
    const dx = event.clientX - g.x;
    const dy = event.clientY - g.y;
    if (!g.axis) {
      const axis = lockAxis(dx, dy);
      if (!axis) return;
      g.axis = axis;
      if (axis === "x") {
        setEdgeDragging(true);
        try {
          (event.target as Element).setPointerCapture(event.pointerId);
        } catch {
          // Pointer capture can fail (e.g. already released); the gesture still works without it.
        }
      }
    }
    if (g.axis !== "x") return;
    const now = performance.now();
    g.last.push([now, event.clientX]);
    while (g.last.length > 1 && now - g.last[0][0] > 100) g.last.shift();
    setCardDx(reduce ? 0 : rubberBand(dx, dx > 0));
  }
  function onEdgePointerFinish(event: React.PointerEvent) {
    const g = edgeGesture.current;
    if (!g || event.pointerId !== g.id) return;
    edgeGesture.current = null;
    setEdgeDragging(false);
    if (g.axis !== "x") return;
    const dx = event.clientX - g.x;
    const width = cardRef.current?.clientWidth || 1;
    const first = g.last[0];
    const lastPoint = g.last[g.last.length - 1];
    const velocity =
      first && lastPoint && lastPoint[0] > first[0] ? (lastPoint[1] - first[1]) / (lastPoint[0] - first[0]) : 0;
    const decision = decidePage({ dx, velocityPxPerMs: velocity, width, canPrevious: true, canNext: false });
    setCardDx(0);
    if (decision === "previous") onBack?.();
  }
  // The same three pieces as the live render below (in the same order: action, note, pass), so
  // the viewer's buttons do exactly what the card's do — just closing the viewer first too.
  const closeThen = (fn: () => void) => () => {
    setViewerIndex(null);
    fn();
  };
  const actionArea = (
    <>
      {matchId ? (
        <button type="button" className={S.primary} onClick={closeThen(onOpenChat)}>
          <T k="openChat" />
        </button>
      ) : interestSent ? (
        <p className="type-sm text-muted">
          <T k="interestSent" />
        </p>
      ) : onAccept ? (
        <button
          type="button"
          className={S.primary}
          onClick={() => {
            setViewerIndex(null);
            onAccept();
          }}
        >
          <T k="acceptFree" />
        </button>
      ) : (
        <ExpressInterest
          title={t("expressInterest")}
          balance={balance}
          onChoose={(level) => {
            setViewerIndex(null);
            onChoose(level);
          }}
        />
      )}
      {note && <p className="type-sm text-muted">{note}</p>}
      {!matchId && (
        <button
          type="button"
          className="min-h-11 w-full type-sm text-muted"
          onClick={closeThen(onPass)}
        >
          <T k="notForMe" />
        </button>
      )}
    </>
  );
  return (
    <article className={`${S.card} relative`}>
      {onBack && (
        <div
          aria-hidden
          onPointerDown={onEdgePointerDown}
          onPointerMove={onEdgePointerMove}
          onPointerUp={onEdgePointerFinish}
          onPointerCancel={() => {
            edgeGesture.current = null;
            setEdgeDragging(false);
            setCardDx(0);
          }}
          className="absolute bottom-0 left-0 top-14 z-10 w-6 touch-none"
        />
      )}
      <div
        ref={cardRef}
        className={edgeDragging || reduce ? "" : "transition-transform"}
        style={{ transform: "translateX(var(--card-dx, 0px))" }}
      >
        {onBack && (
          <button type="button" className="px-5 pt-4 type-sm text-muted" onClick={onBack}>
            <IconSlot slot="back" />
            <T k="back" />
          </button>
        )}
        <PublicProfile
          {...card}
          modules={modules}
          badge={hasBadgeModule ? badge : undefined}
          onPhotoTap={setViewerIndex}
        />
        <div className="space-y-3 p-[var(--module-padding,1.25rem)] pt-0">
          {badge && !hasBadgeModule && <p className={`${lookClass("pill", "pill")}`}>{badge}</p>}
          {actionArea}
        </div>
      </div>
      <PhotoViewer
        open={viewerIndex != null}
        onOpenChange={(open) => {
          if (!open) setViewerIndex(null);
        }}
        photos={card.photos}
        index={viewerIndex ?? 0}
        onIndexChange={setViewerIndex}
        name={card.name}
        closeLabel={t("photoViewerClose")}
        positionLabel={t("photoViewerPosition", {
          n: (viewerIndex ?? 0) + 1,
          total: card.photos.length,
        })}
        previousLabel={t("photoViewerPrevious")}
        nextLabel={t("photoViewerNext")}
        actions={actionArea}
      />
    </article>
  );
}
