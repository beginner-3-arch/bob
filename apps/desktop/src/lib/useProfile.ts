/**
 * useProfile — Spec 02 · Onboarding profile store
 *
 * Persists to localStorage (device-only). No name / email — only:
 *   - anon_id  : auto-generated UUID
 *   - course_code : optional class code (e.g. "CS204")
 *   - tags[]   : hobby tags (≥2 required to pass 00b)
 *   - plans[]  : work-type chips from 00c
 *   - duration : default focus block 25 | 50 | 75
 *   - quiet_mode : boolean
 *   - onboarded_at : ISO string — set when 00f Book is completed
 *   - setup_step : last completed step (0–5), so "Finish setup" resumes
 */

import { useState, useCallback } from "react";

export interface Profile {
  anon_id: string;
  course_code: string;
  tags: string[];
  plans: string[];
  duration: 25 | 50 | 75;
  quiet_mode: boolean;
  onboarded_at: string | null;
  /** 0 = not started, 1–5 = last completed step, 6 = fully done */
  setup_step: number;
}

const STORAGE_KEY = "lumi_profile";

function generateAnonId(): string {
  // Simple UUID v4-like
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function createEmptyProfile(): Profile {
  return {
    anon_id: generateAnonId(),
    course_code: "",
    tags: [],
    plans: [],
    duration: 25,
    quiet_mode: false,
    onboarded_at: null,
    setup_step: 0,
  };
}

function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Profile;
  } catch {}
  return createEmptyProfile();
}

function saveProfile(p: Profile) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
}

export function clearProfile() {
  localStorage.removeItem(STORAGE_KEY);
}

export function useProfile() {
  const [profile, setProfileState] = useState<Profile>(loadProfile);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setProfileState((prev) => {
      const next = { ...prev, ...patch };
      saveProfile(next);
      return next;
    });
  }, []);

  const resetProfile = useCallback(() => {
    clearProfile();
    setProfileState(createEmptyProfile());
  }, []);

  /** True when onboarding has been fully completed */
  const isOnboarded = profile.onboarded_at !== null;

  /** True when started but not finished */
  const setupPending = !isOnboarded && profile.setup_step > 0;

  return { profile, updateProfile, resetProfile, isOnboarded, setupPending };
}
