/**
 * Design Playground only: loads the design the owner published and applies it to the live app.
 * Nothing published, or any failure, leaves the built-in design untouched. The look (tokens and the
 * Low / Medium / High colours) is set on the page root; the module order, the icons and the saved
 * section orders are returned for the route and its contexts (icons are null when the design has none).
 */
import { useEffect, useState } from "react";
import { DEFAULT_MODULES, MODULE_IDS, type ModuleConfig } from "@/components/screens";
import { getPublishedDesign } from "@/lib/playground-publish.functions";
import { readPublished, type PublishedIcons } from "@/lib/published-design";
import { PRESETS } from "@/lib/playground/presets";
import { ICON_SETS } from "@/lib/playground/icon-sets";

const ICON_SET_IDS = ICON_SETS.map((set) => set.id);

export function usePublishedDesign(): {
  modules: ModuleConfig[];
  icons: PublishedIcons | null;
  screens: Record<string, string[]>;
} {
  const [modules, setModules] = useState<ModuleConfig[]>(DEFAULT_MODULES);
  const [icons, setIcons] = useState<PublishedIcons | null>(null);
  const [screens, setScreens] = useState<Record<string, string[]>>({});

  useEffect(() => {
    let active = true;
    const root = document.documentElement;
    const set: string[] = [];

    function applyJson(json: string) {
      if (!active) return;
      const look = readPublished(json, MODULE_IDS, ICON_SET_IDS);
      if (!look) return;
      const vars: Record<string, string> = { ...look.tokens };
      if (look.tierColors) {
        vars["--tier-low"] = look.tierColors.low;
        vars["--tier-medium"] = look.tierColors.medium;
        vars["--tier-high"] = look.tierColors.high;
      }
      // Classic sets nothing, so each screen keeps its built-in spacing.
      const preset = PRESETS.find((p) => p.id === look.preset && p.id !== "classic");
      if (preset) {
        vars["--preset-gap"] = preset.gap;
        vars["--preset-pad"] = preset.pad;
      }
      for (const [name, value] of Object.entries(vars)) {
        root.style.setProperty(name, value);
        if (!set.includes(name)) set.push(name);
      }
      if (look.modules) {
        // Modules the design does not mention keep their built-in place at the end.
        const given = look.modules as unknown as ModuleConfig[];
        const missing = DEFAULT_MODULES.filter((d) => !given.some((m) => m.id === d.id));
        setModules([...given, ...missing]);
      }
      if (look.icons) setIcons(look.icons);
      setScreens(look.screens);
    }

    // The server copy is the only source on load, so a publish or revert from another device or
    // browser is never hidden behind an old local copy.
    // Each server read takes a number; only the newest answer is applied, so a slow earlier read
    // can never put an older published design back over a newer one.
    let latest = 0;
    function load() {
      const mine = ++latest;
      getPublishedDesign()
        .then((published) => {
          if (!active || mine !== latest) return;
          for (const name of set) root.style.removeProperty(name);
          set.length = 0;
          setModules(DEFAULT_MODULES);
          setIcons(null);
          setScreens({});
          if (published) applyJson(published.designJson);
        })
        .catch(() => {});
    }
    load();

    // Cross-tab signal only: the playground tab writes this key right after a successful publish
    // (or removes it after a revert), so an open demo tab updates at once. It is never read on load.
    function onStorage(e: StorageEvent) {
      if (e.key !== "intents-playground-v1") return;
      // Whatever the value, ask the server. Only when it answers: clear what was applied, then apply the
      // published copy (nothing published means the built-in design, as after a revert), so there is no flash.
      load();
    }
    window.addEventListener("storage", onStorage);

    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
      for (const name of set) root.style.removeProperty(name);
    };
  }, []);

  return { modules, icons, screens };
}
