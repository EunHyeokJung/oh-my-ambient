"use client";

import { useEffect, useSyncExternalStore } from "react";

export type DashboardLanguage = "en" | "ko";

export const DEFAULT_DASHBOARD_LANGUAGE: DashboardLanguage = "en";
export const LANGUAGE_STORAGE_KEY = "my-dashboard.language.v1";
export const ONBOARDING_STORAGE_KEY = "my-dashboard.onboarding.v1";

let languageSnapshot: DashboardLanguage = DEFAULT_DASHBOARD_LANGUAGE;
let hydrated = false;
const listeners = new Set<() => void>();

function sanitizeLanguage(value: unknown): DashboardLanguage {
  return value === "ko" ? "ko" : "en";
}

function emit() {
  for (const listener of listeners) listener();
}

function hydrateLanguage() {
  if (hydrated || typeof window === "undefined") return;
  hydrated = true;
  let next = DEFAULT_DASHBOARD_LANGUAGE;
  try {
    next = sanitizeLanguage(window.localStorage.getItem(LANGUAGE_STORAGE_KEY));
  } catch {
    // English remains the safe default when preferences are unavailable.
  }
  document.documentElement.lang = next;
  if (next !== languageSnapshot) {
    languageSnapshot = next;
    emit();
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setDashboardLanguage(language: DashboardLanguage) {
  const next = sanitizeLanguage(language);
  languageSnapshot = next;
  hydrated = true;
  if (typeof window !== "undefined") {
    document.documentElement.lang = next;
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, next);
    } catch {
      // The live language still changes even when storage is unavailable.
    }
  }
  emit();
}

export function useDashboardLanguage() {
  const language = useSyncExternalStore(subscribe, () => languageSnapshot, () => DEFAULT_DASHBOARD_LANGUAGE);
  useEffect(hydrateLanguage, []);
  return language;
}

export function localized<T>(language: DashboardLanguage, english: T, korean: T) {
  return language === "ko" ? korean : english;
}

export function localeFor(language: DashboardLanguage) {
  return language === "ko" ? "ko-KR" : "en-US";
}
