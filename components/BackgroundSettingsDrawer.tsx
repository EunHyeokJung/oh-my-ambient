"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  DEFAULT_BACKGROUND_SETTINGS,
  GRADIENT_PRESETS,
  SOLID_PRESETS,
  backgroundToCSS,
  hexToHSV,
  hsvToHex,
  isHexColor,
  sameGradient,
  sanitizeBackgroundSettings,
  type BackgroundSettings,
  type GradientBackground,
} from "./backgroundSettings";
import { localized, useDashboardLanguage } from "./localization";

type GradientStop = "start" | "glow" | "end";

const GRADIENT_STOP_LABELS: Record<GradientStop, string> = {
  start: "시작색",
  glow: "포인트",
  end: "끝색",
};

function CloseGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>;
}

function CheckGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>;
}

function ColorPicker({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const language = useDashboardLanguage();
  const [hexDraft, setHexDraft] = useState<string | null>(null);
  const hsv = hexToHSV(value);
  const pureHue = hsvToHex({ h: hsv.h, s: 100, v: 100 });

  const emit = (next: { h: number; s: number; v: number }) => onChange(hsvToHex(next));
  const updateField = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const saturation = Math.round(Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) * 100);
    const brightness = Math.round((1 - Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))) * 100);
    emit({ h: hsv.h, s: saturation, v: brightness });
  };
  const handleFieldKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const step = event.shiftKey ? 5 : 1;
    emit({
      h: hsv.h,
      s: Math.max(0, Math.min(100, hsv.s + (event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0))),
      v: Math.max(0, Math.min(100, hsv.v + (event.key === "ArrowDown" ? -step : event.key === "ArrowUp" ? step : 0))),
    });
  };
  const displayedHex = hexDraft ?? value.toUpperCase();

  return (
    <div className="custom-color-picker">
      <div className="color-picker-heading"><strong>{label}</strong><span>{value.toUpperCase()}</span></div>
      <div
        className="background-color-field"
        style={{ backgroundColor: pureHue }}
        role="slider"
        tabIndex={0}
        aria-label={localized(language, `${label} saturation and brightness`, `${label} 채도와 밝기`)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={hsv.v}
        aria-valuetext={localized(language, `Saturation ${hsv.s}%, brightness ${hsv.v}%`, `채도 ${hsv.s}%, 밝기 ${hsv.v}%`)}
        onKeyDown={handleFieldKey}
        onPointerDown={(event) => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          updateField(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) updateField(event);
        }}
      >
        <i style={{ left: `${hsv.s}%`, top: `${100 - hsv.v}%`, background: value }} />
      </div>
      <label className="hue-control">
        <span>{localized(language, "Hue", "색조")} <b>{hsv.h}°</b></span>
        <input
          className="hue-slider"
          type="range"
          min="0"
          max="359"
          value={hsv.h}
          aria-label={localized(language, `${label} hue`, `${label} 색조`)}
          onChange={(event) => emit({ ...hsv, h: Number(event.currentTarget.value) })}
        />
      </label>
      <label className="hex-control">
        <span>HEX</span>
        <i style={{ background: value }} aria-hidden="true" />
        <input
          value={displayedHex}
          inputMode="text"
          spellCheck={false}
          aria-label={localized(language, `${label} HEX color`, `${label} HEX 색상값`)}
          onFocus={() => setHexDraft(value.toUpperCase())}
          onChange={(event) => {
            const next = event.currentTarget.value.toUpperCase();
            setHexDraft(next);
            if (isHexColor(next)) onChange(next);
          }}
          onBlur={() => setHexDraft(null)}
        />
      </label>
    </div>
  );
}

export function BackgroundSettingsDrawer({ value, onClose, onChange }: {
  value: BackgroundSettings;
  onClose: () => void;
  onChange: (value: BackgroundSettings) => void;
}) {
  const language = useDashboardLanguage();
  const l = <T,>(english: T, korean: T) => localized(language, english, korean);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [activeStop, setActiveStop] = useState<GradientStop>("start");
  const draft = sanitizeBackgroundSettings(value);

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  const apply = (next: BackgroundSettings) => onChange(sanitizeBackgroundSettings(next));

  const updateGradient = (next: Partial<GradientBackground>) => {
    apply({ ...draft, mode: "gradient", gradient: { ...draft.gradient, ...next } });
  };
  const selectedColor = draft.gradient[activeStop];

  return (
    <div className="settings-drawer-layer" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <aside className="widget-settings-drawer background-settings-drawer" role="dialog" aria-modal="true" aria-label={l("Background design settings", "배경 디자인 설정")}>
        <header>
          <div><h2>{l("Background", "배경 설정")}</h2><p>{l("Choose a preset or fine-tune your own colors.", "프리셋을 선택하거나 원하는 색으로 직접 조정하세요.")}</p></div>
          <button ref={closeRef} type="button" className="drawer-close" aria-label={l("Close", "닫기")} onClick={onClose}><CloseGlyph /></button>
        </header>

        <div className="background-drawer-preview" style={{ background: backgroundToCSS(draft) }} aria-label={l("Selected background preview", "선택한 배경 미리보기")}>
          <div className="background-preview-card preview-wide"><span>OH MY AMBIENT</span><strong>26°</strong><i /></div>
          <div className="background-preview-card"><span>CPU</span><strong>34%</strong></div>
          <div className="background-preview-card"><span>RAM</span><strong>63%</strong></div>
        </div>

        <div className="drawer-settings-list background-settings-list">
          <section className="drawer-settings-section">
            <h3>{l("Background Type", "배경 유형")}</h3>
            <div className="background-mode-control segmented-control" role="group" aria-label={l("Background type", "배경 유형")}>
              <button type="button" className={draft.mode === "gradient" ? "selected" : ""} aria-pressed={draft.mode === "gradient"} onClick={() => apply({ ...draft, mode: "gradient" })}>{l("Gradient", "그라데이션")}</button>
              <button type="button" className={draft.mode === "solid" ? "selected" : ""} aria-pressed={draft.mode === "solid"} onClick={() => apply({ ...draft, mode: "solid" })}>{l("Solid", "단색")}</button>
            </div>
          </section>

          {draft.mode === "gradient" ? (
            <>
              <section className="drawer-settings-section">
                <h3>{l("Gradient Themes", "그라데이션 테마")}</h3>
                <div className="background-preset-grid gradient-presets">
                  {GRADIENT_PRESETS.map((preset) => {
                    const selected = sameGradient(draft.gradient, preset.value);
                    return (
                      <button type="button" key={preset.id} className={selected ? "selected" : ""} aria-pressed={selected} onClick={() => apply({ ...draft, mode: "gradient", gradient: { ...preset.value } })}>
                        <i style={{ background: backgroundToCSS({ ...draft, mode: "gradient", gradient: preset.value }) }}>{selected && <CheckGlyph />}</i>
                        <span><strong>{language === "ko" ? ({ forest: "포레스트", midnight: "미드나이트", plum: "플럼", graphite: "그래파이트" } as Record<string, string>)[preset.id] : preset.name}</strong><small>{language === "ko" ? preset.description : ({ forest: "Default theme", midnight: "Deep navy", plum: "Muted purple", graphite: "Neutral charcoal" } as Record<string, string>)[preset.id]}</small></span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="drawer-settings-section">
                <h3>{l("Custom", "직접 설정")}</h3>
                <div className="gradient-stop-control" role="group" aria-label={l("Gradient color to edit", "편집할 그라데이션 색상")}>
                  {(Object.keys(GRADIENT_STOP_LABELS) as GradientStop[]).map((stop) => (
                    <button type="button" key={stop} className={activeStop === stop ? "selected" : ""} aria-pressed={activeStop === stop} onClick={() => setActiveStop(stop)}>
                      <i style={{ background: draft.gradient[stop] }} /><span>{language === "ko" ? GRADIENT_STOP_LABELS[stop] : ({ start: "Start", glow: "Accent", end: "End" } as Record<GradientStop, string>)[stop]}</span>
                    </button>
                  ))}
                </div>
                <div className="background-custom-editor">
                  <ColorPicker label={language === "ko" ? GRADIENT_STOP_LABELS[activeStop] : ({ start: "Start", glow: "Accent", end: "End" } as Record<GradientStop, string>)[activeStop]} value={selectedColor} onChange={(color) => updateGradient({ [activeStop]: color })} />
                  <label className="angle-control" htmlFor="background-gradient-angle" aria-label={l("Gradient angle", "그라데이션 각도")}>
                    <span><strong>{l("Angle", "각도")}</strong><b>{draft.gradient.angle}°</b></span>
                    <input id="background-gradient-angle" type="range" min="0" max="360" value={draft.gradient.angle} onChange={(event) => updateGradient({ angle: Number(event.currentTarget.value) })} />
                  </label>
                </div>
              </section>
            </>
          ) : (
            <>
              <section className="drawer-settings-section">
                <h3>{l("Solid Themes", "단색 테마")}</h3>
                <div className="background-preset-grid solid-presets">
                  {SOLID_PRESETS.map((preset) => {
                    const selected = draft.solid === preset.value;
                    return (
                      <button type="button" key={preset.id} className={selected ? "selected" : ""} aria-pressed={selected} onClick={() => apply({ ...draft, mode: "solid", solid: preset.value })}>
                        <i style={{ background: preset.value }}>{selected && <CheckGlyph />}</i><strong>{language === "ko" ? ({ white: "화이트", "light-grey": "라이트 그레이", grey: "그레이", slate: "슬레이트", dark: "다크", black: "블랙" } as Record<string, string>)[preset.id] : preset.name}</strong>
                      </button>
                    );
                  })}
                </div>
              </section>
              <section className="drawer-settings-section">
                <h3>{l("Custom", "직접 설정")}</h3>
                <div className="background-custom-editor"><ColorPicker label={l("Background", "배경색")} value={draft.solid} onChange={(solid) => apply({ ...draft, mode: "solid", solid })} /></div>
              </section>
            </>
          )}
        </div>

        <footer className="drawer-actions background-drawer-actions">
          <button type="button" className="reset" onClick={() => apply(DEFAULT_BACKGROUND_SETTINGS)}>{l("Default", "기본값")}</button>
        </footer>
      </aside>
    </div>
  );
}
