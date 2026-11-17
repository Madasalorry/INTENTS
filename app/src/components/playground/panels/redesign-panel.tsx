/**
 * Design Playground only — sidebar controls for the redesign screens.
 *
 * Shows profile inputs, ring sliders and section visibility toggles for the
 * Discovery and You (redesign) screens. Displays a note for all other redesign screens.
 */
import { Slider, Switch } from "radix-ui";
import { X } from "lucide-react";
import { useId, useState } from "react";
import { usePlayground } from "@/lib/playground/store";
import { SEGMENTS } from "../DiscoveryPlayground";
import { sectionKey } from "@/lib/playground/section-order";
import type { RedesignProfile } from "@/lib/playground/types";

const FIELD =
  "min-h-11 w-full rounded-xl border border-line bg-bg px-3 text-ink placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent text-sm";
const LABEL = "grid gap-1 text-sm text-muted";

const DISCOVER_SECTIONS = [
  { id: "ring", label: "Photo ring" },
  { id: "card", label: "Profile card" },
  { id: "actions", label: "Action buttons" },
  { id: "level", label: "Intent level" },
  { id: "chart", label: "Intent allocation chart" },
];

const YOU_SECTIONS = [
  { id: "header", label: "Photo and name" },
  { id: "mode", label: "Edit / preview toggle" },
  { id: "form", label: "Profile form / preview" },
  { id: "level", label: "Intent strength" },
  { id: "allocations", label: "Recent allocations" },
  { id: "save", label: "Save button" },
];

function SectionToggleRow({
  id,
  label,
  screenKey,
}: {
  id: string;
  label: string;
  screenKey: string;
}) {
  const switchId = useId();
  const rawHidden = usePlayground((s) => s.redesign.hiddenSections[screenKey]);
  const toggle = usePlayground((s) => s.toggleRedesignSection);
  const visible = rawHidden === undefined ? true : !rawHidden.includes(id);
  return (
    <div className="flex items-center justify-between gap-3">
      <label htmlFor={switchId} className="text-sm">
        {label}
      </label>
      <Switch.Root
        id={switchId}
        checked={visible}
        onCheckedChange={(on) => toggle(screenKey, id, on)}
        className="relative h-8 w-[3.25rem] shrink-0 rounded-full border border-line bg-bg data-[state=checked]:border-accent data-[state=checked]:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Switch.Thumb className="block size-6 translate-x-[3px] rounded-full bg-muted transition-transform data-[state=checked]:translate-x-[23px] data-[state=checked]:bg-accent-ink motion-reduce:transition-none" />
      </Switch.Root>
    </div>
  );
}

function SectionToggles({
  screenKey,
  sections,
  label,
}: {
  screenKey: string;
  sections: { id: string; label: string }[];
  label: string;
}) {
  return (
    <div className="grid gap-2">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted">{label}</p>
      {sections.map((s) => (
        <SectionToggleRow key={s.id} id={s.id} label={s.label} screenKey={screenKey} />
      ))}
    </div>
  );
}

function ProfileInputs({
  profile,
  onChange,
}: {
  profile: RedesignProfile;
  onChange: (patch: Partial<RedesignProfile>) => void;
}) {
  const [newInterest, setNewInterest] = useState("");
  const addInterest = () => {
    const label = newInterest.trim().slice(0, 30);
    if (label && !profile.interests.includes(label) && profile.interests.length < 8) {
      onChange({ interests: [...profile.interests, label] });
    }
    setNewInterest("");
  };
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-[1fr_5.5rem] gap-2">
        <label className={LABEL}>
          Name
          <input
            className={FIELD}
            value={profile.name}
            onChange={(e) => onChange({ name: e.target.value })}
          />
        </label>
        <label className={LABEL}>
          Age
          <input
            className={FIELD}
            value={profile.age}
            onChange={(e) => onChange({ age: e.target.value.replace(/\D/g, "").slice(0, 2) })}
          />
        </label>
      </div>
      <label className={LABEL}>
        City
        <input
          className={FIELD}
          value={profile.city}
          onChange={(e) => onChange({ city: e.target.value })}
        />
      </label>
      <label className={LABEL}>
        Bio
        <textarea
          className={`${FIELD} py-2`}
          rows={3}
          value={profile.bio}
          onChange={(e) => onChange({ bio: e.target.value })}
        />
      </label>
      <label className={LABEL}>
        Looking for
        <input
          className={FIELD}
          value={profile.lookingFor}
          onChange={(e) => onChange({ lookingFor: e.target.value })}
        />
      </label>
      <div className="grid gap-1.5">
        <p className="text-sm text-muted">
          Interests{" "}
          <span className="text-xs">({profile.interests.length}/8)</span>
        </p>
        {profile.interests.length > 0 && (
          <ul className="flex flex-wrap gap-1.5">
            {profile.interests.map((label) => (
              <li
                key={label}
                className="flex items-center gap-1 rounded-full border border-line/60 py-1 pl-3 pr-1.5 text-sm"
              >
                {label}
                <button
                  type="button"
                  aria-label={`Remove ${label}`}
                  onClick={() =>
                    onChange({ interests: profile.interests.filter((i) => i !== label) })
                  }
                  className="grid size-5 place-items-center rounded-full text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <X aria-hidden className="size-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {profile.interests.length < 8 && (
          <div className="flex gap-2">
            <input
              aria-label="Add an interest"
              className={FIELD}
              value={newInterest}
              maxLength={30}
              placeholder="Add an interest"
              onChange={(e) => setNewInterest(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addInterest()}
            />
            <button
              type="button"
              onClick={addInterest}
              className="min-h-11 shrink-0 rounded-full border border-line px-4 text-sm text-ink"
            >
              Add
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function RingSliders() {
  const ring = usePlayground((s) => s.redesign.ring);
  const setRing = usePlayground((s) => s.setRedesignRing);
  return (
    <div className="grid gap-2">
      <p className="text-xs font-semibold uppercase tracking-widest text-muted">Ring segments</p>
      {SEGMENTS.map((s) => (
        <label key={s.id} className="grid gap-1 text-sm">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2 rounded-full" style={{ background: s.colour }} />
            {s.label}
          </span>
          <Slider.Root
            min={5}
            max={100}
            step={1}
            value={[ring[s.id as keyof typeof ring]]}
            onValueChange={([v]) => setRing({ [s.id]: v })}
            aria-label={`${s.label} segment length`}
            className="relative flex h-11 touch-none items-center"
          >
            <Slider.Track className="relative h-1.5 grow rounded-full bg-line">
              <Slider.Range className="absolute h-full rounded-full bg-accent" />
            </Slider.Track>
            <Slider.Thumb
              aria-label={`${s.label} length`}
              className="block size-5 rounded-full bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            />
          </Slider.Root>
        </label>
      ))}
    </div>
  );
}

function DiscoveryControls() {
  const profile = usePlayground((s) => s.redesign.discoverProfile);
  const setProfile = usePlayground((s) => s.setRedesignDiscoverProfile);
  return (
    <div className="grid gap-5">
      <div className="grid gap-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted">
          Person shown
        </p>
        <ProfileInputs profile={profile} onChange={setProfile} />
      </div>
      <RingSliders />
      <SectionToggles
        screenKey={sectionKey("discovery", "A")}
        sections={DISCOVER_SECTIONS}
        label="Sections — Variation A"
      />
      <SectionToggles
        screenKey={sectionKey("discovery", "B")}
        sections={DISCOVER_SECTIONS}
        label="Sections — Variation B"
      />
    </div>
  );
}

function YouControls() {
  const profile = usePlayground((s) => s.redesign.youProfile);
  const setProfile = usePlayground((s) => s.setRedesignYouProfile);
  return (
    <div className="grid gap-5">
      <div className="grid gap-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted">
          Your profile
        </p>
        <ProfileInputs profile={profile} onChange={setProfile} />
      </div>
      <SectionToggles
        screenKey={sectionKey("you", "A")}
        sections={YOU_SECTIONS}
        label="Sections — Variation A"
      />
      <SectionToggles
        screenKey={sectionKey("you", "B")}
        sections={YOU_SECTIONS}
        label="Sections — Variation B"
      />
    </div>
  );
}

export function RedesignPanel() {
  const screen = usePlayground((s) => s.view.screen);
  if (screen === "discovery") return <DiscoveryControls />;
  if (screen === "you-redesign") return <YouControls />;
  return (
    <p className="text-sm text-muted">
      Switch to <strong>Discover (redesign)</strong> or <strong>You (redesign)</strong> to edit
      mock data and section visibility.
    </p>
  );
}
