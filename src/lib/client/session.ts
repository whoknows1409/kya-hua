"use client";

import { useMemo, useSyncExternalStore } from "react";
import { z } from "zod";
import { ProfileSchema, type Profile } from "@/lib/content/schema";

export const RESUME_KEY = "kyahua:resume";
const ResumeSchema = z.object({ profile: ProfileSchema, at: z.number().int().min(-1).max(400), seenAt: z.number().int().min(-1).max(400), speed: z.enum(["live", "quick", "turbo"]) });
export type Resume = z.infer<typeof ResumeSchema>;
export function parseResume(raw: string | null): Resume | null {
  try { const result = ResumeSchema.safeParse(JSON.parse(raw ?? "null")); return result.success ? result.data : null; } catch { return null; }
}
function snapshot() { try { return localStorage.getItem(RESUME_KEY); } catch { return null; } }
export function readResume() { return parseResume(snapshot()); }
export function saveProfile(profile: Profile) { try { localStorage.setItem("kyahua:profile", JSON.stringify(profile)); } catch {} }
export function saveResume(resume: Resume) { try { localStorage.setItem(RESUME_KEY, JSON.stringify(resume)); saveProfile(resume.profile); window.dispatchEvent(new Event("kyahua:resume")); } catch {} }
export function clearResume() { try { localStorage.removeItem(RESUME_KEY); window.dispatchEvent(new Event("kyahua:resume")); } catch {} }
function subscribe(listener: () => void) { window.addEventListener("storage", listener); window.addEventListener("kyahua:resume", listener); return () => { window.removeEventListener("storage", listener); window.removeEventListener("kyahua:resume", listener); }; }
export function useResume() { const raw = useSyncExternalStore(subscribe, snapshot, () => null); return useMemo(() => parseResume(raw), [raw]); }
const subscribeReady = () => () => {};
export function useClientReady() { return useSyncExternalStore(subscribeReady, () => true, () => false); }
