"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  DEFAULT_BACKGROUND_SETTINGS,
  GRADIENT_PRESETS,
  SOLID_PRESETS,
  backgroundToCSS,
  type BackgroundSettings,
} from "./backgroundSettings";
import { Check } from "@phosphor-icons/react/Check";
import { LanguagePicker, WidgetPicker } from "./WidgetPicker";
import { useDialogFocus } from "./useDialogFocus";
import { localized, type DashboardLanguage } from "./localization";
import { CREATOR_WIDGET_TYPES } from "./creatorPreset";
import type { WidgetType } from "./widgetLayout";

export type OnboardingResult = {
  language: DashboardLanguage;
  background: BackgroundSettings;
  widgetTypes: WidgetType[];
  layoutPreset: "creator" | "custom";
};

const BACKGROUND_CHOICES: ReadonlyArray<{ id: string; en: string; ko: string; value: BackgroundSettings }> = [
  ...GRADIENT_PRESETS.map((preset) => ({
    id: preset.id,
    en: preset.name,
    ko: ({ forest: "포레스트", midnight: "미드나이트", plum: "플럼", graphite: "그래파이트" } as Record<string, string>)[preset.id] ?? preset.name,
    value: { ...DEFAULT_BACKGROUND_SETTINGS, mode: "gradient" as const, gradient: { ...preset.value } },
  })),
  ...SOLID_PRESETS.filter((preset) => ["slate", "dark"].includes(preset.id)).map((preset) => ({
    id: `solid-${preset.id}`,
    en: preset.name,
    ko: preset.id === "slate" ? "슬레이트" : "다크",
    value: { ...DEFAULT_BACKGROUND_SETTINGS, mode: "solid" as const, solid: preset.value },
  })),
];

export function Onboarding({ onComplete, initialLanguage = "en", onCancel }: {
  onComplete: (result: OnboardingResult) => void;
  initialLanguage?: DashboardLanguage;
  onCancel?: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [language, setLanguage] = useState(initialLanguage);
  const [background, setBackground] = useState(BACKGROUND_CHOICES[0]);
  const [selected, setSelected] = useState<WidgetType[]>([...CREATOR_WIDGET_TYPES]);
  const standard = selected.length === CREATOR_WIDGET_TYPES.length && CREATOR_WIDGET_TYPES.every(type => selected.includes(type));
  const l = (en: string, ko: string) => localized(language, en, ko);
  const steps = [l("Language", "언어"), l("Background", "배경"), l("Widgets", "위젯")];
  const [now] = useState(() => new Date());
  useDialogFocus(heading);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.parentElement?.scrollTo(0, 0);
  }, [step]);

  function advance() {
    if (step < 2) setStep(step + 1);
    else if (selected.length) onComplete({
      language,
      background: background.value,
      widgetTypes: selected,
      layoutPreset: standard ? "creator" : "custom",
    });
  }

  return (
    <div className="onboarding-layer" lang={language} style={{ "--onboarding-background": backgroundToCSS(background.value) } as CSSProperties}>
      <section className="onboarding-panel" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
        <header className="onboarding-header">
          <strong>Oh My Ambient</strong>
          <ol>{steps.map((title, index) => <li key={index} aria-current={step === index ? "step" : undefined}>{title}</li>)}</ol>
        </header>
        <div className="onboarding-content" key={step}>
          <h1 ref={heading} tabIndex={-1} id="onboarding-title">{steps[step]}</h1>
          {step < 2 && (
            <div className="setup-preview" aria-hidden="true">
              <div className="setup-dial">
                <svg viewBox="0 0 100 100">
                  {Array.from({ length: 12 }, (_, index) => <path key={index} d="M50 9v5" transform={`rotate(${index * 30} 50 50)`} />)}
                  <path d="M50 50V27" strokeWidth="5" transform={`rotate(${now.getHours() * 30 + now.getMinutes() / 2} 50 50)`} />
                  <path d="M50 50V17" strokeWidth="3" transform={`rotate(${now.getMinutes() * 6} 50 50)`} />
                  <circle cx="50" cy="50" r="3" fill="#ffa445" stroke="none" />
                </svg>
              </div>
              <div className="setup-date">
                <span>{now.toLocaleDateString(language, { weekday: "long" })}</span>
                <strong>{now.getDate()}</strong>
              </div>
              <div className="setup-rings"><i /><i /><i /></div>
            </div>
          )}
          {step === 0 && <LanguagePicker value={language} onChange={setLanguage} />}
          {step === 1 && (
            <div className="setup-themes">
              {BACKGROUND_CHOICES.map((choice) => (
                <button type="button" key={choice.id} aria-pressed={background.id === choice.id} onClick={() => setBackground(choice)}>
                  <i style={{ background: backgroundToCSS(choice.value) }} />
                  {choice[language]}
                  {background.id === choice.id && <Check size={16} weight="bold" aria-hidden="true" />}
                </button>
              ))}
            </div>
          )}
          {step === 2 && <>
            <div className="setup-selection">
              <span role="status">{l(`${selected.length} selected`, `${selected.length}개 선택`)}</span>
              <button type="button" onClick={() => setSelected(standard ? [] : [...CREATOR_WIDGET_TYPES])}>
                {standard ? l("Clear selection", "전체 해제") : l("Restore defaults", "기본 구성 복원")}
              </button>
            </div>
            <WidgetPicker language={language} selected={selected}
              onChoose={(type) => setSelected((current) => current.includes(type) ? current.filter((item) => item !== type) : [...current, type])} />
            {onCancel && <p className="setup-warning">{l("Applying replaces the current widgets, layout, and background.", "적용하면 기존 위젯, 배치 및 배경이 바뀝니다.")}</p>}
          </>}
        </div>
        <footer className="onboarding-actions">
          {onCancel && <button type="button" className="onboarding-cancel" onClick={onCancel}>{l("Cancel", "취소")}</button>}
          {step > 0 && <button type="button" className="onboarding-back" onClick={() => setStep(step - 1)}>{l("Back", "이전")}</button>}
          <button type="button" className="onboarding-next" onClick={advance} disabled={step === 2 && !selected.length}>
            {step < 2 ? l("Continue", "계속") : onCancel ? l("Apply layout", "배치 적용") : l("Open dashboard", "대시보드 열기")}
          </button>
        </footer>
      </section>
    </div>
  );
}
