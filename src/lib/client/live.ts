"use client";

// Remembers, for this browser tab, that live AI calls are failing (quota,
// outage, no key), so buttons that need live AI can step aside instead of
// failing again. Everything else keeps working from the pre-written cards.
import { useSyncExternalStore } from "react";
import { LiveRequestError } from "./stream";

const KEY = "kyahua:live-down";
const listeners = new Set<() => void>();

export function markLiveDown(error?: unknown): void {
  try {
    sessionStorage.setItem(KEY, error instanceof LiveRequestError && error.status === 429 ? "rate" : "offline");
  } catch {}
  for (const listener of listeners) listener();
}

export function retryLive() {
  try { sessionStorage.removeItem(KEY); } catch {}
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
    return sessionStorage.getItem(KEY) === null;
  } catch {
    return true;
  }
}

export function useLiveAvailable(): boolean {
  return useSyncExternalStore(subscribe, isAvailable, () => true);
}

function reason() { try { return sessionStorage.getItem(KEY); } catch { return null; } }
export function useLiveFailure() { return useSyncExternalStore(subscribe, reason, () => null); }
