import { checkState } from "@/lib/playground/rules";
import { snapshot, usePlayground } from "@/lib/playground/store";

/**
 * UX AGENT owns this file and lib/playground/rules.ts. Starter: lists findings from
 * checkState. Policy (decided): warn only. Show locked-rule findings prominently, offer a
 * one-click fix per finding, let the user keep a finding (acknowledge), never block a change.
 */
export function UxPanel() {
  // Subscribe to everything the checks read, then run them on a fresh snapshot.
  usePlayground((s) => s.theme);
  usePlayground((s) => s.layout);
  usePlayground((s) => s.type);
  usePlayground((s) => s.icons);
  const acknowledged = usePlayground((s) => s.ux.acknowledged);
  const found = checkState(snapshot()).filter((item) => !acknowledged.includes(item.id));
  if (!found.length) return <p className="text-sm text-muted">No design warnings.</p>;
  return (
    <ul className="grid gap-2">
      {found.map((item) => (
        <li key={item.id} className="rounded-xl border border-line bg-surface p-3 text-sm">
          <p className="font-semibold">{item.rule}</p>
          <p className="text-muted">{item.message}</p>
        </li>
      ))}
    </ul>
  );
}
