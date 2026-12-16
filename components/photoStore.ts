const DATABASE_NAME = "my-dashboard-media";
const STORE_NAME = "photos";
const DATABASE_VERSION = 1;

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = window.indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE_NAME)) request.result.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadPhotoAsset(key: string) {
  if (typeof window === "undefined" || !("indexedDB" in window)) return null;
  const database = await openDatabase();
  try {
    return await new Promise<string | null>((resolve, reject) => {
      const request = database.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(key);
      request.onsuccess = () => resolve(typeof request.result === "string" ? request.result : null);
      request.onerror = () => reject(request.error);
    });
  } finally {
    database.close();
  }
}

export async function savePhotoAsset(key: string, dataURL: string) {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(dataURL, key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

export async function deletePhotoAsset(key: string) {
  if (typeof window === "undefined" || !("indexedDB" in window)) return;
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(key);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
}

function decodePhoto(source: string, signal: AbortSignal) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    const finish = () => {
      image.onload = null;
      image.onerror = null;
      signal.removeEventListener("abort", cancel);
    };
    const cancel = () => {
      finish();
      image.removeAttribute("src");
      reject(signal.reason);
    };
    signal.addEventListener("abort", cancel, { once: true });
    image.onload = () => { finish(); resolve(image); };
    image.onerror = () => { finish(); reject(new Error("Image decoding failed")); };
    image.src = source;
  });
}

export const MAX_PHOTO_BYTES = 30_000_000;

export async function preparePhotoAsset(file: File, signal: AbortSignal) {
  if (!file.type.startsWith("image/") || file.size > MAX_PHOTO_BYTES) throw new Error("Invalid photo");
  signal.throwIfAborted();
  // Decode the original file by URL. Only the downsized image needs a data URL.
  const source = URL.createObjectURL(file);
  try {
    const image = await decodePhoto(source, signal);
    signal.throwIfAborted();
    const maximumDimension = 1_800;
    const scale = Math.min(1, maximumDimension / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Missing canvas context");
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL("image/webp", 0.82);
    if (!result.startsWith("data:image/")) throw new Error("Image encoding failed");
    return result;
  } finally {
    URL.revokeObjectURL(source);
  }
}
