export type BackgroundMode = "gradient" | "solid";

export type GradientBackground = {
  start: string;
  glow: string;
  end: string;
  angle: number;
};

export type BackgroundSettings = {
  mode: BackgroundMode;
  gradient: GradientBackground;
  solid: string;
};

export type HSVColor = { h: number; s: number; v: number };

export const GRADIENT_PRESETS: ReadonlyArray<{ id: string; name: string; description: string; value: GradientBackground }> = [
  { id: "forest", name: "Forest", description: "현재 기본 테마", value: { start: "#182922", glow: "#215846", end: "#07100C", angle: 145 } },
  { id: "midnight", name: "Midnight", description: "깊은 네이비", value: { start: "#17213D", glow: "#2959A6", end: "#050914", angle: 145 } },
  { id: "plum", name: "Plum", description: "차분한 퍼플", value: { start: "#2A162F", glow: "#7A386F", end: "#0E0712", angle: 145 } },
  { id: "graphite", name: "Graphite", description: "중성적인 차콜", value: { start: "#252932", glow: "#637083", end: "#08090C", angle: 145 } },
];

export const SOLID_PRESETS: ReadonlyArray<{ id: string; name: string; value: string }> = [
  { id: "white", name: "White", value: "#F3F4F6" },
  { id: "light-grey", name: "Light Grey", value: "#A9ABB2" },
  { id: "grey", name: "Grey", value: "#5B5E66" },
  { id: "slate", name: "Slate", value: "#30333A" },
  { id: "dark", name: "Dark", value: "#17181C" },
  { id: "black", name: "Black", value: "#050506" },
];

export const DEFAULT_BACKGROUND_SETTINGS: BackgroundSettings = {
  mode: "gradient",
  gradient: { ...GRADIENT_PRESETS[0].value },
  solid: "#17181C",
};

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
}

function normalizedHex(value: unknown, fallback: string) {
  return isHexColor(value) ? value.toUpperCase() : fallback;
}

export function sanitizeBackgroundSettings(value: unknown): BackgroundSettings {
  const raw = value && typeof value === "object" ? value as Partial<BackgroundSettings> : {};
  const rawGradient = raw.gradient && typeof raw.gradient === "object" ? raw.gradient as Partial<GradientBackground> : {};
  const angle = typeof rawGradient.angle === "number" && Number.isFinite(rawGradient.angle)
    ? Math.max(0, Math.min(360, Math.round(rawGradient.angle)))
    : DEFAULT_BACKGROUND_SETTINGS.gradient.angle;
  return {
    mode: raw.mode === "solid" ? "solid" : "gradient",
    gradient: {
      start: normalizedHex(rawGradient.start, DEFAULT_BACKGROUND_SETTINGS.gradient.start),
      glow: normalizedHex(rawGradient.glow, DEFAULT_BACKGROUND_SETTINGS.gradient.glow),
      end: normalizedHex(rawGradient.end, DEFAULT_BACKGROUND_SETTINGS.gradient.end),
      angle,
    },
    solid: normalizedHex(raw.solid, DEFAULT_BACKGROUND_SETTINGS.solid),
  };
}

function hexChannels(value: string) {
  const safe = normalizedHex(value, "#000000");
  return {
    r: Number.parseInt(safe.slice(1, 3), 16),
    g: Number.parseInt(safe.slice(3, 5), 16),
    b: Number.parseInt(safe.slice(5, 7), 16),
  };
}

function rgba(value: string, alpha: number) {
  const { r, g, b } = hexChannels(value);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function backgroundToCSS(value: BackgroundSettings) {
  const safe = sanitizeBackgroundSettings(value);
  if (safe.mode === "solid") return safe.solid;
  const { start, glow, end, angle } = safe.gradient;
  return [
    `radial-gradient(circle at 18% 0%, ${rgba(glow, 0.38)}, transparent 42%)`,
    `radial-gradient(circle at 92% 100%, ${rgba(glow, 0.16)}, transparent 46%)`,
    `linear-gradient(${angle}deg, ${start} 0%, ${end} 100%)`,
  ].join(", ");
}

export function hexToHSV(value: string): HSVColor {
  const { r, g, b } = hexChannels(value);
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let hue = 0;
  if (delta !== 0) {
    if (max === red) hue = 60 * (((green - blue) / delta) % 6);
    else if (max === green) hue = 60 * ((blue - red) / delta + 2);
    else hue = 60 * ((red - green) / delta + 4);
  }
  if (hue < 0) hue += 360;
  return {
    h: Math.round(hue),
    s: Math.round((max === 0 ? 0 : delta / max) * 100),
    v: Math.round(max * 100),
  };
}

export function hsvToHex({ h, s, v }: HSVColor) {
  const hue = ((Number.isFinite(h) ? h : 0) % 360 + 360) % 360;
  const saturation = Math.max(0, Math.min(100, Number.isFinite(s) ? s : 0)) / 100;
  const brightness = Math.max(0, Math.min(100, Number.isFinite(v) ? v : 0)) / 100;
  const chroma = brightness * saturation;
  const segment = hue / 60;
  const x = chroma * (1 - Math.abs((segment % 2) - 1));
  const match = brightness - chroma;
  const [red, green, blue] = segment < 1 ? [chroma, x, 0]
    : segment < 2 ? [x, chroma, 0]
      : segment < 3 ? [0, chroma, x]
        : segment < 4 ? [0, x, chroma]
          : segment < 5 ? [x, 0, chroma]
            : [chroma, 0, x];
  const channel = (number: number) => Math.round((number + match) * 255).toString(16).padStart(2, "0");
  return `#${channel(red)}${channel(green)}${channel(blue)}`.toUpperCase();
}

export function sameGradient(a: GradientBackground, b: GradientBackground) {
  return a.start === b.start && a.glow === b.glow && a.end === b.end && a.angle === b.angle;
}
