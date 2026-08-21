import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_DASHBOARD_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  ONBOARDING_STORAGE_KEY,
  localeFor,
  localized,
} from "../components/localization.ts";

test("English is the safe default language", () => {
  assert.equal(DEFAULT_DASHBOARD_LANGUAGE, "en");
  assert.equal(localeFor(DEFAULT_DASHBOARD_LANGUAGE), "en-US");
  assert.equal(localized(DEFAULT_DASHBOARD_LANGUAGE, "Weather", "날씨"), "Weather");
});

test("Korean strings and locale are selected explicitly", () => {
  assert.equal(localeFor("ko"), "ko-KR");
  assert.equal(localized("ko", "Weather", "날씨"), "날씨");
});

test("language and onboarding preferences use stable independent keys", () => {
  assert.equal(LANGUAGE_STORAGE_KEY, "my-dashboard.language.v1");
  assert.equal(ONBOARDING_STORAGE_KEY, "my-dashboard.onboarding.v1");
  assert.notEqual(LANGUAGE_STORAGE_KEY, ONBOARDING_STORAGE_KEY);
});
