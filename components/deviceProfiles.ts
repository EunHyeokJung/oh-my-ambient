export const DEVICE_ICON_TYPES = [
  "mouse",
  "keyboard",
  "earbuds",
  "headphones",
  "trackpad",
  "gamepad",
  "phone",
  "tablet",
  "laptop",
  "watch",
  "speaker",
  "camera",
  "stylus",
  "generic",
] as const;

export type DeviceIconType = (typeof DEVICE_ICON_TYPES)[number];

export type DeviceIdentity = {
  id: string;
  name: string;
};

export type DeviceProfile = DeviceIdentity & {
  icon: DeviceIconType;
};

export type DeviceProfiles = Record<string, DeviceProfile>;

export const DEVICE_ICON_LABELS: Record<DeviceIconType, string> = {
  mouse: "마우스",
  keyboard: "키보드",
  earbuds: "이어버드",
  headphones: "헤드폰",
  trackpad: "트랙패드",
  gamepad: "게임패드",
  phone: "스마트폰",
  tablet: "태블릿",
  laptop: "노트북",
  watch: "스마트워치",
  speaker: "스피커",
  camera: "카메라",
  stylus: "스타일러스",
  generic: "Bluetooth",
};

export function inferDeviceIcon(name: string): DeviceIconType {
  const normalized = name.toLocaleLowerCase();
  if (normalized.includes("mx master 3s") || normalized.includes("mouse") || normalized.includes("마우스")) return "mouse";
  if (normalized.includes("wave 75 rgb-1") || normalized.includes("keyboard") || normalized.includes("keychron") || normalized.includes("키보드")) return "keyboard";
  if (normalized.includes("airpods") || normalized.includes("earbud") || normalized.includes("buds") || normalized.includes("이어버드")) return "earbuds";
  if (normalized.includes("headphone") || normalized.includes("headset") || normalized.includes("헤드폰") || normalized.includes("헤드셋")) return "headphones";
  if (normalized.includes("trackpad") || normalized.includes("트랙패드")) return "trackpad";
  if (normalized.includes("controller") || normalized.includes("gamepad") || normalized.includes("dualsense")) return "gamepad";
  if (normalized.includes("iphone") || normalized.includes("smartphone") || normalized.includes("phone") || normalized.includes("휴대폰")) return "phone";
  if (normalized.includes("ipad") || normalized.includes("tablet") || normalized.includes("태블릿")) return "tablet";
  if (normalized.includes("macbook") || normalized.includes("laptop") || normalized.includes("notebook") || normalized.includes("노트북")) return "laptop";
  if (normalized.includes("watch") || normalized.includes("워치")) return "watch";
  if (normalized.includes("speaker") || normalized.includes("soundcore") || normalized.includes("soundlink") || normalized.includes("스피커")) return "speaker";
  if (normalized.includes("camera") || normalized.includes("카메라")) return "camera";
  if (normalized.includes("pencil") || normalized.includes("stylus") || normalized.includes("스타일러스")) return "stylus";
  return "generic";
}

export function sanitizeDeviceProfiles(value: unknown): DeviceProfiles {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: DeviceProfiles = {};
  for (const [key, candidate] of Object.entries(value as Record<string, unknown>)) {
    if (!candidate || typeof candidate !== "object") continue;
    const raw = candidate as Partial<DeviceProfile>;
    const id = typeof raw.id === "string" && raw.id ? raw.id : key;
    if (!id || id.length > 160 || typeof raw.name !== "string" || !raw.name.trim()) continue;
    const icon = DEVICE_ICON_TYPES.includes(raw.icon as DeviceIconType) ? raw.icon as DeviceIconType : inferDeviceIcon(raw.name);
    result[id] = { id, name: raw.name.trim().slice(0, 100), icon };
  }
  return result;
}

export function mergeDeviceProfiles(current: DeviceProfiles, devices: readonly DeviceIdentity[]): DeviceProfiles {
  let changed = false;
  const next = { ...current };
  for (const device of devices) {
    if (!device.id || !device.name.trim()) continue;
    const previous = next[device.id];
    if (!previous) {
      next[device.id] = { id: device.id, name: device.name.trim(), icon: inferDeviceIcon(device.name) };
      changed = true;
    } else if (previous.name !== device.name.trim()) {
      next[device.id] = { ...previous, name: device.name.trim() };
      changed = true;
    }
  }
  return changed ? next : current;
}
