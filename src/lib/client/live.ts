"use client";

// Remembers, for this browser tab, that live AI calls are failing (quota,
// outage, no key), so buttons that need live AI can step aside instead of
// failing again. Everything else keeps working from the pre-written cards.
import { useSyncExternalStore } from "react";

const KEY = "kyahua:live-down";
const listeners = new Set<() => void>();

export function markLiveDown(): void {
  try {
    sessionStorage.setItem(KEY, "1");
  } catch {}
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function isAvailable(): boolean {
  try {
    return sessionStorage.getItem(KEY) !== "1";
  } catch {
    return true;
  }
}

export function useLiveAvailable(): boolean {
  return useSyncExternalStore(subscribe, isAvailable, () => true);
}
