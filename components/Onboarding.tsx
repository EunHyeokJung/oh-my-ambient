"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  DEFAULT_BACKGROUND_SETTINGS,
  GRADIENT_PRESETS,
  SOLID_PRESETS,
  backgroundToCSS,
  type BackgroundSettings,
} from "./backgroundSettings";
import { localized, type DashboardLanguage } from "./localization";
import { CREATOR_WIDGET_TYPES } from "./creatorPreset";
import type { WidgetType } from "./widgetLayout";

export type OnboardingResult = {
  language: DashboardLanguage;
  background: BackgroundSettings;
  widgetTypes: WidgetType[];
  layoutPreset: "creator" | "custom";
};

const WIDGET_CHOICES: ReadonlyArray<{ type: WidgetType; en: string; ko: string; descriptionEn: string; descriptionKo: string; glyph: string }> = [
  { type: "clock", en: "Analog Clock", ko: "아날로그 시계", descriptionEn: "Classic macOS-style clock", descriptionKo: "macOS 스타일 시계", glyph: "12" },
  { type: "digitalClock", en: "Digital Clock", ko: "디지털 시계", descriptionEn: "Large 24-hour clock", descriptionKo: "큰 24시간 시계", glyph: "24" },
  { type: "date", en: "Date", ko: "날짜", descriptionEn: "Date and weekday", descriptionKo: "날짜와 요일", glyph: "31" },
  { type: "weather", en: "Weather", ko: "날씨", descriptionEn: "Current and hourly weather", descriptionKo: "현재 및 시간별 날씨", glyph: "WEA" },
  { type: "stock", en: "Stocks", ko: "주식", descriptionEn: "Market price and trend", descriptionKo: "시장 가격과 흐름", glyph: "STK" },
  { type: "music", en: "Now Playing", ko: "현재 재생", descriptionEn: "Media controls and artwork", descriptionKo: "음악 제어와 앨범 표지", glyph: "PLY" },
  { type: "cpu", en: "CPU", ko: "CPU", descriptionEn: "Processor usage", descriptionKo: "프로세서 사용량", glyph: "CPU" },
  { type: "gpu", en: "GPU", ko: "GPU", descriptionEn: "Graphics usage", descriptionKo: "그래픽 사용량", glyph: "GPU" },
  { type: "ram", en: "Memory", ko: "메모리", descriptionEn: "RAM usage and pressure", descriptionKo: "RAM 사용량과 압력", glyph: "RAM" },
  { type: "battery", en: "Mac Battery", ko: "Mac 배터리", descriptionEn: "MacBook charge level", descriptionKo: "MacBook 충전 상태", glyph: "BAT" },
  { type: "devices", en: "Bluetooth", ko: "블루투스", descriptionEn: "Connected device batteries", descriptionKo: "연결 기기 배터리", glyph: "BT" },
  { type: "temperature", en: "Temperature", ko: "시스템 온도", descriptionEn: "CPU and GPU temperature", descriptionKo: "CPU·GPU 온도", glyph: "TMP" },
  { type: "network", en: "Network", ko: "네트워크", descriptionEn: "Live transfer speeds", descriptionKo: "실시간 전송 속도", glyph: "NET" },
  { type: "storage", en: "Storage", ko: "저장 공간", descriptionEn: "Disk usage", descriptionKo: "디스크 사용량", glyph: "DSK" },
  { type: "worldClock", en: "World Clock", ko: "세계 시간", descriptionEn: "Up to four cities", descriptionKo: "최대 네 개 도시", glyph: "UTC" },
  { type: "photo", en: "Photo", ko: "사진", descriptionEn: "A photo of your choice", descriptionKo: "원하는 사진 표시", glyph: "IMG" },
  { type: "timer", en: "Stopwatch", ko: "스톱워치", descriptionEn: "Work timer and Pomodoro sessions", descriptionKo: "작업시간과 뽀모도로 세션", glyph: "00:00" },
];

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

function CheckGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>;
}

function ArrowGlyph({ back = false }: { back?: boolean }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" style={back ? { transform: "rotate(180deg)" } : undefined}><path d="M5 12h14m-5-5 5 5-5 5" /></svg>;
}

export function Onboarding({ onComplete, initialLanguage = "en" }: {
  onComplete: (result: OnboardingResult) => void;
  initialLanguage?: DashboardLanguage;
}) {
  const panelRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [step, setStep] = useState(0);
  const [language, setLanguage] = useState<DashboardLanguage>(initialLanguage);
  const [backgroundId, setBackgroundId] = useState("forest");
  const [setupMode, setSetupMode] = useState<"creator" | "custom">("creator");
  const [selectedWidgets, setSelectedWidgets] = useState<WidgetType[]>([...CREATOR_WIDGET_TYPES]);
  const l = <T,>(english: T, korean: T) => localized(language, english, korean);
  const selectedBackground = useMemo(
    () => BACKGROUND_CHOICES.find((choice) => choice.id === backgroundId)?.value ?? DEFAULT_BACKGROUND_SETTINGS,
    [backgroundId],
  );

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [step]);

  useEffect(() => {
    const keepFocusInside = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const focusable = panelRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), [tabindex='0']");
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", keepFocusInside);
    return () => document.removeEventListener("keydown", keepFocusInside);
  }, []);

  const finish = () => onComplete({
    language,
    background: selectedBackground,
    widgetTypes: setupMode === "creator" ? [...CREATOR_WIDGET_TYPES] : selectedWidgets,
    layoutPreset: setupMode,
  });

  return (
    <div className="onboarding-layer" role="presentation" style={{ "--onboarding-background": backgroundToCSS(selectedBackground) } as CSSProperties}>
      <section ref={panelRef} className="onboarding-panel" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
        <header className="onboarding-header">
          <div className="onboarding-brand"><i aria-hidden="true"><span /></i><strong>Oh My Ambient</strong></div>
          <div className="onboarding-progress" aria-label={l(`Step ${step + 1} of 3`, `3단계 중 ${step + 1}단계`)}>
            {[0, 1, 2].map((index) => <i className={index <= step ? "active" : ""} key={index} />)}
          </div>
        </header>

        <div className="onboarding-content" key={step}>
          {step === 0 && (
            <>
              <div className="onboarding-copy">
                <span>{l("WELCOME", "환영합니다")}</span>
                <h1 id="onboarding-title" ref={headingRef} tabIndex={-1}>{l("Make this dashboard yours.", "나만의 대시보드를 만들어 보세요.")}</h1>
                <p>{l("Choose the language used across widgets and settings. You can change it later.", "위젯과 설정에 사용할 언어를 선택하세요. 나중에도 변경할 수 있습니다.")}</p>
              </div>
              <div className="language-choice-grid" role="radiogroup" aria-label={l("Dashboard language", "대시보드 언어")}>
                {(["en", "ko"] as DashboardLanguage[]).map((value) => (
                  <button type="button" role="radio" aria-checked={language === value} className={language === value ? "selected" : ""} key={value} onClick={() => setLanguage(value)}>
                    <i>{value === "en" ? "EN" : "한"}</i>
                    <span><strong>{value === "en" ? "English" : "한국어"}</strong><small>{value === "en" ? l("Default", "기본값") : l("Korean", "한국어")}</small></span>
                    <b><CheckGlyph /></b>
                  </button>
                ))}
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div className="onboarding-copy">
                <span>{l("APPEARANCE", "화면 스타일")}</span>
                <h1 id="onboarding-title" ref={headingRef} tabIndex={-1}>{l("Choose a background.", "기본 배경을 선택하세요.")}</h1>
                <p>{l("Start with a preset. The full color editor remains available from the dashboard.", "프리셋으로 시작하고, 대시보드에서 세부 색상을 다시 조정할 수 있습니다.")}</p>
              </div>
              <div className="onboarding-background-layout">
                <div className="onboarding-background-preview" style={{ background: backgroundToCSS(selectedBackground) }} aria-label={l("Background preview", "배경 미리보기")}>
                  <div className="onboarding-preview-widget preview-clock"><span>12</span><i /></div>
                  <div className="onboarding-preview-widget preview-weather"><small>{l("Seoul", "서울")}</small><strong>24°</strong></div>
                  <div className="onboarding-preview-widget preview-wide"><small>CPU</small><strong>34%</strong><i /></div>
                </div>
                <div className="onboarding-theme-grid" role="radiogroup" aria-label={l("Background theme", "배경 테마")}>
                  {BACKGROUND_CHOICES.map((choice) => (
                    <button type="button" role="radio" aria-checked={backgroundId === choice.id} className={backgroundId === choice.id ? "selected" : ""} key={choice.id} onClick={() => setBackgroundId(choice.id)}>
                      <i style={{ background: backgroundToCSS(choice.value) }}>{backgroundId === choice.id && <CheckGlyph />}</i>
                      <span>{l(choice.en, choice.ko)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="onboarding-copy compact-copy">
                <span>{l("WIDGETS", "위젯")}</span>
                <h1 id="onboarding-title" ref={headingRef} tabIndex={-1}>{l("What should be on your dashboard?", "어떤 위젯으로 시작할까요?")}</h1>
                <p>{l("Start with the creator's current layout or select every widget yourself.", "제작자가 실제로 사용하는 배치로 시작하거나 원하는 위젯을 직접 선택하세요.")}</p>
              </div>
              <div className="widget-setup-mode" role="radiogroup" aria-label={l("Widget setup", "위젯 구성 방식")}>
                <button type="button" role="radio" aria-checked={setupMode === "creator"} className={setupMode === "creator" ? "selected" : ""} onClick={() => setSetupMode("creator")}>
                  <span><strong>Oh My Ambient Creator&apos;s</strong><small>{l("The layout used by the creator of Oh My Ambient", "Oh My Ambient 제작자가 실제로 사용하는 위젯 배치")}</small></span><b><CheckGlyph /></b>
                </button>
                <button type="button" role="radio" aria-checked={setupMode === "custom"} className={setupMode === "custom" ? "selected" : ""} onClick={() => setSetupMode("custom")}>
                  <span><strong>{l("Choose myself", "직접 선택")}</strong><small>{l("Pick one or more widgets", "하나 이상의 위젯을 직접 고릅니다")}</small></span><b><CheckGlyph /></b>
                </button>
              </div>
              {setupMode === "custom" && (
                <div className="onboarding-widget-grid" role="group" aria-label={l("Select widgets", "위젯 선택")}>
                  {WIDGET_CHOICES.map((choice) => {
                    const selected = selectedWidgets.includes(choice.type);
                    return (
                      <button type="button" aria-pressed={selected} className={selected ? "selected" : ""} key={choice.type} onClick={() => setSelectedWidgets((current) => selected ? (current.length > 1 ? current.filter((type) => type !== choice.type) : current) : [...current, choice.type])}>
                        <i>{choice.glyph}</i><span><strong>{l(choice.en, choice.ko)}</strong><small>{l(choice.descriptionEn, choice.descriptionKo)}</small></span><b><CheckGlyph /></b>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        <footer className="onboarding-actions">
          <button type="button" className="onboarding-back" disabled={step === 0} onClick={() => setStep((current) => Math.max(0, current - 1))}><ArrowGlyph back /><span>{l("Back", "이전")}</span></button>
          <span>{step === 2 ? l(`${setupMode === "creator" ? CREATOR_WIDGET_TYPES.length : selectedWidgets.length} widgets selected`, `${setupMode === "creator" ? CREATOR_WIDGET_TYPES.length : selectedWidgets.length}개 위젯 선택`) : ""}</span>
          <button type="button" className="onboarding-next" onClick={() => step < 2 ? setStep((current) => current + 1) : finish()}><span>{step === 2 ? l("Start dashboard", "대시보드 시작") : l("Continue", "계속")}</span><ArrowGlyph /></button>
        </footer>
      </section>
    </div>
  );
}
