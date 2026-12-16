import { Check } from "@phosphor-icons/react/Check";
import { Plus } from "@phosphor-icons/react/Plus";
import { Clock } from "@phosphor-icons/react/Clock";
import { ClockCountdown } from "@phosphor-icons/react/ClockCountdown";
import { Calendar } from "@phosphor-icons/react/Calendar";
import { Timer } from "@phosphor-icons/react/Timer";
import { GlobeHemisphereWest } from "@phosphor-icons/react/GlobeHemisphereWest";
import { CloudSun } from "@phosphor-icons/react/CloudSun";
import { ChartLineUp } from "@phosphor-icons/react/ChartLineUp";
import { MusicNotes } from "@phosphor-icons/react/MusicNotes";
import { ImageSquare } from "@phosphor-icons/react/ImageSquare";
import { BluetoothConnected } from "@phosphor-icons/react/BluetoothConnected";
import { BatteryCharging } from "@phosphor-icons/react/BatteryCharging";
import { Cpu } from "@phosphor-icons/react/Cpu";
import { GraphicsCard } from "@phosphor-icons/react/GraphicsCard";
import { Memory } from "@phosphor-icons/react/Memory";
import { Thermometer } from "@phosphor-icons/react/Thermometer";
import { WifiHigh } from "@phosphor-icons/react/WifiHigh";
import { HardDrive } from "@phosphor-icons/react/HardDrive";
import type { WidgetType } from "./widgetLayout";
import type { DashboardLanguage } from "./localization";

export const catalog = {
  clock: { en: "Analog clock", ko: "아날로그 시계", Icon: Clock },
  digitalClock: { en: "Digital clock", ko: "디지털 시계", Icon: ClockCountdown },
  date: { en: "Date", ko: "날짜", Icon: Calendar },
  timer: { en: "Timer", ko: "타이머", Icon: Timer },
  worldClock: { en: "World clock", ko: "세계 시계", Icon: GlobeHemisphereWest },
  weather: { en: "Seoul weather", ko: "서울 날씨", Icon: CloudSun },
  stock: { en: "Stocks", ko: "주식", Icon: ChartLineUp },
  music: { en: "Now playing", ko: "현재 재생", Icon: MusicNotes },
  photo: { en: "Photo", ko: "사진", Icon: ImageSquare },
  devices: { en: "Bluetooth", ko: "블루투스 기기", Icon: BluetoothConnected },
  battery: { en: "Battery", ko: "배터리", Icon: BatteryCharging },
  cpu: { en: "CPU", ko: "CPU", Icon: Cpu },
  gpu: { en: "GPU", ko: "GPU", Icon: GraphicsCard },
  ram: { en: "Memory", ko: "메모리", Icon: Memory },
  temperature: { en: "Temperature", ko: "온도", Icon: Thermometer },
  network: { en: "Network", ko: "네트워크", Icon: WifiHigh },
  storage: { en: "Storage", ko: "저장 공간", Icon: HardDrive },
} satisfies Record<WidgetType, { en: string; ko: string; Icon: typeof Clock }>;

export function widgetLabel(type: WidgetType, language: DashboardLanguage) {
  return catalog[type][language];
}

export function WidgetPicker({ language, selected, onChoose }: {
  language: DashboardLanguage;
  selected?: readonly WidgetType[];
  onChoose: (type: WidgetType) => void;
}) {
  return (
    <div className="widget-gallery-grid">
      {(Object.keys(catalog) as WidgetType[]).map((type) => {
        const { Icon } = catalog[type];
        const active = selected?.includes(type);
        return (
          <button key={type} type="button" data-kind={type} aria-pressed={active} onClick={() => onChoose(type)}>
            <Icon aria-hidden="true" size={21} weight="duotone" />
            <span>{widgetLabel(type, language)}</span>
            {active ? <Check aria-hidden="true" size={15} weight="bold" /> : !selected && <Plus aria-hidden="true" size={15} />}
          </button>
        );
      })}
    </div>
  );
}

export function LanguagePicker({ value, onChange }: {
  value: DashboardLanguage; onChange: (language: DashboardLanguage) => void;
}) {
  return <div className="language-picker" role="group" aria-label={value === "en" ? "Language" : "언어"}>
    {(["en", "ko"] as const).map((language) => (
      <button type="button" key={language} lang={language} aria-pressed={value === language} onClick={() => onChange(language)}>
        {language === "en" ? "English" : "한국어"}
        {value === language && <Check size={17} weight="bold" aria-hidden="true" />}
      </button>
    ))}
  </div>;
}
