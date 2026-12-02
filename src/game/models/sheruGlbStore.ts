const DB_NAME = 'SheruBhaiModelCache';
const STORE_NAME = 'models';
const MODEL_KEY = 'sheru_bhai_rigged';
const GLB_MAGIC = 0x46546c67; // "glTF" little-endian

/**
 * Checks whether an ArrayBuffer starts with the binary glTF (.glb) 4-byte magic header
 * ("glTF"). Prevents SPA HTML fallback responses from being passed to GLTFLoader.
 */
export function isValidGlbBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 12) return false;
  const view = new DataView(buffer);
  return view.getUint32(0, true) === GLB_MAGIC;
}

function openModelDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open model DB'));
  });
}

export async function saveSheruGlbToStorage(buffer: ArrayBuffer): Promise<void> {
  try {
    const db = await openModelDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(buffer.slice(0), MODEL_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to store GLB'));
    });
    db.close();
  } catch {
    // Storage quota or private browsing mode — keep in-memory model active
  }
}

export async function loadSheruGlbFromStorage(): Promise<ArrayBuffer | null> {
  try {
    const db = await openModelDb();
    const data = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(MODEL_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (data instanceof ArrayBuffer && isValidGlbBuffer(data)) {
      return data;
    }
    return null;
  } catch {
    return null;
  }
}

export async function fetchValidGlbFromUrls(urls: readonly string[]): Promise<ArrayBuffer | null> {
  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) continue;
      const buf = await res.arrayBuffer();
      if (isValidGlbBuffer(buf)) {
        return buf;
      }
    } catch {
      // Try next candidate URL
    }
  }
  return null;
}
