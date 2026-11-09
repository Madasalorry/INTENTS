import { useState } from "react";
import avatars from "@/lib/demo-avatars.json";

type Avatar = (typeof avatars)[number];

const GENDER_LABEL: Record<string, string> = {
  man: "Man",
  woman: "Woman",
  non_binary: "Non-binary",
};
const FILTERS = [
  { id: "all", label: "All" },
  { id: "man", label: "Men" },
  { id: "woman", label: "Women" },
  { id: "non_binary", label: "Non-binary" },
];

/**
 * Preview of the demo profile pictures (docs/demo/AVATARS.md): one illustrated portrait per demo
 * profile, as the app shows it. Tap a picture for its details. The files are /uploads/demo-<n>.svg;
 * they are drawn by `npm run avatars:demo`, not photographs.
 */
export function PhotosPanel() {
  const [filter, setFilter] = useState("all");
  const [chosen, setChosen] = useState<Avatar | null>(null);
  const shown = avatars.filter((a) => filter === "all" || a.gender === filter);

  return (
    <div className="grid gap-3">
      <div role="group" aria-label="Show" className="flex flex-wrap gap-1.5">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
            className={`min-h-9 rounded-full border px-3 text-sm ${
              filter === item.id ? "border-accent bg-accent text-accent-ink" : "border-line bg-bg"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
      <ul className="grid grid-cols-3 gap-2">
        {shown.map((a) => (
          <li key={a.n}>
            <button
              type="button"
              onClick={() => setChosen(chosen?.n === a.n ? null : a)}
              aria-pressed={chosen?.n === a.n}
              aria-label={`${a.name}, ${a.age}. Show details`}
              className={`block w-full overflow-hidden rounded-lg border text-left ${
                chosen?.n === a.n ? "border-accent ring-2 ring-accent" : "border-line"
              }`}
            >
              <img
                src={a.file}
                alt={`Illustrated portrait of ${a.name}`}
                loading="lazy"
                width={120}
                height={150}
                className="aspect-[4/5] w-full object-cover"
              />
              <span className="block truncate px-1.5 py-1 text-xs">{a.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {chosen ? (
        <div
          className="grid grid-cols-[96px_1fr] gap-3 rounded-lg border border-line bg-bg p-3"
          aria-live="polite"
        >
          <img
            src={chosen.file}
            alt=""
            width={96}
            height={120}
            className="aspect-[4/5] w-24 rounded-md object-cover"
          />
          <dl className="grid content-start gap-0.5 text-xs">
            <dt className="sr-only">Name</dt>
            <dd className="text-sm font-semibold">
              {chosen.name}, {chosen.age}
            </dd>
            <dd>
              {GENDER_LABEL[chosen.gender] ?? chosen.gender} · demo-{chosen.n}
            </dd>
            <dd>Hair: {chosen.hair}</dd>
            <dd>Eyes: {chosen.eyes}</dd>
            <dd>Face: {chosen.face}</dd>
            {chosen.extras ? <dd>{chosen.extras}</dd> : null}
            <dd className="text-muted">{chosen.file}</dd>
          </dl>
        </div>
      ) : (
        <p className="text-xs text-muted">
          {avatars.length} demo profile pictures. Tap one for its details.
        </p>
      )}
    </div>
  );
}
