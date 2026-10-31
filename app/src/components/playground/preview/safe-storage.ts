import { useSyncExternalStore } from "react";
import type { PersistStorage } from "zustand/middleware";
import { playgroundSchema } from "@/lib/playground/types";
import { STORAGE_KEY, usePlayground } from "@/lib/playground/store";

/**
 * Where the saved design stands. The page shows this as a small "Saved" indicator, and as a calm
 * message when the browser cannot save or the old save could not be read.
 */
export type SaveStatus =
  | { kind: "idle" }
  | { kind: "saved"; at: number }
  /** localStorage is blocked or full: the design lives in memory until the tab closes. */
  | { kind: "memory"; reason: "blocked" | "full" | "error" }
  /** The earlier save was damaged or from an older version, so the page started fresh. */
  | { kind: "reset"; reason: "corrupt" | "old" };

let status: SaveStatus = { kind: "idle" };
const listeners = new Set<() => void>();

function setStatus(next: SaveStatus) {
  status = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useSaveStatus(): SaveStatus {
  return useSyncExternalStore(
    subscribe,
    () => status,
    () => status,
  );
}

/** Dismiss a notice (a reset message) once the person has seen it. */
export function clearSaveNotice() {
  if (status.kind === "reset") setStatus({ kind: "idle" });
}

function localStore(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isQuotaError(error: unknown): boolean {
  if (!(error instanceof DOMException)) return false;
  return (
    error.name === "QuotaExceededError" ||
    error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    error.code === 22
  );
}

/**
 * A localStorage adapter that never throws. A blocked store, a full store, damaged JSON or a save
 * that no longer fits the schema all end with the page running from memory or from the defaults.
 */
export const safeStorage: PersistStorage<unknown> = {
  getItem: (name) => {
    const store = localStore();
    if (!store) {
      setStatus({ kind: "memory", reason: "blocked" });
      return null;
    }
    let raw: string | null;
    try {
      raw = store.getItem(name);
    } catch {
      setStatus({ kind: "memory", reason: "blocked" });
      return null;
    }
    if (raw === null) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      setStatus({ kind: "reset", reason: "corrupt" });
      return null;
    }
    const wrapper = parsed as { state?: unknown; version?: unknown } | null;
    const state = playgroundSchema.safeParse(wrapper?.state);
    if (!state.success || wrapper?.version !== 1) {
      setStatus({ kind: "reset", reason: state.success ? "old" : "corrupt" });
      return null;
    }
    return { state: state.data, version: 1 };
  },
  setItem: (name, value) => {
    const store = localStore();
    if (!store) {
      setStatus({ kind: "memory", reason: "blocked" });
      return;
    }
    try {
      store.setItem(name, JSON.stringify(value));
      // Keep a "start fresh" notice on screen until it is dismissed.
      if (status.kind !== "reset") setStatus({ kind: "saved", at: Date.now() });
    } catch (error) {
      setStatus({ kind: "memory", reason: isQuotaError(error) ? "full" : "error" });
    }
  },
  removeItem: (name) => {
    try {
      localStore()?.removeItem(name);
    } catch {
      // Nothing to clean up when the store is blocked.
    }
  },
};

let installed = false;

/** Swap the store's storage for the safe one. Call before the first rehydrate. */
export function installSafeStorage() {
  if (installed) return;
  // Without a usable localStorage the store skips persistence altogether and has no `persist`.
  const persist = usePlayground.persist as typeof usePlayground.persist | undefined;
  if (!persist) return;
  installed = true;
  persist.setOptions({ storage: safeStorage, name: STORAGE_KEY });
}

/** Called when the store could not even be set up to save (localStorage is blocked outright). */
export function reportBlocked() {
  setStatus({ kind: "memory", reason: "blocked" });
}

/** Remove the saved copy (used by "Reset all", so a fresh start is also a clean save). */
export function forgetSaved() {
  safeStorage.removeItem(STORAGE_KEY);
}
