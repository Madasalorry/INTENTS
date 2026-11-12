import { createContext, useContext } from "react";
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
