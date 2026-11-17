import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CopyKey } from "@/lib/copy";
import type { IconSlotId, ModuleConfig, ModuleId } from "@/components/screens";
import { DEFAULT_MODULES } from "@/components/screens";
import { LIVE_PALETTE_ID } from "../live-design";
import { DEFAULT_TOKENS } from "./tokens";
import {
  DEFAULT_TIER_COLORS,
  defaultState,
  hexColorSchema,
  playgroundSchema,
  type BackgroundState,
  type DeviceId,
  type PlaygroundState,
  type PresetId,
  type RedesignProfile,
  type RedesignRing,
  type ScreenId,
} from "./types";

export const STORAGE_KEY = "intents.playground.v1";

/**
 * The playground's whole state in one store, saved to localStorage on every change.
 * Each agent writes through its own group of actions and reads any slice.
 */
export type PlaygroundActions = {
  // View (Preview Agent)
  setScreen: (screen: ScreenId) => void;
  setDevice: (device: DeviceId) => void;
  // Theme (Theme Agent)
  setToken: (name: string, value: string) => void;
  setTokens: (tokens: Record<string, string>, paletteId?: string | null) => void;
  resetTokens: () => void;
  setBackground: (patch: Partial<BackgroundState>) => void;
  setPaletteId: (id: string | null) => void;
  // Layout and per-module settings (Layout Agent, Controls Agent)
  setModules: (modules: ModuleConfig[]) => void;
  moveModule: (id: ModuleId, toIndex: number) => void;
  updateModule: (id: ModuleId, patch: Partial<ModuleConfig>) => void;
  resetModules: () => void;
  /** The order of the draggable sections on a redesign screen (key from section-order.ts). */
  setSectionOrder: (key: string, ids: string[]) => void;
  /** Back to the default order for one screen and variation, or for all of them. */
  resetSectionOrder: (key?: string) => void;
  // Copy (Typography Agent)
  setCopy: (key: CopyKey, text: string | null) => void;
  resetCopy: () => void;
  setCopyEditing: (editing: boolean) => void;
  // Icons (Icon Agent)
  setIconSet: (setId: string) => void;
  setIconOverride: (slot: IconSlotId, iconId: string | null) => void;
  setIconStyle: (patch: Partial<Pick<PlaygroundState["icons"], "size" | "strokeWidth">>) => void;
  // UX (UX Agent)
  acknowledge: (id: string) => void;
  unacknowledge: (id: string) => void;
  // Design Playground only: intent-level colours and layout preset
  setTierColor: (tier: keyof PlaygroundState["tierColors"], hex: string) => void;
  resetTierColors: () => void;
  setPreset: (id: PresetId) => void;
  // Design Playground only: redesign screen mock data
  setRedesignDiscoverProfile: (patch: Partial<RedesignProfile>) => void;
  setRedesignYouProfile: (patch: Partial<RedesignProfile>) => void;
  setRedesignRing: (patch: Partial<RedesignRing>) => void;
  toggleRedesignSection: (key: string, sectionId: string, visible: boolean) => void;
  // Whole state
  resetAll: () => void;
  importState: (value: unknown) => boolean;
};

export type PlaygroundStore = PlaygroundState & PlaygroundActions;

function dataOf(store: PlaygroundStore): PlaygroundState {
  const { version, view, theme, layout, type, icons, ux, tierColors, preset, redesign } = store;
  // Design Playground only: tierColors, preset and redesign are saved, exported and reset with the rest.
  return { version, view, theme, layout, type, icons, ux, tierColors, preset, redesign };
}

export const usePlayground = create<PlaygroundStore>()(
  persist(
    (set) => ({
      ...defaultState(),

      setScreen: (screen) => set((s) => ({ view: { ...s.view, screen } })),
      setDevice: (device) => set((s) => ({ view: { ...s.view, device } })),

      setToken: (name, value) =>
        set((s) => ({ theme: { ...s.theme, tokens: { ...s.theme.tokens, [name]: value } } })),
      setTokens: (tokens, paletteId) =>
        set((s) => ({
          theme: {
            ...s.theme,
            tokens: { ...s.theme.tokens, ...tokens },
            paletteId: paletteId === undefined ? s.theme.paletteId : paletteId,
            basePaletteId: paletteId ? paletteId : s.theme.basePaletteId,
          },
        })),
      resetTokens: () =>
        set((s) => ({
          theme: {
            ...s.theme,
            tokens: { ...DEFAULT_TOKENS },
            paletteId: LIVE_PALETTE_ID,
            basePaletteId: LIVE_PALETTE_ID,
          },
        })),
      setBackground: (patch) =>
        set((s) => ({ theme: { ...s.theme, background: { ...s.theme.background, ...patch } } })),
      setPaletteId: (paletteId) =>
        set((s) => ({
          theme: { ...s.theme, paletteId, basePaletteId: paletteId ?? s.theme.basePaletteId },
        })),

      setModules: (modules) => set((s) => ({ layout: { ...s.layout, modules } })),
      moveModule: (id, toIndex) =>
        set((s) => {
          const list = [...s.layout.modules];
          const from = list.findIndex((m) => m.id === id);
          if (from < 0) return s;
          const [item] = list.splice(from, 1);
          list.splice(Math.max(0, Math.min(toIndex, list.length)), 0, item);
          return { layout: { ...s.layout, modules: list } };
        }),
      updateModule: (id, patch) =>
        set((s) => ({
          layout: {
            ...s.layout,
            modules: s.layout.modules.map((m) => (m.id === id ? { ...m, ...patch } : m)),
          },
        })),
      resetModules: () =>
        set((s) => ({ layout: { ...s.layout, modules: DEFAULT_MODULES.map((m) => ({ ...m })) } })),
      setSectionOrder: (key, ids) =>
        set((s) => ({
          layout: { ...s.layout, screens: { ...s.layout.screens, [key]: [...ids] } },
        })),
      resetSectionOrder: (key) =>
        set((s) => {
          if (key === undefined) return { layout: { ...s.layout, screens: {} } };
          const screens = { ...s.layout.screens };
          delete screens[key];
          return { layout: { ...s.layout, screens } };
        }),

      setCopy: (key, text) =>
        set((s) => {
          const copy = { ...s.type.copy };
          if (text == null) delete copy[key];
          else copy[key] = text;
          return { type: { ...s.type, copy } };
        }),
      resetCopy: () => set((s) => ({ type: { ...s.type, copy: {} } })),
      setCopyEditing: (editing) => set((s) => ({ type: { ...s.type, editing } })),

      setIconSet: (setId) => set((s) => ({ icons: { ...s.icons, setId } })),
      setIconOverride: (slot, iconId) =>
        set((s) => {
          const overrides = { ...s.icons.overrides };
          if (iconId == null) delete overrides[slot];
          else overrides[slot] = iconId;
          return { icons: { ...s.icons, overrides } };
        }),

      setIconStyle: (patch) => set((s) => ({ icons: { ...s.icons, ...patch } })),

      acknowledge: (id) =>
        set((s) =>
          s.ux.acknowledged.includes(id) ? s : { ux: { acknowledged: [...s.ux.acknowledged, id] } },
        ),
      unacknowledge: (id) =>
        set((s) => ({ ux: { acknowledged: s.ux.acknowledged.filter((item) => item !== id) } })),

      // Design Playground only
      setTierColor: (tier, hex) => {
        // Ignore anything that is not a six-digit hex colour, so the stored value stays valid.
        if (!hexColorSchema.safeParse(hex).success) return;
        set((s) => ({ tierColors: { ...s.tierColors, [tier]: hex } }));
      },
      resetTierColors: () => set({ tierColors: { ...DEFAULT_TIER_COLORS } }),
      setPreset: (id) => set({ preset: id }),

      setRedesignDiscoverProfile: (patch) =>
        set((s) => ({
          redesign: {
            ...s.redesign,
            discoverProfile: { ...s.redesign.discoverProfile, ...patch },
          },
        })),
      setRedesignYouProfile: (patch) =>
        set((s) => ({
          redesign: {
            ...s.redesign,
            youProfile: { ...s.redesign.youProfile, ...patch },
          },
        })),
      setRedesignRing: (patch) =>
        set((s) => ({
          redesign: { ...s.redesign, ring: { ...s.redesign.ring, ...patch } },
        })),
      toggleRedesignSection: (key, sectionId, visible) =>
        set((s) => {
          const hidden = s.redesign.hiddenSections[key] ?? [];
          const next = visible
            ? hidden.filter((id) => id !== sectionId)
            : hidden.includes(sectionId)
              ? hidden
              : [...hidden, sectionId];
          return {
            redesign: {
              ...s.redesign,
              hiddenSections: { ...s.redesign.hiddenSections, [key]: next },
            },
          };
        }),

      resetAll: () => set(defaultState()),
      importState: (value) => {
        const parsed = playgroundSchema.safeParse(value);
        if (!parsed.success) return false;
        set(parsed.data);
        return true;
      },
    }),
    {
      name: STORAGE_KEY,
      version: 1,
      // The server has no localStorage; the page hydrates in an effect (see useHydrated).
      skipHydration: true,
      storage: createJSONStorage(() => localStorage),
      partialize: (store) => dataOf(store as PlaygroundStore),
      // A bad or old save never breaks the page: anything that fails the schema is ignored.
      merge: (saved, current) => {
        const parsed = playgroundSchema.safeParse(saved);
        return parsed.success ? { ...current, ...parsed.data } : current;
      },
    },
  ),
);

/** The state alone, without the actions. Used for export and for UX checks. */
export function snapshot(): PlaygroundState {
  return dataOf(usePlayground.getState());
}

/** Loads the saved state in the browser, once. Returns true when the page can render from it. */
export function useHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    let active = true;
    // `persist` is missing when the browser blocks localStorage: the store then works in memory.
    const persist = usePlayground.persist as typeof usePlayground.persist | undefined;
    Promise.resolve(persist?.rehydrate())
      .catch(() => undefined)
      .finally(() => {
        if (active) setHydrated(true);
      });
    return () => {
      active = false;
    };
  }, []);
  return hydrated;
}
