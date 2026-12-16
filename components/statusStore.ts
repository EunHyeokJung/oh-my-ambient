export type BluetoothDevice = {
  id: string;
  name: string;
  connected: boolean;
  battery: number | null;
  batteryDetails?: Record<string, number>;
};

export type NowPlaying = {
  available: boolean;
  playing: boolean;
  title: string | null;
  artist: string | null;
  album: string | null;
  app: string | null;
  duration: number | null;
  elapsedTime: number | null;
  artworkURL: string | null;
  updatedAt: number;
};

export type SystemStatus = {
  timestamp: number;
  host: { name: string; model: string };
  cpu: { usage: number; systemUsage: number; userUsage: number; cores: number; loadAverage: number };
  memory: { usedBytes: number; totalBytes: number; usage: number; appBytes: number; wiredBytes: number; compressedBytes: number; pressureLevel: number; swapUsedBytes: number };
  gpu: { usage: number | null; renderUsage: number | null; tilerUsage: number | null; model: string };
  battery: { percentage: number | null; charging: boolean };
  temperature: { cpuCelsius: number | null; gpuCelsius: number | null; thermalState: "nominal" | "fair" | "serious" | "critical" | "unknown" };
  network: { connected: boolean; interfaceName: string | null; localAddress: string | null; downloadBytesPerSecond: number; uploadBytesPerSecond: number; totalReceivedBytes: number; totalSentBytes: number };
  storage: { usedBytes: number; totalBytes: number; freeBytes: number; usage: number };
  bluetooth: BluetoothDevice[];
  nowPlaying: NowPlaying;
};

export const EMPTY_STATUS: SystemStatus = {
  timestamp: 0,
  host: { name: "Mac", model: "Waiting for collector" },
  cpu: { usage: 0, systemUsage: 0, userUsage: 0, cores: 0, loadAverage: 0 },
  memory: { usedBytes: 0, totalBytes: 0, usage: 0, appBytes: 0, wiredBytes: 0, compressedBytes: 0, pressureLevel: 0, swapUsedBytes: 0 },
  gpu: { usage: null, renderUsage: null, tilerUsage: null, model: "GPU" },
  battery: { percentage: null, charging: false },
  temperature: { cpuCelsius: null, gpuCelsius: null, thermalState: "unknown" },
  network: { connected: false, interfaceName: null, localAddress: null, downloadBytesPerSecond: 0, uploadBytesPerSecond: 0, totalReceivedBytes: 0, totalSentBytes: 0 },
  storage: { usedBytes: 0, totalBytes: 0, freeBytes: 0, usage: 0 },
  bluetooth: [],
  nowPlaying: {
    available: false,
    playing: false,
    title: null,
    artist: null,
    album: null,
    app: null,
    duration: null,
    elapsedTime: null,
    artworkURL: null,
    updatedAt: 0,
  },
};

export const systemMetrics = ["cpu", "gpu", "memory", "battery", "temperature", "network", "storage"] as const;
export type SystemMetric = typeof systemMetrics[number];

function sameFields<T extends object>(a: T, b: T) {
  if (a === b) return true;
  const keys = Object.keys(a) as (keyof T)[];
  return keys.length === Object.keys(b).length && keys.every(key => a[key] === b[key]);
}

function sameDevices(a: BluetoothDevice[], b: BluetoothDevice[]) {
  return a.length === b.length && a.every((device, i) => {
    const other = b[i];
    return device.id === other.id && device.name === other.name && device.connected === other.connected &&
      device.battery === other.battery && sameFields(device.batteryDetails ?? {}, other.batteryDetails ?? {});
  });
}

// One store per canvas. useSyncExternalStore checks a slice by identity, so a
// new timestamp or playback position does not invalidate every gauge.
export function createStatusStore(initial: SystemStatus) {
  let sample = initial;
  const listeners = new Set<() => void>();
  return {
    read: () => sample,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    publish(next: SystemStatus) {
      const previous = sample;
      const keep = <K extends SystemMetric | "host" | "nowPlaying">(key: K) =>
        sameFields(previous[key], next[key]) ? previous[key] : next[key];
      sample = {
        timestamp: next.timestamp,
        host: keep("host"),
        cpu: keep("cpu"),
        gpu: keep("gpu"),
        memory: keep("memory"),
        temperature: keep("temperature"),
        network: keep("network"),
        storage: keep("storage"),
        battery: keep("battery"),
        bluetooth: sameDevices(previous.bluetooth, next.bluetooth) ? previous.bluetooth : next.bluetooth,
        nowPlaying: !previous.nowPlaying.available && !next.nowPlaying.available
          ? previous.nowPlaying : keep("nowPlaying"),
      };
      listeners.forEach(listener => listener());
    },
  };
}

export type StatusStore = ReturnType<typeof createStatusStore>;
