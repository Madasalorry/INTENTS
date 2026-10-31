import type { ModuleConfig } from "@/components/screens";

/**
 * CONTROLS AGENT owns this file. The Layout Agent renders <ModuleOptions config={…} /> inside
 * each module row (when the row is expanded). Show only the options that module supports:
 * look (intent, interestBadge, interests), placement (nameAge, location), align, spaceBefore
 * and scale (all). Write through usePlayground().updateModule(id, patch).
 */
export function ModuleOptions(_props: { config: ModuleConfig }) {
  return null;
}
