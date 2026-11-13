import { createContext, useContext } from "react";
import { liveOrder, type LiveSection } from "@/lib/live-section-order";
import { DEFAULT_MODULES, type ModuleConfig } from "./modules";

/**
 * The profile card module order for the whole live app. It is the built-in order unless the owner
 * has published a design (Design Playground only), so every screen that shows a card, now or later,
 * follows it without per-screen code. A card given its own `modules` (the playground) ignores it.
 */
export const DesignContext = createContext<ModuleConfig[]>(DEFAULT_MODULES);

export function useDesignModules(): ModuleConfig[] {
  return useContext(DesignContext);
}

/**
 * The section orders the owner saved in the playground, per screen and variation (Design Playground
 * only). Empty unless a design is published, so every live screen keeps its built-in order.
 */
export const SectionOrderContext = createContext<Record<string, string[]>>({});

/** The ids of a live screen's parts in the published order (the built-in order when none). */
export function useLiveSectionOrder(key: string, sections: readonly LiveSection[]): string[] {
  const saved = useContext(SectionOrderContext)[key];
  return liveOrder(sections, saved);
}
